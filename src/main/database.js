const { DatabaseSync } = require('node:sqlite');
const { app } = require('electron');
const path = require('path');

const dbPath = path.join(app.getPath('userData'), 'erp-sync.db');
const db = new DatabaseSync(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS records (
    local_id TEXT PRIMARY KEY,
    doctype TEXT NOT NULL,
    data TEXT NOT NULL,
    server_name TEXT,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sync_outbox (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    local_id TEXT NOT NULL,
    doctype TEXT NOT NULL,
    operation TEXT NOT NULL CHECK(operation IN ('CREATE', 'UPDATE')),
    payload TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'PENDING',
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS link_cache (
    doctype TEXT NOT NULL,
    name TEXT NOT NULL,
    PRIMARY KEY (doctype, name)
  );

  CREATE TABLE IF NOT EXISTS cleanup_rules (
    doctype TEXT PRIMARY KEY,
    days INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS error_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    message TEXT NOT NULL,
    stack TEXT,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS schema_cache (
    doctype TEXT PRIMARY KEY,
    schema_json TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  );

  INSERT OR IGNORE INTO settings (key, value) VALUES ('auto_sync', 'false');

`);

module.exports = db;