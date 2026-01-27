# check_db_structure.py - 查询数据库表结构
import mysql.connector
from config import DB_CONFIG


def check_db_structure():
    """查询数据库中的表结构"""
    try:
        conn = mysql.connector.connect(**DB_CONFIG)
        cursor = conn.cursor()
        
        # 查询所有表
        cursor.execute("SHOW TABLES")
        tables = cursor.fetchall()
        
        print("=== 数据库表结构 ===")
        print(f"数据库: {DB_CONFIG['database']}")
        print(f"表数量: {len(tables)}")
        print("\n表列表:")
        for table in tables:
            table_name = table[0]
            print(f"- {table_name}")
            
            # 查询每个表的结构
            cursor.execute(f"DESCRIBE {table_name}")
            columns = cursor.fetchall()
            print("  字段结构:")
            for col in columns:
                print(f"    - {col[0]}: {col[1]} {col[2]} {col[3]} {col[4]}")
            print()
            
    except mysql.connector.Error as err:
        print(f"数据库错误: {err}")
    finally:
        if 'cursor' in locals():
            cursor.close()
        if 'conn' in locals():
            conn.close()


if __name__ == "__main__":
    check_db_structure()
