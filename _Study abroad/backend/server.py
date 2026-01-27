# server.py – 留学平台 REST API（纯 Python，零第三方 Web 框架）
# =============================================================================
# 1. 仅依赖标准库 http.server + socketserver 做 TCP 层，mysql-connector-python 负责 DB。
# 2. 所有业务路由集中在 StudyAbroadHandler.do_GET()，按 path 分派。
# 3. 统一返回 JSON，自带 CORS、分页、模糊搜索、字典游标、异常捕获。
# 4. 配置全部外置到 config.py：DB_CONFIG、SERVER_CONFIG（host/port/cors_origin）。

import http.server
import socketserver
import json
import mysql.connector
import urllib.parse
import hashlib
import jwt
import os
from datetime import datetime, timedelta
from config import DB_CONFIG, SERVER_CONFIG


class StudyAbroadHandler(http.server.BaseHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        self.db_config = DB_CONFIG
        super().__init__(*args, **kwargs)

    def log_message(self, format, *args):
        """自定义日志输出格式，打印请求时间、客户端地址和请求信息。"""
        print(f"[{self.date_time_string()}] {format % args}")

    def send_json_response(self, data, status_code=200):
        """发送 JSON 格式的响应，设置正确的 HTTP 头（包括 CORS 支持），并将数据编码为 JSON 后发送给客户端。"""
        self.send_response(status_code)
        self.send_header('Content-type', 'application/json; charset=utf-8')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With')
        self.send_header('Access-Control-Allow-Credentials', 'true')
        self.end_headers()

        response_json = json.dumps(data, ensure_ascii=False, default=str)
        self.wfile.write(response_json.encode('utf-8'))
        print(f"✅ Response sent: {len(response_json)} bytes")

    def send_error_response(self, status_code, message, details=None):
        """发送错误响应，返回 JSON 格式的错误信息，包括状态码、错误消息和可选的详细错误信息。"""
        error_data = {
            'error': True,
            'message': message,
            'status_code': status_code
        }
        if details:
            error_data['details'] = details

        self.send_json_response(error_data, status_code)
        print(f"❌ Error response: {status_code} - {message}")

    def do_OPTIONS(self):
        """处理跨域预检请求（CORS），设置允许的来源、方法和请求头。"""
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With')
        self.send_header('Access-Control-Allow-Credentials', 'true')
        self.send_header('Access-Control-Max-Age', '86400')
        self.end_headers()
    
    def do_DELETE(self):
        """处理DELETE请求，用于删除收藏和对比列表中的课程"""
        try:
            # Parse URL path
            path = self.path.split('?')[0]
            
            print(f"DELETE Request: {path}")
            
            # Route handling
            if path.startswith('/api/favorites/'):
                program_id = path.split('/')[-1]
                data = self.remove_favorite(program_id)
                self.send_json_response(data)
            elif path.startswith('/api/comparisons/'):
                program_id = path.split('/')[-1]
                data = self.remove_comparison(program_id)
                self.send_json_response(data)
            elif path == '/api/comparisons':
                data = self.clear_comparisons()
                self.send_json_response(data)
            else:
                self.send_error_response(404, 'API endpoint not found')
                return
            
        except mysql.connector.Error as db_err:
            print(f"❌ Database error: {db_err}")
            self.send_error_response(500, 'Database error', str(db_err))
        except Exception as e:
            print(f"❌ Server error: {e}")
            self.send_error_response(500, 'Internal server error', str(e))
    
    def do_POST(self):
        """处理POST请求，主要用于用户认证相关操作"""
        try:
            # Parse URL path
            path = self.path.split('?')[0]
            
            # Read request body
            content_length = int(self.headers['Content-Length'])
            post_data = self.rfile.read(content_length)
            json_data = json.loads(post_data.decode('utf-8'))
            
            print(f"POST Request: {path}")
            print(f"Request data: {json_data}")
            
            # Route handling for POST requests
            if path == '/api/auth/register':
                data = self.register_user(json_data)
                self.send_json_response(data)
            elif path == '/api/auth/login':
                data = self.login_user(json_data)
                self.send_json_response(data)
            elif path == '/api/favorites':
                data = self.add_favorite(json_data)
                self.send_json_response(data)
            elif path == '/api/comparisons':
                data = self.add_comparison(json_data)
                self.send_json_response(data)
            else:
                self.send_error_response(404, 'API endpoint not found')
                return
            
        except mysql.connector.Error as db_err:
            print(f"❌ Database error: {db_err}")
            self.send_error_response(500, 'Database error', str(db_err))
        except json.JSONDecodeError:
            self.send_error_response(400, 'Invalid JSON data')
        except Exception as e:
            print(f"❌ Server error: {e}")
            self.send_error_response(500, 'Internal server error', str(e))

    def do_GET(self):
        """处理所有 GET 请求，根据请求路径分发到不同的业务函数，并捕获数据库和服务器异常。"""
        try:
            # Parse URL path
            path = self.path.split('?')[0]
            query_params = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)

            print(f"API Request: {path}")
            print(f"Parameters: {query_params}")

            # Route handling
            if path == '/api/schools':
                data = self.get_schools(query_params)
                self.send_json_response(data)
            elif path.startswith('/api/schools/'):
                school_id = path.split('/')[-1]
                data = self.get_school_detail(school_id)
                if 'error' in data:
                    self.send_error_response(404, data['error'])
                else:
                    self.send_json_response(data)
            elif path == '/api/programs':
                data = self.get_programs(query_params)
                self.send_json_response(data)
            elif path.startswith('/api/programs/'):
                program_id = path.split('/')[-1]
                data = self.get_program_detail(program_id)
                self.send_json_response(data)
            elif path == '/api/scholarships':
                data = self.get_scholarships(query_params)
                self.send_json_response(data)
            elif path == '/api/destinations':
                data = self.get_destinations()
                self.send_json_response(data)
            elif path == '/api/auth/me':
                data = self.get_current_user()
                if 'error' in data:
                    self.send_error_response(401, data['error'])
                else:
                    self.send_json_response(data)
            elif path == '/api/favorites':
                data = self.get_favorites()
                if 'error' in data:
                    self.send_error_response(401, data['error'])
                else:
                    self.send_json_response(data)
            elif path == '/api/health':
                data = {'status': 'ok', 'message': 'API server is running normally'}
                self.send_json_response(data)
            else:
                self.send_error_response(404, 'API endpoint not found')
                return

        except mysql.connector.Error as db_err:
            print(f"❌ Database error: {db_err}")
            self.send_error_response(500, 'Database error', str(db_err))
        except Exception as e:
            print(f"❌ Server error: {e}")
            self.send_error_response(500, 'Internal server error', str(e))

    def get_program_detail(self, program_id):
        """根据课程 ID 查询课程详情，包括课程信息和所属学校的基本信息。"""
        conn = self.get_db_connection()
        cursor = conn.cursor(dictionary=True)

        try:
            cursor.execute("""
                SELECT p.*, s.school_name, s.location
                FROM programs p
                JOIN schools s ON p.school_id = s.id
                WHERE p.id = %s
            """, (program_id,))
            program = cursor.fetchone()

            if not program:
                return {'error': 'Program not found'}

            return {'program': program}
        finally:
            cursor.close()
            conn.close()

    def get_db_connection(self):
        """建立并返回一个 MySQL 数据库连接，使用配置中的数据库参数。"""
        try:
            conn = mysql.connector.connect(**self.db_config)
            return conn
        except mysql.connector.Error as err:
            print(f"Database connection failed: {err}")
            raise
    
    def hash_password(self, password):
        """对密码进行哈希处理"""
        return hashlib.sha256(password.encode()).hexdigest()
    
    def generate_token(self, user_id):
        """生成JWT令牌"""
        payload = {
            'user_id': user_id,
            'exp': datetime.utcnow() + timedelta(days=7)
        }
        secret_key = os.environ.get('JWT_SECRET_KEY', 'your-secret-key-change-in-production')
        return jwt.encode(payload, secret_key, algorithm='HS256')
    
    def verify_token(self, token):
        """验证JWT令牌"""
        try:
            secret_key = os.environ.get('JWT_SECRET_KEY', 'your-secret-key-change-in-production')
            payload = jwt.decode(token, secret_key, algorithms=['HS256'])
            return payload['user_id']
        except jwt.ExpiredSignatureError:
            return None
        except jwt.InvalidTokenError:
            return None
    
    def get_token_from_header(self):
        """从请求头中获取令牌"""
        auth_header = self.headers.get('Authorization')
        if auth_header and auth_header.startswith('Bearer '):
            return auth_header.split(' ')[1]
        return None

    def get_schools(self, params):
        """查询学校列表，支持模糊搜索、地区筛选、类型筛选和分页功能。"""
        conn = self.get_db_connection()
        cursor = conn.cursor(dictionary=True)

        try:
            # Base query
            query = """
            SELECT s.*, 
                   GROUP_CONCAT(DISTINCT tf.level) as available_levels,
                   MIN(tf.fee) as min_tuition,
                   MAX(tf.fee) as max_tuition
            FROM schools s
            LEFT JOIN tuition_fees tf ON s.id = tf.school_id
            """

            conditions = []
            params_list = []

            # Add search conditions
            if 'search' in params and params['search'][0]:
                conditions.append("(s.school_name LIKE %s OR s.location LIKE %s)")
                search_term = f"%{params['search'][0]}%"
                params_list.extend([search_term, search_term])

            if 'location' in params and params['location'][0] and params['location'][0] != 'All Regions':
                conditions.append("s.location LIKE %s")
                params_list.append(f"%{params['location'][0]}%")

            if 'type' in params and params['type'][0] and params['type'][0] != 'All Types':
                conditions.append("s.type = %s")
                params_list.append(params['type'][0])

            if conditions:
                query += " WHERE " + " AND ".join(conditions)

            query += " GROUP BY s.id ORDER BY s.school_name"

            # Pagination
            page = int(params.get('page', [1])[0])
            limit = int(params.get('limit', [12])[0])
            offset = (page - 1) * limit
            query += f" LIMIT {limit} OFFSET {offset}"

            cursor.execute(query, params_list)
            schools = cursor.fetchall()

            # Get total count
            count_query = "SELECT COUNT(*) as total FROM schools s"
            if conditions:
                count_query += " WHERE " + " AND ".join(conditions)
            cursor.execute(count_query, params_list[:-2] if conditions else [])
            total = cursor.fetchone()['total']

            return {
                'schools': schools,
                'total': total,
                'page': page,
                'totalPages': (total + limit - 1) // limit
            }

        finally:
            cursor.close()
            conn.close()

    """根据学校 ID 查询学校的详细信息，包括基本信息、课程、学费、住宿费、其他费用和奖学金。"""
    def get_school_detail(self, school_id):
        conn = self.get_db_connection()
        cursor = conn.cursor(dictionary=True)

        try:
            # Get school basic info
            cursor.execute("SELECT * FROM schools WHERE id = %s", (school_id,))
            school = cursor.fetchone()

            if not school:
                return {'error': 'School not found'}

            # Get programs info
            cursor.execute("SELECT * FROM programs WHERE school_id = %s", (school_id,))
            programs = cursor.fetchall()

            # Get tuition fees info
            cursor.execute("SELECT * FROM tuition_fees WHERE school_id = %s", (school_id,))
            tuition_fees = cursor.fetchall()


            # Get accommodation fees info
            cursor.execute("SELECT * FROM accommodation_fees WHERE school_id = %s", (school_id,))
            accommodation_fees = cursor.fetchall()

            # Get other fees
            cursor.execute("SELECT * FROM other_fees WHERE school_id = %s", (school_id,))
            other_fees = cursor.fetchall()

            # Get scholarships info
            cursor.execute("SELECT * FROM scholarships WHERE school_id = %s", (school_id,))
            scholarships = cursor.fetchall()

            school['logo'] = school.get('logo') or 'https://cdn.example.com/logo.png'
            school['heroImage'] = school.get('heroImage') or 'https://cdn.example.com/hero.jpg'
            school['gallery'] = json.loads(school.get('gallery') or '[]')

            return {
                'school': school,
                'programs': programs,
                'tuition_fees': tuition_fees,
                'accommodation_fees': accommodation_fees,
                'other_fees': other_fees,
                'scholarships': scholarships
            }
        finally:
            cursor.close()
            conn.close()

    def get_programs(self, params):
        """查询课程列表，支持课程类型、语言、搜索关键词筛选和分页功能。"""
        conn = self.get_db_connection()
        cursor = conn.cursor(dictionary=True)

        try:
            query = """
            SELECT p.*, s.school_name, s.location
            FROM programs p
            JOIN schools s ON p.school_id = s.id
            """

            conditions = []
            params_list = []

            if 'course_type' in params and params['course_type'][0]:
                conditions.append("p.course_type = %s")
                params_list.append(params['course_type'][0])

            if 'language' in params and params['language'][0]:
                conditions.append("p.language = %s")
                params_list.append(params['language'][0])

            if 'search' in params and params['search'][0]:
                conditions.append("(p.course_name LIKE %s OR s.school_name LIKE %s)")
                search_term = f"%{params['search'][0]}%"
                params_list.extend([search_term, search_term])

            if conditions:
                query += " WHERE " + " AND ".join(conditions)

            query += " ORDER BY p.created_at DESC"

            # Pagination
            page = int(params.get('page', [1])[0])
            limit = int(params.get('limit', [12])[0])
            offset = (page - 1) * limit
            query += f" LIMIT {limit} OFFSET {offset}"

            cursor.execute(query, params_list)
            programs = cursor.fetchall()

            return {'programs': programs}
        finally:
            cursor.close()
            conn.close()

    def get_scholarships(self, params):
        """查询奖学金列表（当前 SQL 不完整，仅保留结构）。"""
        conn = self.get_db_connection()
        cursor = conn.cursor(dictionary=True)

        try:
            query = """
            SELECT sc.*, s.school_name, s.location
            FROM scholarships sc
            JOIN schools s ON sc.school_id = s.id
            ORDER BY sc.created_at DESC
            """

            cursor.execute(query)
            scholarships = cursor.fetchall()

            return {'scholarships': scholarships}
        finally:
            cursor.close()
            conn.close()

    def get_destinations(self):
        """获取热门留学目的地列表（当前 SQL 不完整，仅保留结构）。"""
        conn = self.get_db_connection()
        cursor = conn.cursor(dictionary=True)

        try:
            query = """
            SELECT location, COUNT(*) as school_count
            FROM schools
            GROUP BY location
            ORDER BY school_count DESC
            LIMIT 8
            """

            cursor.execute(query)
            destinations = cursor.fetchall()

            return {'destinations': destinations}
        finally:
            cursor.close()
            conn.close()
    
    def register_user(self, user_data):
        """用户注册"""
        conn = self.get_db_connection()
        cursor = conn.cursor(dictionary=True)

        try:
            # 检查必要字段
            required_fields = ['username', 'email', 'password', 'full_name', 'country']
            for field in required_fields:
                if field not in user_data:
                    return {'error': True, 'message': f'Missing required field: {field}'}
            
            # 检查邮箱是否已存在
            cursor.execute("SELECT id FROM users WHERE email = %s", (user_data['email'],))
            if cursor.fetchone():
                return {'error': True, 'message': 'Email already registered'}
            
            # 哈希密码
            password_hash = self.hash_password(user_data['password'])
            
            # 插入新用户
            cursor.execute("""
                INSERT INTO users (username, email, password_hash, full_name, country)
                VALUES (%s, %s, %s, %s, %s)
            """, (user_data['username'], user_data['email'], password_hash, user_data['full_name'], user_data['country']))
            
            conn.commit()
            user_id = cursor.lastrowid
            
            # 生成令牌
            token = self.generate_token(user_id)
            
            # 返回用户信息和令牌
            return {
                'error': False,
                'message': 'Registration successful',
                'token': token,
                'user': {
                    'id': user_id,
                    'username': user_data['username'],
                    'email': user_data['email'],
                    'full_name': user_data['full_name'],
                    'country': user_data['country']
                }
            }
        finally:
            cursor.close()
            conn.close()
    
    def login_user(self, credentials):
        """用户登录"""
        conn = self.get_db_connection()
        cursor = conn.cursor(dictionary=True)

        try:
            # 检查必要字段
            if 'email' not in credentials or 'password' not in credentials:
                return {'error': True, 'message': 'Missing email or password'}
            
            # 查找用户
            cursor.execute("SELECT * FROM users WHERE email = %s", (credentials['email'],))
            user = cursor.fetchone()
            
            if not user:
                return {'error': True, 'message': 'Invalid email or password'}
            
            # 验证密码
            password_hash = self.hash_password(credentials['password'])
            if password_hash != user['password_hash']:
                return {'error': True, 'message': 'Invalid email or password'}
            
            # 生成令牌
            token = self.generate_token(user['id'])
            
            # 返回用户信息和令牌
            return {
                'error': False,
                'message': 'Login successful',
                'token': token,
                'user': {
                    'id': user['id'],
                    'username': user['username'],
                    'email': user['email'],
                    'full_name': user['full_name'],
                    'country': user['country']
                }
            }
        finally:
            cursor.close()
            conn.close()
    
    def get_current_user(self):
        """获取当前用户信息"""
        # 从请求头获取令牌
        token = self.get_token_from_header()
        if not token:
            return {'error': 'No authentication token provided'}
        
        # 验证令牌
        user_id = self.verify_token(token)
        if not user_id:
            return {'error': 'Invalid or expired token'}
        
        # 查询用户信息
        conn = self.get_db_connection()
        cursor = conn.cursor(dictionary=True)

        try:
            cursor.execute("SELECT id, username, email, full_name, country FROM users WHERE id = %s", (user_id,))
            user = cursor.fetchone()
            
            if not user:
                return {'error': 'User not found'}
            
            return {'user': user}
        finally:
            cursor.close()
            conn.close()
    
    def add_favorite(self, data):
        """保存课程到收藏"""
        # 从请求头获取令牌
        token = self.get_token_from_header()
        if not token:
            return {'error': True, 'message': 'No authentication token provided'}
        
        # 验证令牌
        user_id = self.verify_token(token)
        if not user_id:
            return {'error': True, 'message': 'Invalid or expired token'}
        
        # 检查必要字段
        if 'program_id' not in data:
            return {'error': True, 'message': 'Missing program_id'}
        
        program_id = data['program_id']
        conn = self.get_db_connection()
        cursor = conn.cursor()

        try:
            # 插入收藏记录
            cursor.execute("""
                INSERT IGNORE INTO favorites (user_id, program_id)
                VALUES (%s, %s)
            """, (user_id, program_id))
            
            conn.commit()
            
            if cursor.rowcount == 0:
                return {'error': False, 'message': 'Program already in favorites'}
            
            return {'error': False, 'message': 'Program added to favorites'}
        finally:
            cursor.close()
            conn.close()
    
    def add_comparison(self, data):
        """添加课程到对比列表"""
        # 从请求头获取令牌
        token = self.get_token_from_header()
        if not token:
            return {'error': True, 'message': 'No authentication token provided'}
        
        # 验证令牌
        user_id = self.verify_token(token)
        if not user_id:
            return {'error': True, 'message': 'Invalid or expired token'}
        
        # 检查必要字段
        if 'program_id' not in data:
            return {'error': True, 'message': 'Missing program_id'}
        
        program_id = data['program_id']
        conn = self.get_db_connection()
        cursor = conn.cursor()

        try:
            # 插入对比记录
            cursor.execute("""
                INSERT IGNORE INTO comparisons (user_id, program_id)
                VALUES (%s, %s)
            """, (user_id, program_id))
            
            conn.commit()
            
            if cursor.rowcount == 0:
                return {'error': False, 'message': 'Program already in comparisons'}
            
            return {'error': False, 'message': 'Program added to comparisons'}
        finally:
            cursor.close()
            conn.close()
    
    def remove_favorite(self, program_id):
        """从收藏中移除课程"""
        # 从请求头获取令牌
        token = self.get_token_from_header()
        if not token:
            return {'error': True, 'message': 'No authentication token provided'}
        
        # 验证令牌
        user_id = self.verify_token(token)
        if not user_id:
            return {'error': True, 'message': 'Invalid or expired token'}
        
        conn = self.get_db_connection()
        cursor = conn.cursor()

        try:
            # 删除收藏记录
            cursor.execute("""
                DELETE FROM favorites
                WHERE user_id = %s AND program_id = %s
            """, (user_id, program_id))
            
            conn.commit()
            
            if cursor.rowcount == 0:
                return {'error': False, 'message': 'Program not in favorites'}
            
            return {'error': False, 'message': 'Program removed from favorites'}
        finally:
            cursor.close()
            conn.close()
    
    def remove_comparison(self, program_id):
        """从对比列表中移除课程"""
        # 从请求头获取令牌
        token = self.get_token_from_header()
        if not token:
            return {'error': True, 'message': 'No authentication token provided'}
        
        # 验证令牌
        user_id = self.verify_token(token)
        if not user_id:
            return {'error': True, 'message': 'Invalid or expired token'}
        
        conn = self.get_db_connection()
        cursor = conn.cursor()

        try:
            # 删除对比记录
            cursor.execute("""
                DELETE FROM comparisons
                WHERE user_id = %s AND program_id = %s
            """, (user_id, program_id))
            
            conn.commit()
            
            if cursor.rowcount == 0:
                return {'error': False, 'message': 'Program not in comparisons'}
            
            return {'error': False, 'message': 'Program removed from comparisons'}
        finally:
            cursor.close()
            conn.close()
    
    def clear_comparisons(self):
        """清空对比列表"""
        # 从请求头获取令牌
        token = self.get_token_from_header()
        if not token:
            return {'error': True, 'message': 'No authentication token provided'}
        
        # 验证令牌
        user_id = self.verify_token(token)
        if not user_id:
            return {'error': True, 'message': 'Invalid or expired token'}
        
        conn = self.get_db_connection()
        cursor = conn.cursor()

        try:
            # 删除所有对比记录
            cursor.execute("""
                DELETE FROM comparisons
                WHERE user_id = %s
            """, (user_id,))
            
            conn.commit()
            
            return {'error': False, 'message': 'Comparisons cleared'}
        finally:
            cursor.close()
            conn.close()
    
    def get_favorites(self):
        """获取用户的收藏课程列表"""
        # 从请求头获取令牌
        token = self.get_token_from_header()
        if not token:
            return {'error': 'No authentication token provided'}
        
        # 验证令牌
        user_id = self.verify_token(token)
        if not user_id:
            return {'error': 'Invalid or expired token'}
        
        conn = self.get_db_connection()
        cursor = conn.cursor(dictionary=True)

        try:
            # 查询用户的收藏课程，包括课程详情和学校信息
            cursor.execute("""
                SELECT p.*, s.school_name, s.location
                FROM favorites f
                JOIN programs p ON f.program_id = p.id
                JOIN schools s ON p.school_id = s.id
                WHERE f.user_id = %s
                ORDER BY f.created_at DESC
            """, (user_id,))
            
            favorites = cursor.fetchall()
            
            return {'favorites': favorites}
        finally:
            cursor.close()
            conn.close()


def init_database():
    """初始化数据库，创建必要的表结构"""
    conn = None
    cursor = None
    try:
        conn = mysql.connector.connect(**DB_CONFIG)
        cursor = conn.cursor()
        
        # 创建收藏表
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS favorites (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            program_id INT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY unique_user_program (user_id, program_id),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (program_id) REFERENCES programs(id) ON DELETE CASCADE
        )
        """)
        
        # 创建对比列表表
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS comparisons (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            program_id INT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY unique_user_program (user_id, program_id),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (program_id) REFERENCES programs(id) ON DELETE CASCADE
        )
        """)
        
        conn.commit()
        print("✅ Database initialized successfully")
    except mysql.connector.Error as err:
        print(f"❌ Database initialization failed: {err}")
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()

if __name__ == "__main__":
    # 初始化数据库
    init_database()
    
    PORT = SERVER_CONFIG['port']
    Handler = StudyAbroadHandler
    print("=== Study Abroad Platform API Server ===")
    print(f"Server starting...")
    print(f"Address: http://{SERVER_CONFIG['host']}:{PORT}")
    print(f"CORS allowed origin: {SERVER_CONFIG['cors_origin']}")
    print("\nAPI Endpoints:")
    print("  GET /api/health - 健康检查，确认服务是否运行正常")
    print("  GET /api/schools - 获取学校列表（支持分页、搜索、筛选）")
    print("  GET /api/schools/{id} - 获取某个学校的详细信息")
    print("  GET /api/programs - 获取课程列表（支持分页、搜索、筛选）")
    print("  GET /api/scholarships - 获取奖学金列表")
    print("  GET /api/destinations - Get popular destinations")
    print("  POST /api/auth/register - 用户注册")
    print("  POST /api/auth/login - 用户登录")
    print("  GET /api/auth/me - 获取当前用户信息（需要认证）")
    print("  POST /api/favorites - 保存课程到收藏")
    print("  DELETE /api/favorites/{program_id} - 从收藏中移除课程")
    print("  POST /api/comparisons - 添加课程到对比列表")
    print("  DELETE /api/comparisons/{program_id} - 从对比列表中移除课程")
    print("  DELETE /api/comparisons - 清空对比列表")
    print("\nPress Ctrl+C to stop server")
    print("=" * 50)

    try:
        with socketserver.TCPServer(("", PORT), Handler) as httpd:
            httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped")
    except Exception as e:
        print(f"Server startup failed: {e}")
