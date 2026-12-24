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
    is_ready_to_sync INTEGER DEFAULT 0,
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
    extra_data TEXT,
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

  CREATE TABLE IF NOT EXISTS item_prices (
    item_code TEXT NOT NULL,
    price_list TEXT NOT NULL,
    currency TEXT NOT NULL,
    rate REAL NOT NULL,
    PRIMARY KEY (item_code, price_list)
  );

  CREATE TABLE IF NOT EXISTS schema_cache (
    doctype TEXT PRIMARY KEY,
    schema_json TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  );

  CREATE TABLE IF NOT EXISTS local_counters (
    doctype TEXT PRIMARY KEY,
    last_number INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS item_images (
    item_code TEXT PRIMARY KEY,
    local_file TEXT NOT NULL,
    source_url TEXT,
    fetched_at INTEGER
  );

  INSERT OR IGNORE INTO settings (key, value) VALUES ('auto_sync', 'false');

  INSERT OR IGNORE INTO settings (key, value) VALUES ('log_retention_days', '7');

`);

// FORCE ADD COLUMN IF IT DOES NOT EXIST
try {
  db.exec(`ALTER TABLE records ADD COLUMN is_ready_to_sync INTEGER DEFAULT 0;`);
  console.log("Successfully added 'is_ready_to_sync' column to the database.");
} catch (error) {
  // If the error is "duplicate column name", it means it already exists, which is fine.
  if (!error.message.includes("duplicate column name")) {
    console.error("Database alter error:", error.message);
  }
}

// FORCE ADD LABEL COLUMN TO LINK_CACHE
try {
  db.exec(`ALTER TABLE link_cache ADD COLUMN label TEXT;`);
  console.log("Successfully added 'label' column to link_cache.");
} catch (error) {
  if (!error.message.includes("duplicate column name")) {
    console.error("Database alter error (link_cache):", error.message);
  }
}

// FORCE ADD EXTRA COLUMN TO LINK_CACHE (For Multi-Currency data)
try {
  db.exec(`ALTER TABLE link_cache ADD COLUMN extra TEXT;`);
  console.log("Successfully added 'extra' column to link_cache.");
} catch (error) {
  if (!error.message.includes("duplicate column name")) {
    console.error("Database alter error (link_cache extra):", error.message);
  }
}

// NEW: Force add the missing column to the existing table
try {
  db.exec(`ALTER TABLE link_cache ADD COLUMN extra_data TEXT;`);
  console.log("Successfully added 'extra_data' column to link_cache.");
} catch (error) {
  // If the column already exists, it will throw an error, but we can safely ignore it.
  if (!error.message.includes("duplicate column name")) {
    console.error("Database alter error:", error.message);
  }
}

try {
  const defaultDoctypes = [
    "Customer", "Supplier", "Item", "Quotation", "Sales Order", "Sales Invoice",
    "Delivery Note", "Purchase Order", "Purchase Receipt", "Purchase Invoice",
    "Payment Entry", "Journal Entry"
  ];
  const insertStmt = db.prepare(`INSERT OR IGNORE INTO cleanup_rules (doctype, days) VALUES (?, 14)`);
  for (const dt of defaultDoctypes) {
    insertStmt.run(dt);
  }
} catch (error) {
  console.error("Cleanup default seed error:", error.message);
}


module.exports = db;