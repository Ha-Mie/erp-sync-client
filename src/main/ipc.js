// const { ipcMain } = require('electron');
const { ipcMain, app } = require('electron');
const crypto = require('crypto');
const db = require('./database');
const fs = require('fs');
const path = require('path');


// ==========================================
// 1. AUTHENTICATION
// ==========================================
ipcMain.handle('auth:login', async (_event, { url, apiKey, apiSecret }) => {
  try {
    let cleanUrl = url.trim();
    if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) cleanUrl = `https://${cleanUrl}`;
    if (cleanUrl.endsWith('/')) cleanUrl = cleanUrl.slice(0, -1);

    const testResponse = await fetch(`${cleanUrl}/api/method/frappe.auth.get_logged_user`, {
      method: 'GET',
      headers: { 'Authorization': `token ${apiKey}:${apiSecret}` }
    });

    if (!testResponse.ok) return { success: false, message: "Invalid API Key or Secret." };

    db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('url', ?)`).run(cleanUrl);
    db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('api_key', ?)`).run(apiKey);
    db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('api_secret', ?)`).run(apiSecret);
    return { success: true };
  } catch (error) {
    return { success: false, message: error.message };
  }
});

ipcMain.handle('auth:check', () => {
  const config = db.prepare(`SELECT count(*) as count FROM settings WHERE key IN ('url', 'api_key', 'api_secret')`).get();
  return config.count === 3;
});

ipcMain.handle('auth:logout', () => {
  db.prepare(`DELETE FROM settings WHERE key IN ('url', 'api_key', 'api_secret')`).run();
  return { success: true };
});

// ==========================================
// 2. FETCH DOCTYPES
// ==========================================
ipcMain.handle('doctypes:list', async () => {
  const config = db.prepare(`SELECT * FROM settings`).all();
  const settings = {};
  config.forEach(item => settings[item.key] = item.value);
  if (!settings.url) return [];

  try {
    const wantedStandardDoctypes = [
      "Sales Invoice", "Purchase Invoice", "Customer", "Supplier", 
      "Item", "Quotation", "Sales Order", "Purchase Order", 
      "Payment Entry", "Journal Entry", "ToDo", "Task", "Lead", "Opportunity"
    ];
    
    const filterStr = JSON.stringify([["name", "in", wantedStandardDoctypes]]);
    const fieldsStr = JSON.stringify(["name"]);
    
    const response = await fetch(`${settings.url}/api/resource/DocType?fields=${fieldsStr}&filters=${filterStr}&limit_page_length=None`, {
      headers: { 'Authorization': `token ${settings.api_key}:${settings.api_secret}` }
    });
    const data = await response.json();
    const standardDocs = data.data.map(d => d.name);

    const customResponse = await fetch(`${settings.url}/api/resource/DocType?fields=["name"]&filters=[["istable","=",0],["custom","=",1]]&limit_page_length=None`, {
      headers: { 'Authorization': `token ${settings.api_key}:${settings.api_secret}` }
    });
    const customData = await customResponse.json();
    const customDocs = customData.data.map(d => d.name);

    const allDocs = [...new Set([...standardDocs, ...customDocs])];
    return allDocs.sort();
    
  } catch (error) {
    return [];
  }
});

// ==========================================
// 3. FETCH SCHEMAS (Main & Child)
// ==========================================
ipcMain.handle('doctypes:schema', async (_event, doctype) => {
  const config = db.prepare(`SELECT * FROM settings`).all();
  const settings = {};
  config.forEach(item => settings[item.key] = item.value);

  try {
    const response = await fetch(`${settings.url}/api/resource/DocType/${doctype}`, {
      headers: { 'Authorization': `token ${settings.api_key}:${settings.api_secret}` }
    });
    
    if (!response.ok) {
      const err = await response.text();
      throw new Error(`ERPNext API Error: ${response.status} - ${err}`);
    }

    const data = await response.json();
    const excluded = ['HTML', 'Button', 'Tab Break'];
    return data.data.fields.filter(f => !excluded.includes(f.fieldtype) && !f.read_only);
  } catch (error) {
    console.error(`FAILED to fetch schema for ${doctype}:`, error.message);
    return [];
  }
});

ipcMain.handle('doctypes:child-schema', async (_event, childDoctype) => {
  const config = db.prepare(`SELECT * FROM settings`).all();
  const settings = {};
  config.forEach(item => settings[item.key] = item.value);

  try {
    const response = await fetch(`${settings.url}/api/resource/DocType/${childDoctype}`, {
      headers: { 'Authorization': `token ${settings.api_key}:${settings.api_secret}` }
    });
    const data = await response.json();
    
    const excluded = ['Section Break', 'Column Break', 'Tab Break', 'HTML', 'Button'];
    const fields = data.data.fields.filter(f => !excluded.includes(f.fieldtype) && !f.read_only);
    
    db.prepare(`INSERT OR REPLACE INTO schema_cache (doctype, schema_json) VALUES (?, ?)`).run(
      childDoctype, JSON.stringify(fields)
    );

    return fields;
  } catch (error) {
    console.log(`Offline: Loading child schema for ${childDoctype} from cache.`);
    const cached = db.prepare(`SELECT schema_json FROM schema_cache WHERE doctype = ?`).get(childDoctype);
    if (cached) return JSON.parse(cached.schema_json);
    return [];
  }
});

// ==========================================
// 4. LINK OPTIONS (Updated for Price List)
// ==========================================
ipcMain.handle('doctypes:link-options', async (_event, { linkDoctype, filters }) => {
  try {
    const cached = db.prepare(`SELECT name, extra_data FROM link_cache WHERE doctype = ?`).all(linkDoctype);

    let results = cached.map(d => {
      let extra = d.extra_data ? JSON.parse(d.extra_data) : {};

      let displayLabel = d.name;
      if (linkDoctype === 'Item' && extra.item_name) {
        displayLabel = `${extra.item_name} (${d.name})`;
      }
      if (linkDoctype === 'Employee' && extra.employee_name) {
        displayLabel = `${extra.employee_name} (${d.name})`;
      }

      return {
        value: d.name,
        label: displayLabel,
        ...extra
      };
    });

    // Apply filters if provided
    if (filters) {
      if (filters.selling) results = results.filter(r => r.selling === 1);
      if (filters.buying) results = results.filter(r => r.buying === 1);
      // if (filters.currency) results = results.filter(r => r.currency === filters.currency);
      if (linkDoctype === 'Price List' && filters.currency) results = results.filter(r => r.currency === filters.currency);

      // NEW: Filter batches by the selected item
      if (linkDoctype === 'Batch' && filters.item) {
        results = results.filter(r => r.item === filters.item);
      }

      // Filter warehouses by company and hide groups
      if (linkDoctype === 'Warehouse') {
        results = results.filter(r => r.is_group !== 1);
        if (filters.company) {
          results = results.filter(r => r.company === filters.company);
        }
      }

      // Account filter — used by Journal Entry (and later Payment Entry)
      if (linkDoctype === 'Account') {
        // 1) Never show group accounts (headers, not postable)
        results = results.filter(r => r.is_group !== 1);

        // 2) Restrict by account_type when requested (e.g. debit_to wants "Receivable")
        if (filters.account_type) {
          results = results.filter(r => r.account_type === filters.account_type);
        }

        // 3) Always restrict to the selected company (when provided)
        if (filters.company) {
          results = results.filter(r => r.company === filters.company);
        }

        // 3.5) Restrict by explicit currency if requested
        if (filters.currency) {
          results = results.filter(r => r.account_currency === filters.currency);
        }

        // 4) When multi-currency is OFF, restrict to the company's default currency
        if (!filters.multi_currency && filters.company) {
          const companyRow = db.prepare(
            `SELECT extra_data FROM link_cache WHERE doctype = 'Company' AND name = ?`
          ).get(filters.company);

          if (companyRow && companyRow.extra_data) {
            const companyExtra = JSON.parse(companyRow.extra_data);
            const defaultCurrency = companyExtra.default_currency;
            if (defaultCurrency) {
              results = results.filter(r => r.account_currency === defaultCurrency);
            }
          }
        }
      }
    }

    return results;
  } catch (error) {
    console.error(`Error reading link cache for ${linkDoctype}:`, error);
    return [];
  }
});


// ==========================================
// OFFLINE ID HELPERS
// ==========================================
const OFFLINE_ID_PREFIXES = {
  'Quotation': 'QN',
  'Sales Order': 'SO',
  'Sales Invoice': 'IN',
  'Delivery Note': 'DN',
  'Purchase Order': 'PO',
  'Purchase Receipt': 'GRN',
  'Purchase Invoice': 'PI',
  'Payment Entry': 'PMT',
  'Journal Entry': 'JNL'
};

function getDeviceCode() {
  const row = db.prepare(`SELECT value FROM settings WHERE key = 'device_code'`).get();
  if (row && row.value) return row.value;

  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 3; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('device_code', ?)`).run(code);
  return code;
}


// ==========================================
// ITEM IMAGE HELPERS
// ==========================================
function itemImageDir() {
  const { app } = require('electron');
  const dir = path.join(app.getPath('userData'), 'item-images');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function sanitizeFilename(name) {
  return String(name).replace(/[^A-Za-z0-9._-]/g, '_');
}

async function downloadItemImage(settings, itemCode, imageField) {
  if (!imageField) return false;
  const row = db.prepare(`SELECT local_file, source_url FROM item_images WHERE item_code = ?`).get(itemCode);
  const dir = itemImageDir();
  const ext = path.extname(imageField) || '.jpg';
  const localName = sanitizeFilename(itemCode) + ext;
  const localPath = path.join(dir, localName);

  // Skip if unchanged and file exists
  if (row && row.source_url === imageField && fs.existsSync(localPath)) return true;

  const url = /^https?:\/\//i.test(imageField) ? imageField : `${settings.url}${imageField}`;
  try {
    const res = await fetch(url, {
      headers: { 'Authorization': `token ${settings.api_key}:${settings.api_secret}` }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 2 * 1024 * 1024) throw new Error('Image larger than 2MB');
    fs.writeFileSync(localPath, buf);
    db.prepare(`INSERT OR REPLACE INTO item_images (item_code, local_file, source_url, fetched_at) VALUES (?, ?, ?, ?)`)
      .run(itemCode, localName, imageField, Date.now());
    return true;
  } catch (err) {
    console.error(`[Image] ${itemCode}: ${err.message}`);
    db.prepare(`INSERT INTO error_logs (message, stack, created_at) VALUES (?, ?, ?)`)
      .run(`Item image download failed: ${itemCode}`, err.message, Date.now());
    return false;
  }
}

async function downloadItemImages(settings, items) {
  const CONCURRENCY = 5;
  const queue = items.filter(i => i && i.image);
  if (queue.length === 0) return;
  let idx = 0, done = 0, failed = 0;
  console.log(`[Images] Starting download for ${queue.length} items`);
  async function worker() {
    while (idx < queue.length) {
      const item = queue[idx++];
      const ok = await downloadItemImage(settings, item.name, item.image);
      ok ? done++ : failed++;
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  console.log(`[Images] Done. Success: ${done}, Failed: ${failed}`);
}


async function checkExistingByOfflineId(settings, doctype, offlineId) {
  if (!offlineId) return null;
  try {
    const filterStr = encodeURIComponent(JSON.stringify([["custom_offline_id", "=", offlineId]]));
    const url = `${settings.url}/api/resource/${encodeURIComponent(doctype)}?filters=${filterStr}&fields=["name"]&limit_page_length=1`;
    const res = await fetch(url, {
      headers: { 'Authorization': `token ${settings.api_key}:${settings.api_secret}` }
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data.data && data.data.length > 0) return data.data[0].name;
    return null;
  } catch (e) {
    return null;
  }
}


// ==========================================
// 5. LOCAL RECORDS (DB)
// ==========================================
ipcMain.handle('records:create', (_event, { doctype, data }) => {
  const localId = crypto.randomUUID();
  const now = Date.now();
  const prefix = OFFLINE_ID_PREFIXES[doctype];

  const insertRecord = db.prepare(`
    INSERT INTO records (local_id, doctype, data, is_ready_to_sync, created_at) 
    VALUES (?, ?, ?, 0, ?)
  `);

  let offlineId = null;

  db.exec('BEGIN');
  try {
    if (prefix) {
      db.prepare(`INSERT OR IGNORE INTO local_counters (doctype, last_number) VALUES (?, 0)`).run(doctype);
      db.prepare(`UPDATE local_counters SET last_number = last_number + 1 WHERE doctype = ?`).run(doctype);
      const row = db.prepare(`SELECT last_number FROM local_counters WHERE doctype = ?`).get(doctype);
      // offlineId = `OFF-${prefix}-${String(row.last_number).padStart(4, '0')}`;
      const deviceCode = getDeviceCode();
      offlineId = `${prefix}-${deviceCode}-${String(row.last_number).padStart(3, '0')}`;  
    }

    const dataToSave = { ...data };
    if (offlineId) dataToSave.custom_offline_id = offlineId;

    insertRecord.run(localId, doctype, JSON.stringify(dataToSave), now);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return { localId, offlineId };
});

ipcMain.handle('records:list', (_event, doctype) => {
  return db.prepare('SELECT * FROM records WHERE doctype = ? ORDER BY created_at DESC').all(doctype);
});

// ipcMain.handle('records:update', (_event, { localId, doctype, data }) => {
//   const payload = JSON.stringify(data);
  
//   db.exec('BEGIN');
//   try {
//     db.prepare(`UPDATE records SET data = ? WHERE local_id = ?`).run(payload, localId);
//     const outboxItem = db.prepare(`SELECT * FROM sync_outbox WHERE local_id = ?`).get(localId);
//     if (outboxItem) {
//       db.prepare(`UPDATE sync_outbox SET payload = ? WHERE local_id = ?`).run(payload, localId);
//     }
//     db.exec('COMMIT');
//   } catch (err) {
//     db.exec('ROLLBACK');
//     throw err;
//   }
//   return { success: true };
// });

ipcMain.handle('records:update', (_event, { localId, doctype, data }) => {
  // Preserve existing custom_offline_id if not in incoming data
  const existing = db.prepare(`SELECT data FROM records WHERE local_id = ?`).get(localId);
  const dataToSave = { ...data };
  if (existing && existing.data) {
    try {
      const oldData = JSON.parse(existing.data);
      if (oldData.custom_offline_id && !dataToSave.custom_offline_id) {
        dataToSave.custom_offline_id = oldData.custom_offline_id;
      }
    } catch (e) { /* ignore */ }
  }

  const payload = JSON.stringify(dataToSave);
  
  db.exec('BEGIN');
  try {
    db.prepare(`UPDATE records SET data = ? WHERE local_id = ?`).run(payload, localId);
    const outboxItem = db.prepare(`SELECT * FROM sync_outbox WHERE local_id = ?`).get(localId);
    if (outboxItem) {
      db.prepare(`UPDATE sync_outbox SET payload = ? WHERE local_id = ?`).run(payload, localId);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return { success: true };
});

ipcMain.handle('records:toggle-ready', (_event, { localId, isReady }) => {
  const record = db.prepare(`SELECT * FROM records WHERE local_id = ?`).get(localId);
  if (!record) return { success: false };

  db.exec('BEGIN');
  try {
    db.prepare(`UPDATE records SET is_ready_to_sync = ? WHERE local_id = ?`).run(isReady ? 1 : 0, localId);
    if (isReady) {
      const outboxItem = db.prepare(`SELECT * FROM sync_outbox WHERE local_id = ?`).get(localId);
      if (!outboxItem) {
        db.prepare(`INSERT INTO sync_outbox (local_id, doctype, operation, payload, created_at) VALUES (?, ?, 'CREATE', ?, ?)`).run(
          localId, record.doctype, record.data, Date.now()
        );
      }
    } else {
      db.prepare(`DELETE FROM sync_outbox WHERE local_id = ?`).run(localId);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return { success: true };
});

ipcMain.handle('records:delete', (_event, localId) => {
  db.prepare(`DELETE FROM records WHERE local_id = ?`).run(localId);
  db.prepare(`DELETE FROM sync_outbox WHERE local_id = ?`).run(localId);
  return { success: true };
});

// ==========================================
// 6. SYNC
// ==========================================
ipcMain.handle('records:sync', async (_event, payload) => {
  const targetDoctype = typeof payload === 'string' ? payload : payload?.targetDoctype;
  const localIds = typeof payload === 'object' ? payload?.localIds : null;

  const config = db.prepare(`SELECT * FROM settings`).all();
  const settings = {};
  config.forEach(item => settings[item.key] = item.value);

  let query = `SELECT * FROM sync_outbox WHERE status = 'PENDING'`;
  let params = [];

  if (targetDoctype) {
    query += ` AND doctype = ?`;
    params.push(targetDoctype);
  }
  if (localIds && localIds.length > 0) {
    const placeholders = localIds.map(() => '?').join(',');
    query += ` AND local_id IN (${placeholders})`;
    params.push(...localIds);
  }
  query += ` ORDER BY created_at ASC`;

  const pending = db.prepare(query).all(...params);
  if (pending.length === 0) return { success: true, message: "No pending records found for this DocType." };

  let successCount = 0;

  for (const item of pending) {
    let payloadObj = {};
    try { payloadObj = JSON.parse(item.payload); } catch (e) {}
    const offlineId = payloadObj.custom_offline_id;

    try {
      if (offlineId) {
        const existingName = await checkExistingByOfflineId(settings, item.doctype, offlineId);
        if (existingName) {
          db.exec('BEGIN');
          db.prepare(`UPDATE sync_outbox SET status = 'COMPLETED' WHERE id = ?`).run(item.id);
          db.prepare(`UPDATE records SET server_name = ? WHERE local_id = ?`).run(existingName, item.local_id);
          db.prepare(`INSERT INTO error_logs (message, stack, created_at) VALUES (?, 'Success', ?)`).run(
            `Recovered existing ${item.doctype}: ${existingName} (matched offline ID ${offlineId})`,
            Date.now()
          );
          db.exec('COMMIT');
          successCount++;
          continue;
        }
      }

      const response = await fetch(`${settings.url}/api/resource/${item.doctype}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `token ${settings.api_key}:${settings.api_secret}`
        },
        body: item.payload
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText);
      }
      
      const resData = await response.json();
      
      db.exec('BEGIN');
      db.prepare(`UPDATE sync_outbox SET status = 'COMPLETED' WHERE id = ?`).run(item.id);
      db.prepare(`UPDATE records SET server_name = ? WHERE local_id = ?`).run(resData.data.name, item.local_id);
      
      // ADD THIS BLOCK HERE:
      db.prepare(`INSERT INTO error_logs (message, stack, created_at) VALUES (?, 'Success', ?)`).run(
        `Successfully synced ${item.doctype}: ${resData.data.name}`,
        Date.now()
      );
      
      db.exec('COMMIT');
      
      successCount++;
    } catch (error) {
      let errorMsg = error.message;
      try {
        const parsed = JSON.parse(error.message);
        if (parsed.exc_type === 'AuthenticationError') {
          errorMsg = "Authentication failed. Please check your API keys.";
        } else if (parsed._server_messages) {
          const serverMsgs = JSON.parse(parsed._server_messages);
          errorMsg = JSON.parse(serverMsgs[0]).message;
        }
      } catch (e) {}

      // Duplicate recovery
      if (offlineId && /duplicate|unique|already exists/i.test(errorMsg)) {
        const existingName = await checkExistingByOfflineId(settings, item.doctype, offlineId);
        if (existingName) {
          db.exec('BEGIN');
          db.prepare(`UPDATE sync_outbox SET status = 'COMPLETED' WHERE id = ?`).run(item.id);
          db.prepare(`UPDATE records SET server_name = ? WHERE local_id = ?`).run(existingName, item.local_id);
          db.prepare(`INSERT INTO error_logs (message, stack, created_at) VALUES (?, 'Success', ?)`).run(
            `Recovered existing ${item.doctype}: ${existingName} (matched offline ID ${offlineId})`,
            Date.now()
          );
          db.exec('COMMIT');
          successCount++;
          continue;
        }
      }

      db.prepare(`INSERT INTO error_logs (message, stack, created_at) VALUES (?, ?, ?)`).run(
        `Sync failed on ${item.doctype}`, errorMsg, Date.now()
      );
      return { success: false, message: `Sync failed on ${item.doctype}: ${errorMsg}` };
    }

  }
  return { success: true, message: `Successfully synced ${successCount} record(s) to ERPNext.` };
});

// ==========================================
// 7. SETTINGS & AUTO-SYNC
// ==========================================
ipcMain.handle('settings:get', () => {
  const s = db.prepare(`SELECT value FROM settings WHERE key = 'auto_sync'`).get();
  return s ? s.value === 'true' : false;
});

ipcMain.handle('settings:set-auto-sync', (_event, isEnabled) => {
  db.prepare(`UPDATE settings SET value = ? WHERE key = 'auto_sync'`).run(isEnabled ? 'true' : 'false');
  return { success: true };
});

ipcMain.handle('settings:run-cleanup-now', () => {
  try {
    const rules = db.prepare(`SELECT * FROM cleanup_rules`).all();
    if (rules.length === 0) return { success: false, message: "No cleanup rules found. Please add a rule first." };
    runCleanup();
    return { success: true, message: "Cleanup completed successfully." };
  } catch (error) {
    return { success: false, message: error.message };
  }
});

async function syncAllPending() {
  const config = db.prepare(`SELECT * FROM settings`).all();
  const settings = {};
  config.forEach(item => settings[item.key] = item.value);
  
  const pending = db.prepare(`SELECT * FROM sync_outbox WHERE status = 'PENDING' ORDER BY created_at ASC`).all();
  if (pending.length === 0) return;

  for (const item of pending) {
    let payloadObj = {};
    try { payloadObj = JSON.parse(item.payload); } catch (e) {}
    const offlineId = payloadObj.custom_offline_id;

    try {
      if (offlineId) {
        const existingName = await checkExistingByOfflineId(settings, item.doctype, offlineId);
        if (existingName) {
          db.prepare(`UPDATE sync_outbox SET status = 'COMPLETED' WHERE id = ?`).run(item.id);
          db.prepare(`UPDATE records SET server_name = ? WHERE local_id = ?`).run(existingName, item.local_id);
          db.prepare(`INSERT INTO error_logs (message, stack, created_at) VALUES (?, 'Success', ?)`).run(
            `Recovered existing ${item.doctype}: ${existingName} (matched offline ID ${offlineId})`,
            Date.now()
          );
          console.log(`Auto-sync RECOVERED ${item.doctype} -> ${existingName}`);
          continue;
        }
      }

      const response = await fetch(`${settings.url}/api/resource/${item.doctype}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `token ${settings.api_key}:${settings.api_secret}`
        },
        body: item.payload
      });

      if (response.ok) {
        const resData = await response.json();
        db.prepare(`UPDATE sync_outbox SET status = 'COMPLETED' WHERE id = ?`).run(item.id);
        db.prepare(`UPDATE records SET server_name = ? WHERE local_id = ?`).run(resData.data.name, item.local_id);
        console.log(`Auto-sync: Successfully synced ${item.doctype} -> ${resData.data.name}`);
        db.prepare(`INSERT INTO error_logs (message, stack, created_at) VALUES (?, 'Success', ?)`).run(
          `Successfully synced ${item.doctype}: ${resData.data.name}`,
          Date.now()
        );
      } else {
        const errorText = await response.text(); 
        console.error(`Auto-sync FAILED for ${item.doctype}:`, errorText);
        
        let cleanError = errorText;
        try {
          const parsed = JSON.parse(errorText);
          if (parsed._server_messages) {
            const msgs = JSON.parse(parsed._server_messages);
            cleanError = JSON.parse(msgs[0]).message;
          } else if (parsed.exception) {
            cleanError = parsed.exception;
          }
        } catch (e) {}

        if (offlineId && /duplicate|unique|already exists/i.test(cleanError)) {
          const existingName = await checkExistingByOfflineId(settings, item.doctype, offlineId);
          if (existingName) {
            db.prepare(`UPDATE sync_outbox SET status = 'COMPLETED' WHERE id = ?`).run(item.id);
            db.prepare(`UPDATE records SET server_name = ? WHERE local_id = ?`).run(existingName, item.local_id);
            db.prepare(`INSERT INTO error_logs (message, stack, created_at) VALUES (?, 'Success', ?)`).run(
              `Recovered existing ${item.doctype}: ${existingName} (matched offline ID ${offlineId})`,
              Date.now()
            );
            console.log(`Auto-sync RECOVERED ${item.doctype} -> ${existingName}`);
            continue;
          }
        }

        db.prepare(`INSERT INTO error_logs (message, stack, created_at) VALUES (?, ?, ?)`).run(
          `Auto-sync rejected by ERPNext for ${item.doctype}`, cleanError, Date.now()
        );
      }
    } catch (e) {
      console.error("Auto-sync failed", e);
      db.prepare(`INSERT INTO error_logs (message, stack, created_at) VALUES (?, ?, ?)`).run(
        `Auto-sync failed on ${item.doctype}`, e.message, Date.now()
      );
    }
  }
}

// ==========================================
// 8. LINK MANAGER & MASTER DATA
// ==========================================
ipcMain.handle('links:get-counts', () => {
  const counts = db.prepare(`SELECT doctype, COUNT(*) as count FROM link_cache GROUP BY doctype`).all();
  const result = {};
  counts.forEach(row => result[row.doctype] = row.count);

  // NEW: Count the Item Prices
  const itemPriceCount = db.prepare(`SELECT COUNT(*) as count FROM item_prices`).get();
  if (itemPriceCount && itemPriceCount.count > 0) {
    result['Item Price'] = itemPriceCount.count;
  }
  
  return result;
});

ipcMain.handle('links:sync-doctype', async (_event, linkDoctype) => {
  const config = db.prepare(`SELECT * FROM settings`).all();
  const settings = {};
  config.forEach(item => settings[item.key] = item.value);

  try {
    let fieldsQuery = '["name"]';
    if (linkDoctype === 'Company')  fieldsQuery = '["name", "default_currency"]';
    if (linkDoctype === 'Account')  fieldsQuery = '["name", "company", "account_currency", "is_group", "account_type"]';
    if (linkDoctype === 'Price List') fieldsQuery = '["name", "currency", "selling", "buying"]';
    if (linkDoctype === 'Employee') fieldsQuery = '["name", "employee_name"]';
    if (linkDoctype === 'Item') fieldsQuery = '["name", "item_name", "has_batch_no", "image", "description", "stock_uom"]';
    if (linkDoctype === 'Item Price') fieldsQuery = '["item_code", "price_list", "currency", "price_list_rate"]';
    if (linkDoctype === 'Batch') fieldsQuery = '["name", "item", "batch_qty"]';
    if (linkDoctype === 'Warehouse') fieldsQuery = '["name", "company", "is_group"]';
    if (linkDoctype === 'Terms and Conditions') fieldsQuery = '["name", "terms"]';

    // Ensure the DocType name is URL encoded (handles spaces correctly)
    const encodedDoctype = encodeURIComponent(linkDoctype);
    
    const response = await fetch(`${settings.url}/api/resource/${encodedDoctype}?fields=${fieldsQuery}&limit_page_length=None`, {
      headers: { 'Authorization': `token ${settings.api_key}:${settings.api_secret}` }
    });
    
    if (!response.ok) {
      // Show the actual error from ERPNext instead of "Network error"
      const errorText = await response.text();
      throw new Error(`ERPNext Error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();

    // For Payment Terms Template, fetch each template's detail to get its credit_days
    if (linkDoctype === 'Payment Terms Template') {
      const headers = { 'Authorization': `token ${settings.api_key}:${settings.api_secret}` };
      for (const d of data.data) {
        try {
          const dr = await fetch(`${settings.url}/api/resource/Payment%20Terms%20Template/${encodeURIComponent(d.name)}`, { headers });
          if (dr.ok) {
            const dj = await dr.json();
            const first = (dj.data && dj.data.terms && dj.data.terms[0]) || {};
            d._credit_days = Number(first.credit_days) || 0;
            d._payment_term = first.payment_term || '';
          }
        } catch (e) { /* ignore individual failures */ }
      }
    }
    
    db.exec('BEGIN');
    try {
      if (linkDoctype === 'Item Price') {
        db.prepare(`DELETE FROM item_prices`).run();
        const insertPrice = db.prepare(`INSERT OR REPLACE INTO item_prices (item_code, price_list, currency, rate) VALUES (?, ?, ?, ?)`);
        data.data.forEach(d => {
          if (d.item_code && d.price_list && d.price_list_rate) {
            insertPrice.run(d.item_code, d.price_list, d.currency, d.price_list_rate);
          }
        });
      } else {
        db.prepare(`DELETE FROM link_cache WHERE doctype = ?`).run(linkDoctype);
        const insertStmt = db.prepare(`INSERT INTO link_cache (doctype, name, extra_data) VALUES (?, ?, ?)`);
        data.data.forEach(d => {
          let extra = null;
          if (linkDoctype === 'Price List') {
            extra = JSON.stringify({ currency: d.currency, selling: d.selling, buying: d.buying });
          }
          if (linkDoctype === 'Company') {
            extra = JSON.stringify({ default_currency: d.default_currency });
          }
          if (linkDoctype === 'Account') {
            extra = JSON.stringify({
              company: d.company,
              account_currency: d.account_currency,
              is_group: d.is_group,
              account_type: d.account_type
            });
          }
          if (linkDoctype === 'Employee') {
            extra = JSON.stringify({ employee_name: d.employee_name });
          }
          if (linkDoctype === 'Batch') {
            extra = JSON.stringify({ item: d.item, batch_qty: d.batch_qty });
          }
          if (linkDoctype === 'Item') {
            extra = JSON.stringify({ item_name: d.item_name, has_batch_no: d.has_batch_no, image: d.image || '', description: d.description || '', stock_uom: d.stock_uom || '' });
          }
          if (linkDoctype === 'Payment Terms Template') {
            extra = JSON.stringify({ credit_days: d._credit_days || 0, payment_term: d._payment_term || '' });
          }
          if (linkDoctype === 'Warehouse') {
            extra = JSON.stringify({ company: d.company, is_group: d.is_group });
          }
          if (linkDoctype === 'Terms and Conditions') {
            extra = JSON.stringify({ terms: d.terms || '' });
          }
          insertStmt.run(linkDoctype, d.name, extra);
        });
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    if (linkDoctype === 'Item') {
      downloadItemImages(settings, data.data).catch(e => console.error('[Images] Batch failed:', e));
    }

    return { success: true, count: data.data.length };
  } catch (error) {
    return { success: false, message: error.message };
  }
});


// ==========================================
// 8b. SYNC USER PROFILE & ALLOWED DOCTYPES
// ==========================================
async function syncUserProfile(settings) {
  if (!settings || !settings.url || !settings.api_key || !settings.api_secret) {
    return;
  }

  const headers = { 'Authorization': `token ${settings.api_key}:${settings.api_secret}` };

  try {
    // 1. Get logged-in user email
    const authRes = await fetch(`${settings.url}/api/method/frappe.auth.get_logged_user`, { headers });
    if (!authRes.ok) return;
    const authData = await authRes.json();
    const userEmail = authData.message;
    if (!userEmail) return;

    db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('app_profile_user', ?)`).run(userEmail);

    // 2. Query Sync User Profile directly instead of /api/resource/DocType/...
    const filterStr = encodeURIComponent(JSON.stringify([["user", "=", userEmail]]));
    const listRes = await fetch(
      `${settings.url}/api/resource/Sync%20User%20Profile?filters=${filterStr}&fields=["name"]&limit_page_length=1`,
      { headers }
    );

    if (!listRes.ok) {
      // 404 = DocTypes missing; 403 = API user lacks permission on Sync User Profile
      db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('app_profile_state', 'MISSING_DOCTYPES')`).run();
      db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('app_allowed_doctypes', '[]')`).run();
      console.log(`[Profile] Sync User Profile query failed with HTTP ${listRes.status} (missing DocTypes or permission error).`);
      return;
    }

    const listData = await listRes.json();

    // 3. If no record matches this user -> State 2
    if (!listData.data || listData.data.length === 0) {
      db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('app_profile_state', 'NO_PROFILE_ASSIGNED')`).run();
      db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('app_allowed_doctypes', '[]')`).run();
      console.log(`[Profile] No Sync User Profile assigned for ${userEmail}.`);
      return;
    }

    // 4. Fetch the profile record (includes child table allowed_doctypes)
    const profileName = listData.data[0].name;
    const docRes = await fetch(
      `${settings.url}/api/resource/Sync%20User%20Profile/${encodeURIComponent(profileName)}`,
      { headers }
    );

    if (!docRes.ok) {
      db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('app_profile_state', 'MISSING_DOCTYPES')`).run();
      db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('app_allowed_doctypes', '[]')`).run();
      console.log(`[Profile] Failed to fetch profile "${profileName}" detail (HTTP ${docRes.status}).`);
      return;
    }

    const docData = await docRes.json();
    const rows = (docData.data && docData.data.allowed_doctypes) || [];
    const allowed = [...new Set(rows.map(r => r.doctype_name).filter(Boolean))];

    if (allowed.length === 0) {
      db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('app_profile_state', 'NO_PROFILE_ASSIGNED')`).run();
      db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('app_allowed_doctypes', '[]')`).run();
      console.log(`[Profile] Profile "${profileName}" has no allowed doctypes.`);
      return;
    }

    db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('app_profile_state', 'OK')`).run();
    db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('app_allowed_doctypes', ?)`).run(JSON.stringify(allowed));
    console.log(`[Profile] Allowed DocTypes for ${userEmail}:`, allowed);
  } catch (e) {
    console.error("Failed to sync user profile:", e);
  }
}

function getProfilePayload() {
  const stateRow = db.prepare(`SELECT value FROM settings WHERE key = 'app_profile_state'`).get();
  const allowedRow = db.prepare(`SELECT value FROM settings WHERE key = 'app_allowed_doctypes'`).get();
  const userRow = db.prepare(`SELECT value FROM settings WHERE key = 'app_profile_user'`).get();

  // let state = stateRow ? stateRow.value : 'NO_PROFILE_ASSIGNED';
  let state = stateRow ? stateRow.value : 'MISSING_DOCTYPES';
  let allowed = [];
  try {
    allowed = allowedRow && allowedRow.value ? JSON.parse(allowedRow.value) : [];
  } catch (e) {
    allowed = [];
  }
  const userEmail = userRow ? userRow.value : '';

  return { state, allowed, userEmail };
}


// Auto-download Masters
// ipcMain.handle('links:sync-all', async () => {
//   const config = db.prepare(`SELECT * FROM settings`).all();
//   const settings = {};
async function performMasterSync() {
  const config = db.prepare(`SELECT * FROM settings`).all();
  const settings = {};

  config.forEach(item => settings[item.key] = item.value);
  if (!settings.url) return { success: false, message: "Not logged in" };

  const doctypesToSync = [
    "Company", "Customer", "Customer Group", "Supplier", "Supplier Group", "Employee",
    "Item", "Item Group", "UOM", "Territory", "Country", "Designation", "Department", "Account", 
    "Sales Person", "Currency", "Price List", "Item Price", "Payment Terms Template", "Terms and Conditions",
    "Batch", "Warehouse"
  ];

  let successCount = 0;
  let failedDocs = [];

  for (const doctype of doctypesToSync) {
    try {
      let fieldsQuery = '["name"]';
      if (doctype === 'Company')  fieldsQuery = '["name", "default_currency"]';
      if (doctype === 'Account')  fieldsQuery = '["name", "company", "account_currency", "is_group", "account_type"]';
      if (doctype === 'Price List') fieldsQuery = '["name", "currency", "selling", "buying"]';
      if (doctype === 'Item') fieldsQuery = '["name", "item_name", "has_batch_no", "image", "description", "stock_uom"]';
      if (doctype === 'Employee') fieldsQuery = '["name", "employee_name"]';
      if (doctype === 'Item Price') fieldsQuery = '["item_code", "price_list", "currency", "price_list_rate"]';
      if (doctype === 'Batch') fieldsQuery = '["name", "item", "batch_qty"]';
      if (doctype === 'Warehouse') fieldsQuery = '["name", "company", "is_group"]';
      if (doctype === 'Terms and Conditions') fieldsQuery = '["name", "terms"]';

      
      const encodedDoctype = encodeURIComponent(doctype);
      
      const response = await fetch(`${settings.url}/api/resource/${encodedDoctype}?fields=${fieldsQuery}&limit_page_length=None`, {
        headers: { 'Authorization': `token ${settings.api_key}:${settings.api_secret}` }
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`ERPNext Error: ${response.status} - ${errorText}`);
      }

      const data = await response.json();

      if (doctype === 'Payment Terms Template') {
        const headers = { 'Authorization': `token ${settings.api_key}:${settings.api_secret}` };
        for (const d of data.data) {
          try {
            const dr = await fetch(`${settings.url}/api/resource/Payment%20Terms%20Template/${encodeURIComponent(d.name)}`, { headers });
            if (dr.ok) {
              const dj = await dr.json();
              const first = (dj.data && dj.data.terms && dj.data.terms[0]) || {};
              d._credit_days = Number(first.credit_days) || 0;
              d._payment_term = first.payment_term || '';
            }
          } catch (e) { /* ignore */ }
        }
      }
      

      db.exec('BEGIN');
      try {
        if (doctype === 'Item Price') {
          db.prepare(`DELETE FROM item_prices`).run();
          const insertPrice = db.prepare(`INSERT OR REPLACE INTO item_prices (item_code, price_list, currency, rate) VALUES (?, ?, ?, ?)`);
          data.data.forEach(d => {
            if (d.item_code && d.price_list && d.price_list_rate) {
              insertPrice.run(d.item_code, d.price_list, d.currency, d.price_list_rate);
            }
          });
        } else {
          db.prepare(`DELETE FROM link_cache WHERE doctype = ?`).run(doctype);
          const insertStmt = db.prepare(`INSERT INTO link_cache (doctype, name, extra_data) VALUES (?, ?, ?)`);
          data.data.forEach(d => {
            let extra = null;
            if (doctype === 'Price List') {
              extra = JSON.stringify({ currency: d.currency, selling: d.selling, buying: d.buying });
            }
            if (doctype === 'Item') {
              extra = JSON.stringify({ item_name: d.item_name, has_batch_no: d.has_batch_no, image: d.image || '', description: d.description || '', stock_uom: d.stock_uom || '' });
            }
            if (doctype === 'Company') {
              extra = JSON.stringify({ default_currency: d.default_currency });
            }
            if (doctype === 'Account') {
              extra = JSON.stringify({
                company: d.company,
                account_currency: d.account_currency,
                is_group: d.is_group,
                account_type: d.account_type
              });
            }
            if (doctype === 'Employee') {
              extra = JSON.stringify({ employee_name: d.employee_name });
            }
            if (doctype === 'Batch') {
              extra = JSON.stringify({ item: d.item, batch_qty: d.batch_qty });
            }
            if (doctype === 'Item') {
              extra = JSON.stringify({ item_name: d.item_name, has_batch_no: d.has_batch_no, image: d.image || '' });
            }
            if (doctype === 'Payment Terms Template') {
              extra = JSON.stringify({ credit_days: d._credit_days || 0, payment_term: d._payment_term || '' });
            }
            if (doctype === 'Warehouse') {
              extra = JSON.stringify({ company: d.company, is_group: d.is_group });
            }
            if (doctype === 'Terms and Conditions') {
              extra = JSON.stringify({ terms: d.terms || '' });
            }
            insertStmt.run(doctype, d.name, extra);

          });
        }
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }

      if (doctype === 'Item') {
        downloadItemImages(settings, data.data).catch(e => console.error('[Images] Batch failed:', e));
      }
      
      successCount++;
    } catch (error) {
      console.error(`Failed to auto-sync ${doctype}:`, error.message);
      failedDocs.push(doctype);
    }
  }

  await syncUserProfile(settings);

  if (failedDocs.length > 0) return { success: true, message: `Synced ${successCount} lists. Failed: ${failedDocs.join(', ')}` };
  return { success: true, message: `Successfully synced ${successCount} master lists.` };
}

ipcMain.handle('links:sync-all', async () => {
  return await performMasterSync();
});

// ==========================================
// 9. RESET DATA & CLEANUP
// ==========================================
ipcMain.handle('settings:reset-data', () => {
  try {
    db.exec('BEGIN');
    db.prepare(`DELETE FROM records`).run();
    db.prepare(`DELETE FROM sync_outbox`).run();
    db.prepare(`DELETE FROM error_logs`).run();
    db.prepare(`DELETE FROM link_cache`).run();
    db.prepare(`DELETE FROM schema_cache`).run();
    db.prepare(`DELETE FROM cleanup_rules`).run();
    db.exec('COMMIT');
    return { success: true };
  } catch (error) {
    db.exec('ROLLBACK');
    return { success: false, message: error.message };
  }
});

ipcMain.handle('settings:get-cleanup-rules', () => {
  const defaultDoctypes = [
    "Customer", "Supplier", "Item", "Quotation", "Sales Order", "Sales Invoice",
    "Delivery Note", "Purchase Order", "Purchase Receipt", "Purchase Invoice",
    "Payment Entry", "Journal Entry"
  ];
  const insertDefault = db.prepare(`INSERT OR IGNORE INTO cleanup_rules (doctype, days) VALUES (?, 14)`);
  for (const dt of defaultDoctypes) {
    insertDefault.run(dt);
  }
  return db.prepare(`SELECT * FROM cleanup_rules`).all();
});

// ipcMain.handle('settings:get-cleanup-rules', () => {
//   return db.prepare(`SELECT * FROM cleanup_rules`).all();
// });

ipcMain.handle('settings:save-cleanup-rule', (_event, { doctype, days }) => {
  if (days === null || days === 0) {
    db.prepare(`DELETE FROM cleanup_rules WHERE doctype = ?`).run(doctype);
  } else {
    db.prepare(`INSERT OR REPLACE INTO cleanup_rules (doctype, days) VALUES (?, ?)`).run(doctype, days);
  }
  return { success: true };
});

function runCleanup() {
  const rules = db.prepare(`SELECT * FROM cleanup_rules`).all();
  if (rules.length === 0) return;
  db.exec('BEGIN');
  try {
    for (const rule of rules) {
      const cutoffDate = Date.now() - (rule.days * 24 * 60 * 60 * 1000);
      const res = db.prepare(`DELETE FROM records WHERE doctype = ? AND server_name IS NOT NULL AND created_at < ?`).run(rule.doctype, cutoffDate);
      db.prepare(`DELETE FROM sync_outbox WHERE doctype = ? AND status = 'COMPLETED' AND local_id NOT IN (SELECT local_id FROM records)`).run(rule.doctype);
      if (res.changes > 0) {
        const msg = `Cleanup: Removed ${res.changes} old ${rule.doctype} records.`;
        db.prepare(`INSERT INTO error_logs (message, stack, created_at) VALUES (?, 'Success', ?)`).run(msg, Date.now());
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error("Cleanup failed:", err);
  }
}

// ==========================================
// 10. LOGS & ERROR HANDLING
// ==========================================
ipcMain.handle('logs:list', () => {
  return db.prepare(`SELECT * FROM error_logs ORDER BY created_at DESC LIMIT 100`).all();
});

ipcMain.handle('logs:clear', () => {
  db.prepare(`DELETE FROM error_logs`).run();
  return { success: true };
});

ipcMain.handle('settings:get-log-retention', () => {
  const s = db.prepare(`SELECT value FROM settings WHERE key = 'log_retention_days'`).get();
  return s ? parseInt(s.value) : 7;
});

ipcMain.handle('settings:set-log-retention', (_event, days) => {
  db.prepare(`UPDATE settings SET value = ? WHERE key = 'log_retention_days'`).run(days.toString());
  return { success: true };
});

function clearOldLogs() {
  const retentionSetting = db.prepare(`SELECT value FROM settings WHERE key = 'log_retention_days'`).get();
  const days = retentionSetting ? parseInt(retentionSetting.value) : 7;
  const cutoff = Date.now() - (days * 24 * 60 * 60 * 1000);
  db.prepare(`DELETE FROM error_logs WHERE created_at < ?`).run(cutoff);
}

// ==========================================
// 11. USER & ABOUT
// ==========================================
ipcMain.handle('user:get-info', async () => {
  const config = db.prepare(`SELECT * FROM settings`).all();
  const settings = {};
  config.forEach(item => settings[item.key] = item.value);
  if (!settings.url) return null;

  try {
    const authRes = await fetch(`${settings.url}/api/method/frappe.auth.get_logged_user`, {
      headers: { 'Authorization': `token ${settings.api_key}:${settings.api_secret}` }
    });
    const authData = await authRes.json();
    const userEmail = authData.message;

    const userRes = await fetch(`${settings.url}/api/resource/User/${encodeURIComponent(userEmail)}`, {
      headers: { 'Authorization': `token ${settings.api_key}:${settings.api_secret}` }
    });
    const userData = await userRes.json();
    
    let empData = null;
    try {
      const empRes = await fetch(`${settings.url}/api/resource/Employee?filters=[["user_id","=","${userEmail}"]]&fields=["name","designation","department","date_of_joining","company"]`, {
        headers: { 'Authorization': `token ${settings.api_key}:${settings.api_secret}` }
      });
      const empJson = await empRes.json();
      if (empJson.data && empJson.data.length > 0) empData = empJson.data[0];
    } catch (e) {}

    const getCachedName = (doctype, name) => name || "N/A";

    let displayRole = "No Role Profile";
    if (userData.data.roles && userData.data.roles.length > 0) {
      displayRole = userData.data.roles.slice(0, 3).map(r => r.role).join(', ');
      if (userData.data.roles.length > 3) displayRole += '...';
    }

    return {
      email: userEmail,
      full_name: userData.data.full_name || userEmail,
      user_image: userData.data.user_image || null,
      role_profile: displayRole,
      employee: empData ? {
        employee_id: empData.name,
        designation: getCachedName("Designation", empData.designation),
        department: getCachedName("Department", empData.department),
        date_of_joining: empData.date_of_joining || "N/A",
        company: getCachedName("Company", empData.company)
      } : null,
      login: {
        url: settings.url,
        api_key: settings.api_key ? `${settings.api_key.slice(0, 4)}••••••••` : 'N/A',
        api_secret: settings.api_secret ? `••••••••${settings.api_secret.slice(-4)}` : 'N/A'
      }
    };
  } catch (error) {
    console.error("Profile fetch error:", error);
    return {
      email: "Offline User",
      full_name: "User",
      user_image: null,
      role_profile: "No Role Profile",
      employee: null,
      login: { url: 'N/A', api_key: 'N/A', api_secret: 'N/A' }
    };
  }
});

ipcMain.handle('settings:get-app-info', () => {
  const url = db.prepare(`SELECT value FROM settings WHERE key = 'url'`).get();
  return {
    appName: 'ERPNext SyncFlow',
    client: 'Future Medicals',
    version: '2.0.0',
    developer: "Buyinza Devp't",
    whatsapp: '+256 703455638',
    connectedUrl: url ? url.value : 'Not connected'
  };
});

// ==========================================
// 12. SESSION DEFAULTS
// ==========================================
ipcMain.handle('settings:save-default', (_event, { key, value }) => {
  db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)`).run(`default_${key}`, value);
  return { success: true };
});

ipcMain.handle('settings:get-defaults', () => {
  const rows = db.prepare(`SELECT key, value FROM settings WHERE key LIKE 'default_%'`).all();
  const defaults = {};
  rows.forEach(r => {
    defaults[r.key.replace('default_', '')] = r.value;
  });
  return defaults;
});


ipcMain.handle('profile:get-allowed-doctypes', () => {
  return getProfilePayload();
});

ipcMain.handle('profile:resync', async () => {
  const config = db.prepare(`SELECT * FROM settings`).all();
  const settings = {};
  config.forEach(item => settings[item.key] = item.value);
  await syncUserProfile(settings);
  return getProfilePayload();
});


// ================================
// 13. LOOK UP ITEM PRICES
// ================================
ipcMain.handle('items:get-rate', (_event, { itemCode, priceList }) => {
  try {
    // Look up the price in the local database
    const price = db.prepare(`SELECT rate FROM item_prices WHERE item_code = ? AND price_list = ?`).get(itemCode, priceList);
    
    if (price) {
      return { rate: price.rate };
    }
    return { rate: 0 }; // Return 0 if not found
  } catch (error) {
    return { rate: 0 };
  }
});

// ==================================
// 14. FETCH THE TERMS DETAILS
// ==================================
ipcMain.handle('items:get-terms-and-conditions', async (_event, templateName) => {
  // 1. Try local cache first (works offline)
  try {
    const row = db.prepare(`SELECT extra_data FROM link_cache WHERE doctype = 'Terms and Conditions' AND name = ?`).get(templateName);
    if (row && row.extra_data) {
      const extra = JSON.parse(row.extra_data);
      if (extra.terms) return { success: true, text: extra.terms };
    }
  } catch (e) { /* ignore */ }

  // 2. Fallback to network if not cached
  const config = db.prepare(`SELECT * FROM settings`).all();
  const settings = {};
  config.forEach(item => settings[item.key] = item.value);

  try {
    const response = await fetch(`${settings.url}/api/resource/Terms and Conditions/${encodeURIComponent(templateName)}`, {
      headers: { 'Authorization': `token ${settings.api_key}:${settings.api_secret}` }
    });
    const data = await response.json();
    return { success: true, text: data.data.terms || "" };
  } catch (error) {
    return { success: false, text: "" };
  }
});


// ipcMain.handle('items:get-terms-and-conditions', async (_event, templateName) => {
//   const config = db.prepare(`SELECT * FROM settings`).all();
//   const settings = {};
//   config.forEach(item => settings[item.key] = item.value);

//   try {
//     const response = await fetch(`${settings.url}/api/resource/Terms and Conditions/${encodeURIComponent(templateName)}`, {
//       headers: { 'Authorization': `token ${settings.api_key}:${settings.api_secret}` }
//     });
//     const data = await response.json();
    
//     // ERPNext stores the text in the "terms" field
//     return { success: true, text: data.data.terms || "" }; 
//   } catch (error) {
//     return { success: false, text: "" };
//   }
// });

// ==========================================
// COMPANY CURRENCY DEFAULT
// ==========================================
ipcMain.handle('company:get-currency', (_event, companyName) => {
  try {
    // 1. Look for 'extra_data' instead of 'extra'
    const row = db.prepare(`SELECT extra_data FROM link_cache WHERE doctype = 'Company' AND name LIKE ?`).get(companyName.trim());
    
    console.log(`[DEBUG] Looking for Company: "${companyName.trim()}". Found:`, row);

    if (row && row.extra_data) {
      // 2. Parse 'extra_data'
      const parsed = JSON.parse(row.extra_data);
      // 3. Return 'default_currency' (since that's how it's saved in your sync functions)
      return parsed.default_currency || parsed.currency || '';
    }
  } catch (e) {
    console.error('Error fetching company currency:', e);
  }
  return '';
});

ipcMain.handle('item:get-image-base64', (_event, itemCode) => {
  try {
    const row = db.prepare(`SELECT local_file FROM item_images WHERE item_code = ?`).get(itemCode);
    if (!row || !row.local_file) return { success: false };
    const filePath = path.join(itemImageDir(), row.local_file);
    if (!fs.existsSync(filePath)) return { success: false };
    const buf = fs.readFileSync(filePath);
    const ext = path.extname(row.local_file).toLowerCase();
    const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    return { success: true, mime, data: buf.toString('base64') };
  } catch (e) {
    console.error('get-image-base64 error:', e);
    return { success: false };
  }
});

ipcMain.handle('item:has-image', (_event, itemCode) => {
  const row = db.prepare(`SELECT local_file FROM item_images WHERE item_code = ?`).get(itemCode);
  return !!(row && row.local_file);
});

ipcMain.handle('app:get-asset-base64', (_event, filename) => {
  try {
    const basePath = app.isPackaged
      ? path.join(process.resourcesPath, 'public')
      : path.join(__dirname, '..', '..', 'public');

    const filePath = path.join(basePath, filename);

    if (!fs.existsSync(filePath)) {
      console.error('Asset not found:', filePath);
      return { success: false };
    }

    const buf = fs.readFileSync(filePath);
    const ext = path.extname(filename).toLowerCase();
    const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    return { success: true, mime, data: buf.toString('base64') };
  } catch (e) {
    console.error('get-asset-base64 error:', e);
    return { success: false };
  }
});

// ipcMain.handle('app:get-asset-base64', (_event, filename) => {
//   try {
//     const { app } = require('electron');
//     const filePath = path.join(app.getAppPath(), 'public', filename);
//     if (!fs.existsSync(filePath)) return { success: false };
//     const buf = fs.readFileSync(filePath);
//     const ext = path.extname(filename).toLowerCase();
//     const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
//     return { success: true, mime, data: buf.toString('base64') };
//   } catch (e) {
//     console.error('get-asset-base64 error:', e);
//     return { success: false };
//   }
// });

ipcMain.handle('payment-terms:get-credit-days', (_event, templateName) => {
  try {
    const row = db.prepare(`SELECT extra_data FROM link_cache WHERE doctype = 'Payment Terms Template' AND name = ?`).get(templateName);
    if (row && row.extra_data) {
      const extra = JSON.parse(row.extra_data);
      return { success: true, credit_days: Number(extra.credit_days) || 0 };
    }
    return { success: false, credit_days: 0 };
  } catch (e) {
    return { success: false, credit_days: 0 };
  }
});


// Export it so main.js can use it
module.exports = { syncAllPending, runCleanup, clearOldLogs, performMasterSync };
// module.exports = { syncAllPending, runCleanup, clearOldLogs };