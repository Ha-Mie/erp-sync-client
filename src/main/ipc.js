const { ipcMain } = require('electron');
const crypto = require('crypto');
const db = require('./database');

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
    return []; // Still return empty, but the terminal will show the real error!
  }
});

// Fetch the schema for child tables (like Sales Invoice Item)
ipcMain.handle('doctypes:child-schema', async (_event, childDoctype) => {
  const config = db.prepare(`SELECT * FROM settings`).all();
  const settings = {};
  config.forEach(item => settings[item.key] = item.value);

  try {
    // 1. Try fetching from ERPNext
    const response = await fetch(`${settings.url}/api/resource/DocType/${childDoctype}`, {
      headers: { 'Authorization': `token ${settings.api_key}:${settings.api_secret}` }
    });
    const data = await response.json();
    
    const excluded = ['Section Break', 'Column Break', 'Tab Break', 'HTML', 'Button'];
    const fields = data.data.fields.filter(f => !excluded.includes(f.fieldtype) && !f.read_only);
    
    // 2. Save to cache
    db.prepare(`INSERT OR REPLACE INTO schema_cache (doctype, schema_json) VALUES (?, ?)`).run(
      childDoctype, JSON.stringify(fields)
    );

    return fields;
  } catch (error) {
    // 3. If offline, load from cache
    console.log(`Offline: Loading child schema for ${childDoctype} from cache.`);
    const cached = db.prepare(`SELECT schema_json FROM schema_cache WHERE doctype = ?`).get(childDoctype);
    if (cached) return JSON.parse(cached.schema_json);
    return [];
  }
});


// ==========================================
// 4. LINK OPTIONS
// ==========================================
ipcMain.handle('doctypes:link-options', async (_event, { linkDoctype, filters }) => {
  try {
    let cached = db.prepare(`SELECT name, label, extra FROM link_cache WHERE doctype = ?`).all(linkDoctype);
    
    // --- MULTI-CURRENCY FILTER LOGIC ---
    if (linkDoctype === 'Account' && filters && filters.company && filters.multi_currency === false) {
      // 1. Get the company's currency
      const companyRecord = db.prepare(`SELECT extra FROM link_cache WHERE doctype = 'Company' AND name = ?`).get(filters.company);
      
      if (companyRecord && companyRecord.extra) {
        const companyCurrency = JSON.parse(companyRecord.extra).currency;
        
        // 2. Filter accounts to only match the company currency
        cached = cached.filter(acc => {
          // if (!acc.extra) return false;
          if (!acc.extra) return true; 
          const accCurrency = JSON.parse(acc.extra).currency;
          return accCurrency === companyCurrency;
        });
      }
    }

    // Return the options formatted for the <select> dropdown
    return cached.map(d => ({
      value: d.name,
      label: d.label || d.name
    }));
  } catch (error) {
    console.error(`Error reading link cache for ${linkDoctype}:`, error);
    return [];
  }
});


// ==========================================
// 5. LOCAL RECORDS (DB)
// ==========================================
ipcMain.handle('records:create', (_event, { doctype, data }) => {
  const localId = crypto.randomUUID();
  const now = Date.now();

  const insertRecord = db.prepare(`
    INSERT INTO records (local_id, doctype, data, is_ready_to_sync, created_at) 
    VALUES (?, ?, ?, 0, ?)
  `);

  db.exec('BEGIN');
  try {
    insertRecord.run(localId, doctype, JSON.stringify(data), now);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return { localId };
});



ipcMain.handle('records:list', (_event, doctype) => {
  return db.prepare('SELECT * FROM records WHERE doctype = ? ORDER BY created_at DESC').all(doctype);
});


ipcMain.handle('records:update', (_event, { localId, doctype, data }) => {
  const payload = JSON.stringify(data);
  
  db.exec('BEGIN');
  try {
    // 1. Update the record
    db.prepare(`UPDATE records SET data = ? WHERE local_id = ?`).run(payload, localId);
    
    // 2. If it's in the outbox, update the outbox payload too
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
  // Handle both old calls (string) and new calls (object)
  const targetDoctype = typeof payload === 'string' ? payload : payload?.targetDoctype;
  const localIds = typeof payload === 'object' ? payload?.localIds : null;

  const config = db.prepare(`SELECT * FROM settings`).all();
  const settings = {};
  config.forEach(item => settings[item.key] = item.value);

  let query = `SELECT * FROM sync_outbox WHERE status = 'PENDING'`;
  let params = [];

  // Filter by DocType
  if (targetDoctype) {
    query += ` AND doctype = ?`;
    params.push(targetDoctype);
  }
  
  // Filter by specific selected IDs
  if (localIds && localIds.length > 0) {
    const placeholders = localIds.map(() => '?').join(',');
    query += ` AND local_id IN (${placeholders})`;
    params.push(...localIds);
  }
  
  query += ` ORDER BY created_at ASC`;

  const pending = db.prepare(query).all(...params);
  
  // Clear message if nothing to sync
  if (pending.length === 0) {
    return { success: true, message: "No pending records found for this DocType." };
  }

  let successCount = 0;

  for (const item of pending) {
    try {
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

      db.prepare(`INSERT INTO error_logs (message, stack, created_at) VALUES (?, ?, ?)`).run(
        `Sync failed on ${item.doctype}`, 
        errorMsg, 
        Date.now()
      );
      
      // Stop the whole sync process if one fails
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
    // Check if any rules exist before running
    const rules = db.prepare(`SELECT * FROM cleanup_rules`).all();
    if (rules.length === 0) {
      return { 
        success: false, 
        message: "No cleanup rules found. Please add a rule first." 
      };
    }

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
    try {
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

        // NEW: Save success to Error Logs (we use 'Success' as the stack to identify it later)
        db.prepare(`INSERT INTO error_logs (message, stack, created_at) VALUES (?, 'Success', ?)`).run(
          `Successfully synced ${item.doctype}: ${resData.data.name}`,
          Date.now()
        );

      } else {
        const errorText = await response.text(); 
        console.error(`Auto-sync FAILED for ${item.doctype}:`, errorText);
        
        // Extract the actual error message if it's JSON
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

        // Save to Error Logs so the user sees it
        db.prepare(`INSERT INTO error_logs (message, stack, created_at) VALUES (?, ?, ?)`).run(
          `Auto-sync rejected by ERPNext for ${item.doctype}`, 
          cleanError, 
          Date.now()
        );
      }
    } catch (e) {
      console.error("Auto-sync failed", e);
      // Save network errors to Error Logs
      db.prepare(`INSERT INTO error_logs (message, stack, created_at) VALUES (?, ?, ?)`).run(
        `Auto-sync failed on ${item.doctype}`, 
        e.message, 
        Date.now()
      );
    }
  }
}


// Add this near your other handlers
ipcMain.handle('links:get-counts', () => {
  // Query to group cached records by doctype and count them
  const counts = db.prepare(`SELECT doctype, COUNT(*) as count FROM link_cache GROUP BY doctype`).all();
  const result = {};
  counts.forEach(row => {
    result[row.doctype] = row.count;
  });
  return result;
});

ipcMain.handle('links:sync-doctype', async (_event, linkDoctype) => {
  const config = db.prepare(`SELECT * FROM settings`).all();
  const settings = {};
  config.forEach(item => settings[item.key] = item.value);

  try {
    // Ask for extra fields based on the doctype
    let fieldsArr = ["name"];
    if (linkDoctype === 'Employee') fieldsArr.push("employee_name");
    if (linkDoctype === 'Account') fieldsArr.push("account_currency");
    if (linkDoctype === 'Company') fieldsArr.push("default_currency");
    
    const fields = JSON.stringify(fieldsArr);
    const response = await fetch(`${settings.url}/api/resource/${linkDoctype}?fields=${encodeURIComponent(fields)}&limit_page_length=None`, {
      headers: { 'Authorization': `token ${settings.api_key}:${settings.api_secret}` }
    });
    
    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(`HTTP ${response.status}: ${errBody.slice(0, 400)}`);
    }
    
    const data = await response.json();
    
    // Clear existing cache for this doctype to avoid duplicates
    db.prepare(`DELETE FROM link_cache WHERE doctype = ?`).run(linkDoctype);

    // Save new data with the label and extra currency data
    const insertStmt = db.prepare(`INSERT INTO link_cache (doctype, name, label, extra) VALUES (?, ?, ?, ?)`);
    db.exec('BEGIN');
    data.data.forEach(d => {
      const displayLabel = d.employee_name ? d.employee_name : d.name;
      let extraData = null;
      if (d.account_currency) extraData = JSON.stringify({ currency: d.account_currency });
      if (d.default_currency) extraData = JSON.stringify({ currency: d.default_currency });
      
      insertStmt.run(linkDoctype, d.name, displayLabel, extraData);
    });
    db.exec('COMMIT');

    return { success: true, count: data.data.length };
  } catch (error) {
    return { success: false, message: error.message };
  }
});


// ============================================
// Clear the database on new site login
// ============================================
ipcMain.handle('settings:reset-data', () => {
  try {
    db.exec('BEGIN');
    // Delete all transactions and queues
    db.prepare(`DELETE FROM records`).run();
    db.prepare(`DELETE FROM sync_outbox`).run();
    db.prepare(`DELETE FROM error_logs`).run();
    
    // Delete all master data and caches
    db.prepare(`DELETE FROM link_cache`).run();
    db.prepare(`DELETE FROM schema_cache`).run();
    
    // Delete cleanup rules (optional, but good for a fresh start)
    db.prepare(`DELETE FROM cleanup_rules`).run();
    
    db.exec('COMMIT');
    return { success: true };
  } catch (error) {
    db.exec('ROLLBACK');
    return { success: false, message: error.message };
  }
});


//=============================================
// 8. CLEANUP RULES & LOGIC
//=============================================
// Add these handlers
ipcMain.handle('settings:get-cleanup-rules', () => {
  return db.prepare(`SELECT * FROM cleanup_rules`).all();
});

ipcMain.handle('settings:save-cleanup-rule', (_event, { doctype, days }) => {
  if (days === null || days === 0) {
    // If days is 0 or null, remove the rule (keep forever)
    db.prepare(`DELETE FROM cleanup_rules WHERE doctype = ?`).run(doctype);
  } else {
    db.prepare(`INSERT OR REPLACE INTO cleanup_rules (doctype, days) VALUES (?, ?)`).run(doctype, days);
  }
  return { success: true };
});

// The cleanup function
function runCleanup() {
  const rules = db.prepare(`SELECT * FROM cleanup_rules`).all();
  if (rules.length === 0) return;

  db.exec('BEGIN');
  try {
    for (const rule of rules) {
      const cutoffDate = Date.now() - (rule.days * 24 * 60 * 60 * 1000);
      
      // Delete synced records older than X days
      const res = db.prepare(`
        DELETE FROM records 
        WHERE doctype = ? AND server_name IS NOT NULL AND created_at < ?
      `).run(rule.doctype, cutoffDate);
      
      // Clean up orphaned outbox entries
      db.prepare(`
        DELETE FROM sync_outbox 
        WHERE doctype = ? AND status = 'COMPLETED' AND local_id NOT IN (SELECT local_id FROM records)
      `).run(rule.doctype);

      if (res.changes > 0) {
        const msg = `Cleanup: Removed ${res.changes} old ${rule.doctype} records.`;
        console.log(msg);
        // NEW: Save to error logs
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
// 9. ERROR LOGS
// ==========================================
ipcMain.handle('logs:add', (_event, { message, stack }) => {
  const now = Date.now();
  db.prepare(`INSERT INTO error_logs (message, stack, created_at) VALUES (?, ?, ?)`).run(message, stack || '', now);
  return { success: true };
});

ipcMain.handle('logs:list', () => {
  return db.prepare(`SELECT * FROM error_logs ORDER BY created_at DESC LIMIT 100`).all();
});

ipcMain.handle('logs:clear', () => {
  db.prepare(`DELETE FROM error_logs`).run();
  return { success: true };
});

// ==========================================
// 10. USER INFO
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
    
    // Fetch Employee Details (Explicitly asking for the fields)
    let empData = null;
    try {
      const empRes = await fetch(`${settings.url}/api/resource/Employee?filters=[["user_id","=","${userEmail}"]]&fields=["name","designation","department","date_of_joining","company"]`, {
        headers: { 'Authorization': `token ${settings.api_key}:${settings.api_secret}` }
      });

      const empJson = await empRes.json();
      if (empJson.data && empJson.data.length > 0) {
        empData = empJson.data[0];
      }
    } catch (e) {
       console.log("Error fetching employee:", e);
    }

    // HELPER: Look up the display name from the Link Cache
    const getCachedName = (doctype, name) => {
      if (!name) return "N/A";
      // We just return the name because our cache stores the 'name' (which is the ID)
      // But if you want to map it to a title later, you can change this query.
      return name; 
    };

    let displayRole = "No Role Profile";

    // Since Role Profile API is restricted, we fall back to the user's Roles
    if (userData.data.roles && userData.data.roles.length > 0) {
      // Take the first 3 roles so it doesn't look cluttered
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

    // FALLBACK: If API fails, return the email at least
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


//handler to auto-download masters
ipcMain.handle('links:sync-all', async () => {
  const config = db.prepare(`SELECT * FROM settings`).all();
  const settings = {};
  config.forEach(item => settings[item.key] = item.value);
  if (!settings.url) return { success: false, message: "Not logged in" };

  // The essential master data to download on login
  const doctypesToSync = [
    "Company", "Customer", "Customer Group", "Employee", "Supplier", "Supplier Group",
    "Item", "Item Group", "UOM", "Territory", "Country", "Designation", "Department", "Account", "Sales Person", "Currency"
  ];

  let successCount = 0;
  let failedDocs = [];

  for (const doctype of doctypesToSync) {
    try {
      // Ask for extra fields based on the doctype
      let fieldsArr = ["name"];
      if (doctype === 'Employee') fieldsArr.push("employee_name");
      if (doctype === 'Account') fieldsArr.push("account_currency");
      if (doctype === 'Company') fieldsArr.push("default_currency");
      
      const fields = JSON.stringify(fieldsArr);
      const response = await fetch(`${settings.url}/api/resource/${doctype}?fields=${encodeURIComponent(fields)}&limit_page_length=None`, {
        headers: { 'Authorization': `token ${settings.api_key}:${settings.api_secret}` }
      });
      
      if (!response.ok) {
        const errBody = await response.text();
        throw new Error(`HTTP ${response.status}: ${errBody.slice(0, 400)}`);
      }
      
      const data = await response.json();
      
      db.prepare(`DELETE FROM link_cache WHERE doctype = ?`).run(doctype);
      
      const insertStmt = db.prepare(`INSERT INTO link_cache (doctype, name, label, extra) VALUES (?, ?, ?, ?)`);
      db.exec('BEGIN');
      data.data.forEach(d => {
        const displayLabel = d.employee_name ? d.employee_name : d.name;
        let extraData = null;
        if (d.account_currency) extraData = JSON.stringify({ currency: d.account_currency });
        if (d.default_currency) extraData = JSON.stringify({ currency: d.default_currency });
        
        insertStmt.run(doctype, d.name, displayLabel, extraData);
      });
      db.exec('COMMIT');
      
      successCount++;
    } catch (error) {
      console.error(`Failed to auto-sync ${doctype}:`, error.message);
      failedDocs.push(doctype);
    }
  }

  if (failedDocs.length > 0) {
    return { success: true, message: `Synced ${successCount} lists. Failed to sync: ${failedDocs.join(', ')}` };
  }
  return { success: true, message: `Successfully synced ${successCount} master lists.` };
}); 


// Clear logs to avoid cloging the database
// Add this near your other settings handlers
ipcMain.handle('settings:get-log-retention', () => {
  const s = db.prepare(`SELECT value FROM settings WHERE key = 'log_retention_days'`).get();
  return s ? parseInt(s.value) : 7;
});

ipcMain.handle('settings:set-log-retention', (_event, days) => {
  db.prepare(`UPDATE settings SET value = ? WHERE key = 'log_retention_days'`).run(days.toString());
  return { success: true };
});

// Add this function to clear old logs
function clearOldLogs() {
  const retentionSetting = db.prepare(`SELECT value FROM settings WHERE key = 'log_retention_days'`).get();
  const days = retentionSetting ? parseInt(retentionSetting.value) : 7;

  // Safety check: Never allow less than 1 day
  const safeDays = days < 1 ? 1 : days; 
  const cutoff = Date.now() - (days * 24 * 60 * 60 * 1000);
  
  const res = db.prepare(`DELETE FROM error_logs WHERE created_at < ?`).run(cutoff);
  if (res.changes > 0) {
    console.log(`Cleared ${res.changes} old error logs.`);
  }
}


// App info
ipcMain.handle('settings:get-app-info', () => {
  const url = db.prepare(`SELECT value FROM settings WHERE key = 'url'`).get();
  return {
    appName: 'ERPNext SyncFlow',
    client: 'Future Medicals',
    version: '1.0.0',
    developer: "Buyinza Devp't",
    whatsapp: '+256 703455638',
    connectedUrl: url ? url.value : 'Not connected'
  };
});

// handler to set session defaults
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

// Export it so main.js can use it
module.exports = { syncAllPending, runCleanup, clearOldLogs };
