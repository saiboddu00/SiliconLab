import fs from "fs";
import path from "path";
import { DatabaseSync } from "node:sqlite";

let _db: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (_db) return _db;

  const dataDir = process.env.SILICONLAB_DATA_DIR || path.join(process.cwd(), "data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const dbPath = path.join(dataDir, "siliconlab.db");
  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS user_state (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      state_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS saved_projects (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      language TEXT NOT NULL,
      code TEXT NOT NULL,
      sdc_code TEXT DEFAULT '',
      tcl_code TEXT DEFAULT '',
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, name)
    );
    CREATE TABLE IF NOT EXISTS generated_chips (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      top_module TEXT NOT NULL,
      engine TEXT NOT NULL,
      cell_count INTEGER NOT NULL DEFAULT 0,
      area_um2 REAL NOT NULL DEFAULT 0,
      wns_ns REAL,
      gds_bytes INTEGER NOT NULL DEFAULT 0,
      gds_base64 TEXT DEFAULT '',
      sta_report TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS execution_history (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      tool TEXT NOT NULL,
      language TEXT NOT NULL,
      summary TEXT NOT NULL,
      success INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  _db = db;
  return db;
}
