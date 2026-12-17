import sqlite3
from pathlib import Path
from config.settings import DB_PATH
DB_PATH.parent.mkdir(parents=True,exist_ok=True)
conn = sqlite3.connect(DB_PATH, check_same_thread=False)

cursor=conn.cursor()
cursor.execute(
    "CREATE TABLE IF NOT EXISTS TodoList ("
    "id INTEGER PRIMARY KEY, "
    "name TEXT NOT NULL, "
    "information TEXT NOT NULL, "
    "timestamp TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,"
    "complete INTEGER DEFAULT 0)"
)
cursor.execute(
    "CREATE TABLE IF NOT EXISTS Providers ("
    "id INTEGER PRIMARY KEY,"
    "name TEXT NOT NULL,"
    "model TEXT NOT NULL,"
    "api_key TEXT NOT NULL, "
    "type TEXT NOT NULL, "
    "active INTEGER DEFAULT 0)"
)
cursor.execute(
    "CREATE TABLE IF NOT EXISTS Subagents ("
    "id INTEGER PRIMARY KEY,"
    "name TEXT NOT NULL UNIQUE,"
    "enabled INTEGER DEFAULT 1)"
)
try:
    conn.commit()
    #print("Table created successfully")
except sqlite3.OperationalError:
    print("Error executing table creation")
