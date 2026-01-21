#!/usr/bin/env python3
"""
整合版本：原始爬虫 + 断点续爬 + 数据库对接
1. 断点续爬：使用crawled_schools.json记录已爬取学校
2. 数据库对接：存储到MySQL study_abroad数据库
3. 保留原始控制台输出
"""

import asyncio
import httpx
from bs4 import BeautifulSoup
from urllib.parse import urljoin
from typing import List, Dict, Any
from lxml import etree
import requests
import re, json
import os  # 新增：用于文件操作
import mysql.connector  # 新增：用于数据库对接
from html import unescape

# 忽略警告（原始代码）
import warnings
from bs4 import XMLParsedAsHTMLWarning

warnings.filterwarnings("ignore", category=FutureWarning, module="soupsieve.css_parser")
warnings.filterwarnings("ignore", category=XMLParsedAsHTMLWarning)

# -------------------- 全局配置 --------------------
LIST_URL = "https://www.cucas.cn/school_redirect/schoollist"
HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/114.0 Safari/537.36"
    )
}
TIMEOUT = 20
client = httpx.AsyncClient(headers=HEADERS, timeout=TIMEOUT)

# 断点续爬文件路径
CRAWLED_FILE = "crawled_schools.json"

# 数据库连接配置
DB_CONFIG = {
    'user': 'root',
    'password': '2248962829',
    'host': '127.0.0.1',
    'database': 'study_abroad',
    'raise_on_warnings': True,
    'charset':"utf8mb4",
}


# -------------------- 断点续爬辅助函数 --------------------
def load_crawled():
    """加载已爬取的学校base URL（断点续爬）"""
    if os.path.exists(CRAWLED_FILE):
        with open(CRAWLED_FILE, "r", encoding="utf-8") as f:
            return set(json.load(f))
    return set()


def save_crawled(base):
    """将新爬完的 school-base 追加到 crawled_schools.json"""
    crawled = load_crawled()
    crawled.add(base)
    with open(CRAWLED_FILE, "w", encoding="utf-8") as f:
        json.dump(list(crawled), f, ensure_ascii=False, indent=4)


# -------------------- 数据库辅助函数 --------------------
"""获取数据库连接"""
def get_db_connection():

    return mysql.connector.connect(**DB_CONFIG)

"""向 school 表插入一条项目信息"""
def insert_school(cursor, school):
    sql = """
        INSERT IGNORE INTO schools
        (school_name, attribute, level, type, location,
         brief_intro, introduction, sid, base_url,
         logo_url, campus_photos)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
    """
    cursor.execute(sql, (
        school['school_name'], school['attribute'], school['level'], school['type'],
        school['location'], school['brief_intro'], school['introduction'],
        school['sid'], school['base'],
        school.get('logo_url'),
        json.dumps(school.get('campus_photos'), ensure_ascii=False)
    ))

"""向 programs 表插入一条项目信息"""
def insert_program(cursor, school_id, program):

    query = """
            INSERT INTO programs (school_id, program_url, course_name, course_type, start_date, duration, deadline,
                                  language, tuition, application_fee, entry_requirements, tel, email, community)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) \
            """
    cursor.execute(query, (
        school_id, program['program_url'], program.get('course_name', ''), program.get('course_type', ''),
        program.get('start_date', ''), program.get('duration', ''), program.get('deadline', ''),
        program.get('language', ''), program.get('tuition', ''), program.get('application_fee', ''),
        program.get('entry_requirements', ''), program.get('tel', ''), program.get('email', ''),
        program.get('community', '')
    ))

"""向 tuition_fees 表插入一条学费记录"""
def insert_tuition_fee(cursor, school_id, fee):

    query = "INSERT INTO tuition_fees (school_id, level, fee) VALUES (%s, %s, %s)"
    cursor.execute(query, (school_id, fee['level'], fee['fee']))

"""向 accommodation_fees 表插入一条住宿费记录"""
def insert_accommodation_fee(cursor, school_id, fee):

    query = "INSERT INTO accommodation_fees (school_id, room_type, fee, details_link) VALUES (%s, %s, %s, %s)"
    cursor.execute(query, (school_id, fee['room_type'], fee['fee'], fee['details_link']))

"""向 other_fees 表插入一条其它费用记录"""
def insert_other_fee(cursor, school_id, fee):

    query = "INSERT INTO other_fees (school_id, item, fee) VALUES (%s, %s, %s)"
    cursor.execute(query, (school_id, fee['item'], fee['fee']))

"""向 scholarships 表插入一条奖学金记录"""
def insert_scholarship(cursor, school_id, scholarship):

    query = """
            INSERT INTO scholarships (school_id, programs, teaching_language, starting_date, scholarship_coverage_rmb,
                                      you_need_to_pay_rmb, learn_more_link)
            VALUES (%s, %s, %s, %s, %s, %s, %s) \
            """
    cursor.execute(query, (
        school_id, scholarship['programs'], scholarship['teaching_language'], scholarship['starting_date'],
        scholarship['scholarship_coverage_rmb'], scholarship['you_need_to_pay_rmb'], scholarship['learn_more_link']
    ))


# -------------------- 爬虫函数 --------------------
"""抓取学校列表页，返回 [{'name': str, 'base': str}, ...]"""
async def fetch_school_list(limit: int = 5) -> List[Dict[str, str]]:

    r = await client.get(LIST_URL)
    r.raise_for_status()
    soup = BeautifulSoup(r.text, "lxml")
    schools = []
    for dl in soup.select("dl.xxSeaList"):
        a = dl.select_one("dt a")
        if not a:
            continue
        name = a.get_text(strip=True)
        base = a["href"].rstrip("/")
        schools.append({"name": name, "base": base})
    return schools[:limit]

"""解析学校首页，提取名称、简介、属性、层级、类型、位置、sid 等字段。"""
async def parse_school_home(base: str) -> Dict[str, str]:

    url = base + "/"
    r = await client.get(url)
    r.raise_for_status()
    soup = BeautifulSoup(r.text, "lxml")

    h1_a = soup.select_one("h1 a")
    name = h1_a.get_text(strip=True) if h1_a else ""

    intro_p = h1_a.parent.find_next_sibling("p") if h1_a else None
    brief = intro_p.get_text(" ", strip=True) if intro_p else ""

    kv = {}
    for span in soup.find_all("span"):
        key = span.get_text(strip=True).rstrip(" :")
        a = span.find_next_sibling("a")
        if a:
            kv[key] = a.get_text(strip=True)
    attribute = kv.get("Attribute", "")
    level = kv.get("Level", "")
    type_ = kv.get("Type", "")

    loc_parts = [a.get_text(strip=True)
                 for a in soup.select('span:-soup-contains("Location :") ~ a')]
    location = " ".join(loc_parts)

    intro_div = soup.select_one("div.about_text div.inner p")
    intro = intro_div.get_text(" ", strip=True) if intro_div else ""

    sid_match = re.search(r'var\s+sid\s*=\s*(\d+)', r.text)
    if not sid_match:
        raise RuntimeError(f"无法从 {url} 提取 sid，请检查页面结构或正则表达式！")
    sid = int(sid_match.group(1))

    def _abs(link: str) -> str:
        """相对 -> 绝对"""
        if not link:
            return ""
        if link.startswith("//"):
            return "https:" + link
        if link.startswith("/"):
            return url.rstrip("/") + link
        return link

    # 1. 校徽（双端兼容）
    logo_img = (soup.select_one("div.s_logo img") or      # PC
                soup.select_one("div.common-university-info img"))  # 移动
    logo_url = _abs(logo_img.get("src")) if logo_img else ""

    # 2. 校园风光（仅 School Introduction 区块 + 仅 data-original）
    campus_links = []
    intro_block = soup.select_one("div.about_s.about_text")  # 精准区块
    if intro_block:
        for img in intro_block.select("img[src]"):
            campus_links.append(_abs(img["src"]))
    campus_photos = list(dict.fromkeys(campus_links))  # 去重



    return {
        "school_name": name,
        "attribute": attribute,
        "level": level,
        "type": type_,
        "location": location,
        "brief_intro": brief,
        "introduction": intro,
        "sid": sid,
        "logo_url": logo_url,
        "campus_photos": campus_photos,
    }

"""仅通过 DOM 解析“program/”页面，获得项目链接列表。"""
async def _parse_dom_programs(base: str) -> List[Dict[str, str]]:

    url = urljoin(base, "program/")
    try:
        rsp = await client.get(url)
        rsp.raise_for_status()
    except Exception as e:
        print(f"⚠️ DOM 解析失败 {url} : {e}")
        return []

    soup = BeautifulSoup(rsp.text, "html.parser")

    programs = []

    for panel in soup.select("div.tab_panel"):
        for tr in panel.select("tr")[1:]:
            tds = tr.select("td")
            if len(tds) < 4:
                continue
            a = tds[0].select_one("a")
            if not a or not a.get("href"):
                continue
            programs.append({"program_url": urljoin(base, a["href"])})
    return programs

"""综合 DOM 与 XHR 接口，返回去重后的全部项目链接列表。"""
async def fetch_program_list(base: str, sid: int) -> List[Dict[str, str]]:

    programs = []
    dom_programs = await _parse_dom_programs(base)
    programs.extend(dom_programs)

    EDU_MAP = {"Non-degree": 1, "Associate": 2, "Bachelor": 3,
               "Master": 4, "Doctoral": 5}
    for edu_name, edu_id in EDU_MAP.items():
        url = f"https://www.cucas.cn/school_new/select_course?education={edu_id}&sid={sid}"
        try:
            xr = await client.get(url)
            m = re.search(r'\((\{.*\})\)', xr.text, re.S)
            if not m:
                continue
            html_snippet = json.loads(m.group(1))["data"]
            sub_soup = BeautifulSoup(html_snippet, "lxml")
            for tr in sub_soup.select("tr"):
                a = tr.select_one("td:first-child a")
                if a and a.get("href"):
                    programs.append({"program_url": urljoin(base, a["href"])})
        except Exception as e:
            print(f"⚠️ XHR 失败 ({edu_name}): {e}")
            continue

    seen = set()
    unique = [p for p in programs if not (p["program_url"] in seen or seen.add(p["program_url"]))]
    print(f"✅ DOM+XHR 共提取 {len(unique)} 个独立项目链接")
    return unique

"""抓取并解析单个项目详情页，返回课程名称、类型、学费、语言、申请要求等字段。"""
async def parse_program_detail(url: str) -> Dict[str, Any]:

    try:
        r = await client.get(url)
        html_raw = unescape(r.text)
        if r.status_code == 404:
            print(f"⚠️ 项目详情 404：{url}")
            return {}
        r.raise_for_status()
    except Exception as e:
        print(f"⚠️ 抓取项目详情失败：{url} - {e}")
        return {}

    soup = BeautifulSoup(html_raw, "lxml")
    tree = etree.HTML(html_raw)

    def clean_text(txt):
        if not txt:
            return ""
        if isinstance(txt, list):
            txt = " ".join(txt)
        txt = txt.strip()
        txt = re.sub(r'&nbsp;|\xa0', ' ', txt)  # 处理 &nbsp; 和 \xa0
        txt = re.sub(r'\s+', ' ', txt)
        # 去重：如果字符串是重复的（如 "abcabc"），只保留一半
        mid = len(txt) // 2
        if len(txt) % 2 == 0 and txt[:mid] == txt[mid:]:
            txt = txt[:mid]
        return txt.strip()

    def pick(label: str) -> str:
        xp = (
            '//div[@class="zhai" or contains(@class,"jf-right")]'
            '//td[contains(translate(normalize-space(.),'
            '   "STARTING DATE :：","starting date :："),"{label}")]/'
            'following-sibling::td[1]'
        ).format(label=label.lower())
        node = tree.xpath(xp + "[1]")  # 只取第一个
        if node:
            txt = node[0].xpath("string(.)")  # 只取一次文本
            return clean_text(txt)
        return ""

    # 修复 course_name 提取
    course_name = clean_text(tree.xpath('//div[@class="title"]/h3//text()'))

    course_type = clean_text(
        tree.xpath('//div[@id="main"]//div[contains(@class,"course1") and contains(@class,"jf-left")]//em/text()')
    )

    pc_area = tree.xpath('(//div[@class="pc-only"]//table[.//td[contains(.,"Teaching Language")]])[1]')
    language = clean_text(pc_area[0].xpath(
        './/td[contains(.,"Teaching Language")]/following-sibling::td[1]//text()')) if pc_area else ""
    application_fee = clean_text(pc_area[0].xpath(
        './/td[contains(.,"Application Fee")]/following-sibling::td[1]//text()')) if pc_area else ""

    req_section = soup.select_one("div.condition") or soup.select_one("div#collapseNine")
    entry_requirements = "\n".join(
        li.get_text(" ", strip=True)
        for li in (req_section.select("ul li") if req_section else [])
    )

    tel = clean_text(tree.xpath('//div[@id="main"]//i[contains(@class,"i_6")]/following-sibling::text()[1]'))
    email = clean_text(tree.xpath('//div[@id="main"]//i[contains(@class,"i_7")]/following-sibling::text()[1]'))
    community = clean_text(tree.xpath('//div[@id="main"]//a[contains(@href,"tribe.cucas.cn")]//text()'))

    return {
        "course_name": course_name,
        "course_type": course_type,
        "start_date": pick("starting date"),
        "duration": pick("duration"),
        "deadline": pick("application deadline"),
        "language": language,
        "tuition": pick("tuition"),
        "application_fee": application_fee,
        "entry_requirements": entry_requirements,
        "tel": tel,
        "email": email,
        "community": community
    }

"""抓取 /fee-structure/ 页面，分别提取学费、住宿费、其它费用三类明细。"""
async def parse_fee_structure(base: str) -> Dict[str, List[Dict[str, str]]]:

    url = urljoin(base, "fee-structure/")
    try:
        r = await client.get(url)
        r.raise_for_status()
    except Exception as e:
        print(f"⚠️ 抓取费用结构失败：{url} - {e}")
        return {"tuition": [], "accommodation": [], "other": []}

    soup = BeautifulSoup(r.text, "lxml")

    def clean(txt: str) -> str:
        return " ".join(txt.split()) if txt else ""

    tuition_rows = soup.select("h2:contains('Tuition Fee') + div.fees-structures-content-table > div")
    tuition = []
    for row in tuition_rows:
        level = row.select_one("span:first-child")
        fee = row.select_one("span:nth-child(2)")
        if level and fee:
            tuition.append({
                "level": clean(level.get_text(" ", strip=True)),
                "fee": clean(fee.get_text(" ", strip=True))
            })

    accom_rows = soup.select("h2:contains('Accommodation Fee') + div.fees-structures-content-table-2 > div")
    accommodation = []
    for block in accom_rows:
        building = block.select_one("span.font-weight-bold")
        if not building:
            continue
        for row in block.select("div.d-flex.align-items-stretch"):
            spans = row.select("span")
            room_type = spans[0].get_text(strip=True) if len(spans) > 0 else ""
            fee = spans[1].get_text(strip=True) if len(spans) > 1 else ""
            link = row.find("a")
            accommodation.append({
                "room_type": room_type,
                "fee": fee,
                "details_link": urljoin(url, link["href"]) if link else ""
            })

    other_rows = soup.select("h2:contains('Other Fees') + div.fees-structures-content-table > div")
    other = []
    for row in other_rows:
        item = row.select_one("span:first-child")
        fee = row.select_one("span:nth-child(2)")
        if item and fee:
            other.append({
                "item": clean(item.get_text(" ", strip=True)),
                "fee": clean(fee.get_text(" ", strip=True))
            })

    print(f"✅ 从 {url} 提取到 {len(tuition)} 条学费、{len(accommodation)} 条住宿费、{len(other)} 条其它费用")
    return {"tuition": tuition, "accommodation": accommodation, "other": other}

"""依据学校名称与 sid 拼接奖学金列表页，解析表格返回奖学金条目。"""
async def fetch_scholarships(school_name: str, sid: int) -> List[Dict[str, str]]:

    name = (
        school_name.replace(" ", "_")
        .replace("-", "_")
        .replace(",", "")
    )
    url = (
        "https://www.cucas.cn/china_scholarship/index/all_scholarship/"
        f"all_cities/{name}/all_degrees/all_languages/all_year/all_programs/"
        f"0_0_0_{sid}_0_0_0/en"
    )

    try:
        async with httpx.AsyncClient(headers=HEADERS, timeout=30) as cli:
            resp = await cli.get(url)
            if resp.status_code == 404:
                raise ValueError("404")
            resp.raise_for_status()
    except Exception as e:
        print(f"⚠️ 奖学金列表下载失败：{e}")
        return []

    soup = BeautifulSoup(resp.text, "lxml")
    scholarships = []

    table = soup.select_one("table")
    if not table:
        return []

    for tr in table.select("tr")[1:]:
        tds = tr.select("td")
        if len(tds) < 6:
            continue

        def clean(td):
            for br in td.select("br"):
                br.replace_with("\n")
            return td.get_text(" ", strip=True)

        scholarships.append({
            "programs": clean(tds[0]),
            "teaching_language": clean(tds[1]),
            "starting_date": clean(tds[2]),
            "scholarship_coverage_rmb": clean(tds[3]),
            "you_need_to_pay_rmb": clean(tds[4]),
            "learn_more_link": tds[5].select_one("a")["href"]
            if tds[5].select_one("a") else "",
        })

    print(f"✅ 当前学校共抓到 {len(scholarships)} 条奖学金记录")
    return scholarships

"""对单所学校完成“首页→项目列表→项目详情→费用→奖学金→入库→写断点”全流程。"""
async def crawl_one_school(school: Dict[str, str]) -> Dict[str, Any]:


    print(f"\n🏫 开始爬取学校：{school['name']}")

    try:
        # 1. 学校基本信息
        school_info = await parse_school_home(school["base"])
        sid = school_info["sid"]
        school_info['base'] = school['base']
        print(school["base"])

        # 2. 项目列表
        program_list = await fetch_program_list(school["base"], sid)
        print(f"📋 共发现 {len(program_list)} 个项目，开始抓取详情...")

        # 3. 项目详情
        programs = []
        for prog in program_list:
            detail = await parse_program_detail(prog["program_url"])
            detail.update(prog)
            programs.append(detail)

        # 4. 费用结构
        fees = await parse_fee_structure(school["base"])

        # 5. 奖学金
        scholarships = await fetch_scholarships(school_info["school_name"], sid)

        # 6. 数据库存储
        conn = get_db_connection()
        cursor = conn.cursor()
        try:
            insert_school(cursor, school_info)
            school_id = cursor.lastrowid or school_info['sid']

            for p in programs:
                insert_program(cursor, school_id, p)

            for t in fees['tuition']:
                insert_tuition_fee(cursor, school_id, t)
            for a in fees['accommodation']:
                insert_accommodation_fee(cursor, school_id, a)
            for o in fees['other']:
                insert_other_fee(cursor, school_id, o)

            for s in scholarships:
                insert_scholarship(cursor, school_id, s)

            conn.commit()
        except Exception as e:
            conn.rollback()
            print(f"⚠️ 数据库插入失败: {e}")
        finally:
            cursor.close()
            conn.close()

        # 7. 保存断点
        save_crawled(school["base"])

        return {"school": school_info, "programs": programs, "all_data": fees, "scholarships": scholarships}

    # ------------------------------------------------------------------
    # 只捕获“永久失败”异常；超时类异常直接向外抛，不跳过
    # ------------------------------------------------------------------
    except (httpx.HTTPStatusError, httpx.ConnectError, RuntimeError) as e:
        print(f"⚠️ 学校永久失败，跳过：{school['name']} - {e}")
        save_crawled(school["base"])          # 标记为已爬取，避免下次再试
        return None                           # 跳过该校


"""入口协程：加载断点→取待爬学校列表→逐校 crawl→打印结果→关闭客户端。"""
async def main():

    # 加载已爬取学校，过滤未爬取的
    crawled = load_crawled()
    schools = await fetch_school_list(limit=409)  # 默认每次50所，可调整
    schools = [s for s in schools if s["base"] not in crawled]  # 过滤已爬取
    print(f"剩余 {len(schools)} 所学校待爬取")

    all_data = []
    for s in schools:
        data = await crawl_one_school(s)
        if data is None:  # ← 新增
            continue
        all_data.append(data)
        # 保留原始输出
        print("\n" + "=" * 60)
        print("学校信息：", data["school"])
        print("-" * 60)
        print("项目详情（共 {} 个）：".format(len(data["programs"])))
        for p in data["programs"][:20]:
            print(p)
        print("-" * 60)
        print("费用结构：", data["all_data"])
        print("-" * 60)
        print("奖学金信息：", data["scholarships"])
        print("-" * 60)

    await client.aclose()


if __name__ == "__main__":
    asyncio.run(main())