// \0rolldown/runtime.js
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJSMin = (cb, mod) => () => (mod || (cb((mod = { exports: {} }).exports, mod, mod.exports), cb = null), mod.exports);
var __copyProps = (to, from, except, desc) => {
	if (from && typeof from === "object" || typeof from === "function") for (var keys = __getOwnPropNames(from), i = 0, n = keys.length, key; i < n; i++) {
		key = keys[i];
		if (!__hasOwnProp.call(to, key) && key !== except) __defProp(to, key, {
			get: ((k) => from[k]).bind(null, key),
			enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
		});
	}
	return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
	value: mod,
	enumerable: true
}) : target, mod));
let electron = require("electron");
let node_path = require("node:path");
node_path = __toESM(node_path);
// src/main/database.js
var require_database = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var { DatabaseSync } = require("node:sqlite");
	var { app } = require("electron");
	var db = new DatabaseSync(require("path").join(app.getPath("userData"), "erp-sync.db"));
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

  INSERT OR IGNORE INTO settings (key, value) VALUES ('log_retention_days', '7');

`);
	try {
		db.exec(`ALTER TABLE records ADD COLUMN is_ready_to_sync INTEGER DEFAULT 0;`);
		console.log("Successfully added 'is_ready_to_sync' column to the database.");
	} catch (error) {
		if (!error.message.includes("duplicate column name")) console.error("Database alter error:", error.message);
	}
	try {
		db.exec(`ALTER TABLE link_cache ADD COLUMN label TEXT;`);
		console.log("Successfully added 'label' column to link_cache.");
	} catch (error) {
		if (!error.message.includes("duplicate column name")) console.error("Database alter error (link_cache):", error.message);
	}
	try {
		db.exec(`ALTER TABLE link_cache ADD COLUMN extra TEXT;`);
		console.log("Successfully added 'extra' column to link_cache.");
	} catch (error) {
		if (!error.message.includes("duplicate column name")) console.error("Database alter error (link_cache extra):", error.message);
	}
	module.exports = db;
}));
// src/main/ipc.js
var require_ipc = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var { ipcMain } = require("electron");
	var crypto = require("crypto");
	var db = require_database();
	ipcMain.handle("auth:login", async (_event, { url, apiKey, apiSecret }) => {
		try {
			let cleanUrl = url.trim();
			if (!cleanUrl.startsWith("http://") && !cleanUrl.startsWith("https://")) cleanUrl = `https://${cleanUrl}`;
			if (cleanUrl.endsWith("/")) cleanUrl = cleanUrl.slice(0, -1);
			if (!(await fetch(`${cleanUrl}/api/method/frappe.auth.get_logged_user`, {
				method: "GET",
				headers: { "Authorization": `token ${apiKey}:${apiSecret}` }
			})).ok) return {
				success: false,
				message: "Invalid API Key or Secret."
			};
			db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('url', ?)`).run(cleanUrl);
			db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('api_key', ?)`).run(apiKey);
			db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('api_secret', ?)`).run(apiSecret);
			return { success: true };
		} catch (error) {
			return {
				success: false,
				message: error.message
			};
		}
	});
	ipcMain.handle("auth:check", () => {
		return db.prepare(`SELECT count(*) as count FROM settings WHERE key IN ('url', 'api_key', 'api_secret')`).get().count === 3;
	});
	ipcMain.handle("auth:logout", () => {
		db.prepare(`DELETE FROM settings WHERE key IN ('url', 'api_key', 'api_secret')`).run();
		return { success: true };
	});
	ipcMain.handle("doctypes:list", async () => {
		const config = db.prepare(`SELECT * FROM settings`).all();
		const settings = {};
		config.forEach((item) => settings[item.key] = item.value);
		if (!settings.url) return [];
		try {
			const filterStr = JSON.stringify([[
				"name",
				"in",
				[
					"Sales Invoice",
					"Purchase Invoice",
					"Customer",
					"Supplier",
					"Item",
					"Quotation",
					"Sales Order",
					"Purchase Order",
					"Payment Entry",
					"Journal Entry",
					"ToDo",
					"Task",
					"Lead",
					"Opportunity"
				]
			]]);
			const fieldsStr = JSON.stringify(["name"]);
			const standardDocs = (await (await fetch(`${settings.url}/api/resource/DocType?fields=${fieldsStr}&filters=${filterStr}&limit_page_length=None`, { headers: { "Authorization": `token ${settings.api_key}:${settings.api_secret}` } })).json()).data.map((d) => d.name);
			const customDocs = (await (await fetch(`${settings.url}/api/resource/DocType?fields=["name"]&filters=[["istable","=",0],["custom","=",1]]&limit_page_length=None`, { headers: { "Authorization": `token ${settings.api_key}:${settings.api_secret}` } })).json()).data.map((d) => d.name);
			return [.../* @__PURE__ */ new Set([...standardDocs, ...customDocs])].sort();
		} catch (error) {
			return [];
		}
	});
	ipcMain.handle("doctypes:schema", async (_event, doctype) => {
		const config = db.prepare(`SELECT * FROM settings`).all();
		const settings = {};
		config.forEach((item) => settings[item.key] = item.value);
		try {
			const response = await fetch(`${settings.url}/api/resource/DocType/${doctype}`, { headers: { "Authorization": `token ${settings.api_key}:${settings.api_secret}` } });
			if (!response.ok) {
				const err = await response.text();
				throw new Error(`ERPNext API Error: ${response.status} - ${err}`);
			}
			const data = await response.json();
			const excluded = [
				"HTML",
				"Button",
				"Tab Break"
			];
			return data.data.fields.filter((f) => !excluded.includes(f.fieldtype) && !f.read_only);
		} catch (error) {
			console.error(`FAILED to fetch schema for ${doctype}:`, error.message);
			return [];
		}
	});
	ipcMain.handle("doctypes:child-schema", async (_event, childDoctype) => {
		const config = db.prepare(`SELECT * FROM settings`).all();
		const settings = {};
		config.forEach((item) => settings[item.key] = item.value);
		try {
			const data = await (await fetch(`${settings.url}/api/resource/DocType/${childDoctype}`, { headers: { "Authorization": `token ${settings.api_key}:${settings.api_secret}` } })).json();
			const excluded = [
				"Section Break",
				"Column Break",
				"Tab Break",
				"HTML",
				"Button"
			];
			const fields = data.data.fields.filter((f) => !excluded.includes(f.fieldtype) && !f.read_only);
			db.prepare(`INSERT OR REPLACE INTO schema_cache (doctype, schema_json) VALUES (?, ?)`).run(childDoctype, JSON.stringify(fields));
			return fields;
		} catch (error) {
			console.log(`Offline: Loading child schema for ${childDoctype} from cache.`);
			const cached = db.prepare(`SELECT schema_json FROM schema_cache WHERE doctype = ?`).get(childDoctype);
			if (cached) return JSON.parse(cached.schema_json);
			return [];
		}
	});
	ipcMain.handle("doctypes:link-options", async (_event, { linkDoctype, filters }) => {
		try {
			let cached = db.prepare(`SELECT name, label, extra FROM link_cache WHERE doctype = ?`).all(linkDoctype);
			if (linkDoctype === "Account" && filters && filters.company && filters.multi_currency === false) {
				const companyRecord = db.prepare(`SELECT extra FROM link_cache WHERE doctype = 'Company' AND name = ?`).get(filters.company);
				if (companyRecord && companyRecord.extra) {
					const companyCurrency = JSON.parse(companyRecord.extra).currency;
					cached = cached.filter((acc) => {
						if (!acc.extra) return true;
						return JSON.parse(acc.extra).currency === companyCurrency;
					});
				}
			}
			return cached.map((d) => ({
				value: d.name,
				label: d.label || d.name
			}));
		} catch (error) {
			console.error(`Error reading link cache for ${linkDoctype}:`, error);
			return [];
		}
	});
	ipcMain.handle("records:create", (_event, { doctype, data }) => {
		const localId = crypto.randomUUID();
		const now = Date.now();
		const insertRecord = db.prepare(`
    INSERT INTO records (local_id, doctype, data, is_ready_to_sync, created_at) 
    VALUES (?, ?, ?, 0, ?)
  `);
		db.exec("BEGIN");
		try {
			insertRecord.run(localId, doctype, JSON.stringify(data), now);
			db.exec("COMMIT");
		} catch (err) {
			db.exec("ROLLBACK");
			throw err;
		}
		return { localId };
	});
	ipcMain.handle("records:list", (_event, doctype) => {
		return db.prepare("SELECT * FROM records WHERE doctype = ? ORDER BY created_at DESC").all(doctype);
	});
	ipcMain.handle("records:update", (_event, { localId, doctype, data }) => {
		const payload = JSON.stringify(data);
		db.exec("BEGIN");
		try {
			db.prepare(`UPDATE records SET data = ? WHERE local_id = ?`).run(payload, localId);
			if (db.prepare(`SELECT * FROM sync_outbox WHERE local_id = ?`).get(localId)) db.prepare(`UPDATE sync_outbox SET payload = ? WHERE local_id = ?`).run(payload, localId);
			db.exec("COMMIT");
		} catch (err) {
			db.exec("ROLLBACK");
			throw err;
		}
		return { success: true };
	});
	ipcMain.handle("records:toggle-ready", (_event, { localId, isReady }) => {
		const record = db.prepare(`SELECT * FROM records WHERE local_id = ?`).get(localId);
		if (!record) return { success: false };
		db.exec("BEGIN");
		try {
			db.prepare(`UPDATE records SET is_ready_to_sync = ? WHERE local_id = ?`).run(isReady ? 1 : 0, localId);
			if (isReady) {
				if (!db.prepare(`SELECT * FROM sync_outbox WHERE local_id = ?`).get(localId)) db.prepare(`INSERT INTO sync_outbox (local_id, doctype, operation, payload, created_at) VALUES (?, ?, 'CREATE', ?, ?)`).run(localId, record.doctype, record.data, Date.now());
			} else db.prepare(`DELETE FROM sync_outbox WHERE local_id = ?`).run(localId);
			db.exec("COMMIT");
		} catch (err) {
			db.exec("ROLLBACK");
			throw err;
		}
		return { success: true };
	});
	ipcMain.handle("records:delete", (_event, localId) => {
		db.prepare(`DELETE FROM records WHERE local_id = ?`).run(localId);
		db.prepare(`DELETE FROM sync_outbox WHERE local_id = ?`).run(localId);
		return { success: true };
	});
	ipcMain.handle("records:sync", async (_event, payload) => {
		const targetDoctype = typeof payload === "string" ? payload : payload?.targetDoctype;
		const localIds = typeof payload === "object" ? payload?.localIds : null;
		const config = db.prepare(`SELECT * FROM settings`).all();
		const settings = {};
		config.forEach((item) => settings[item.key] = item.value);
		let query = `SELECT * FROM sync_outbox WHERE status = 'PENDING'`;
		let params = [];
		if (targetDoctype) {
			query += ` AND doctype = ?`;
			params.push(targetDoctype);
		}
		if (localIds && localIds.length > 0) {
			const placeholders = localIds.map(() => "?").join(",");
			query += ` AND local_id IN (${placeholders})`;
			params.push(...localIds);
		}
		query += ` ORDER BY created_at ASC`;
		const pending = db.prepare(query).all(...params);
		if (pending.length === 0) return {
			success: true,
			message: "No pending records found for this DocType."
		};
		let successCount = 0;
		for (const item of pending) try {
			const response = await fetch(`${settings.url}/api/resource/${item.doctype}`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					"Authorization": `token ${settings.api_key}:${settings.api_secret}`
				},
				body: item.payload
			});
			if (!response.ok) {
				const errorText = await response.text();
				throw new Error(errorText);
			}
			const resData = await response.json();
			db.exec("BEGIN");
			db.prepare(`UPDATE sync_outbox SET status = 'COMPLETED' WHERE id = ?`).run(item.id);
			db.prepare(`UPDATE records SET server_name = ? WHERE local_id = ?`).run(resData.data.name, item.local_id);
			db.exec("COMMIT");
			successCount++;
		} catch (error) {
			let errorMsg = error.message;
			try {
				const parsed = JSON.parse(error.message);
				if (parsed.exc_type === "AuthenticationError") errorMsg = "Authentication failed. Please check your API keys.";
				else if (parsed._server_messages) {
					const serverMsgs = JSON.parse(parsed._server_messages);
					errorMsg = JSON.parse(serverMsgs[0]).message;
				}
			} catch (e) {}
			db.prepare(`INSERT INTO error_logs (message, stack, created_at) VALUES (?, ?, ?)`).run(`Sync failed on ${item.doctype}`, errorMsg, Date.now());
			return {
				success: false,
				message: `Sync failed on ${item.doctype}: ${errorMsg}`
			};
		}
		return {
			success: true,
			message: `Successfully synced ${successCount} record(s) to ERPNext.`
		};
	});
	ipcMain.handle("settings:get", () => {
		const s = db.prepare(`SELECT value FROM settings WHERE key = 'auto_sync'`).get();
		return s ? s.value === "true" : false;
	});
	ipcMain.handle("settings:set-auto-sync", (_event, isEnabled) => {
		db.prepare(`UPDATE settings SET value = ? WHERE key = 'auto_sync'`).run(isEnabled ? "true" : "false");
		return { success: true };
	});
	ipcMain.handle("settings:run-cleanup-now", () => {
		try {
			if (db.prepare(`SELECT * FROM cleanup_rules`).all().length === 0) return {
				success: false,
				message: "No cleanup rules found. Please add a rule first."
			};
			runCleanup();
			return {
				success: true,
				message: "Cleanup completed successfully."
			};
		} catch (error) {
			return {
				success: false,
				message: error.message
			};
		}
	});
	async function syncAllPending() {
		const config = db.prepare(`SELECT * FROM settings`).all();
		const settings = {};
		config.forEach((item) => settings[item.key] = item.value);
		const pending = db.prepare(`SELECT * FROM sync_outbox WHERE status = 'PENDING' ORDER BY created_at ASC`).all();
		if (pending.length === 0) return;
		for (const item of pending) try {
			const response = await fetch(`${settings.url}/api/resource/${item.doctype}`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					"Authorization": `token ${settings.api_key}:${settings.api_secret}`
				},
				body: item.payload
			});
			if (response.ok) {
				const resData = await response.json();
				db.prepare(`UPDATE sync_outbox SET status = 'COMPLETED' WHERE id = ?`).run(item.id);
				db.prepare(`UPDATE records SET server_name = ? WHERE local_id = ?`).run(resData.data.name, item.local_id);
				console.log(`Auto-sync: Successfully synced ${item.doctype} -> ${resData.data.name}`);
				db.prepare(`INSERT INTO error_logs (message, stack, created_at) VALUES (?, 'Success', ?)`).run(`Successfully synced ${item.doctype}: ${resData.data.name}`, Date.now());
			} else {
				const errorText = await response.text();
				console.error(`Auto-sync FAILED for ${item.doctype}:`, errorText);
				let cleanError = errorText;
				try {
					const parsed = JSON.parse(errorText);
					if (parsed._server_messages) {
						const msgs = JSON.parse(parsed._server_messages);
						cleanError = JSON.parse(msgs[0]).message;
					} else if (parsed.exception) cleanError = parsed.exception;
				} catch (e) {}
				db.prepare(`INSERT INTO error_logs (message, stack, created_at) VALUES (?, ?, ?)`).run(`Auto-sync rejected by ERPNext for ${item.doctype}`, cleanError, Date.now());
			}
		} catch (e) {
			console.error("Auto-sync failed", e);
			db.prepare(`INSERT INTO error_logs (message, stack, created_at) VALUES (?, ?, ?)`).run(`Auto-sync failed on ${item.doctype}`, e.message, Date.now());
		}
	}
	ipcMain.handle("links:get-counts", () => {
		const counts = db.prepare(`SELECT doctype, COUNT(*) as count FROM link_cache GROUP BY doctype`).all();
		const result = {};
		counts.forEach((row) => {
			result[row.doctype] = row.count;
		});
		return result;
	});
	ipcMain.handle("links:sync-doctype", async (_event, linkDoctype) => {
		const config = db.prepare(`SELECT * FROM settings`).all();
		const settings = {};
		config.forEach((item) => settings[item.key] = item.value);
		try {
			let fieldsArr = ["name"];
			if (linkDoctype === "Employee") fieldsArr.push("employee_name");
			if (linkDoctype === "Account") fieldsArr.push("account_currency");
			if (linkDoctype === "Company") fieldsArr.push("default_currency");
			const fields = JSON.stringify(fieldsArr);
			const response = await fetch(`${settings.url}/api/resource/${linkDoctype}?fields=${encodeURIComponent(fields)}&limit_page_length=None`, { headers: { "Authorization": `token ${settings.api_key}:${settings.api_secret}` } });
			if (!response.ok) {
				const errBody = await response.text();
				throw new Error(`HTTP ${response.status}: ${errBody.slice(0, 400)}`);
			}
			const data = await response.json();
			db.prepare(`DELETE FROM link_cache WHERE doctype = ?`).run(linkDoctype);
			const insertStmt = db.prepare(`INSERT INTO link_cache (doctype, name, label, extra) VALUES (?, ?, ?, ?)`);
			db.exec("BEGIN");
			data.data.forEach((d) => {
				const displayLabel = d.employee_name ? d.employee_name : d.name;
				let extraData = null;
				if (d.account_currency) extraData = JSON.stringify({ currency: d.account_currency });
				if (d.default_currency) extraData = JSON.stringify({ currency: d.default_currency });
				insertStmt.run(linkDoctype, d.name, displayLabel, extraData);
			});
			db.exec("COMMIT");
			return {
				success: true,
				count: data.data.length
			};
		} catch (error) {
			return {
				success: false,
				message: error.message
			};
		}
	});
	ipcMain.handle("settings:reset-data", () => {
		try {
			db.exec("BEGIN");
			db.prepare(`DELETE FROM records`).run();
			db.prepare(`DELETE FROM sync_outbox`).run();
			db.prepare(`DELETE FROM error_logs`).run();
			db.prepare(`DELETE FROM link_cache`).run();
			db.prepare(`DELETE FROM schema_cache`).run();
			db.prepare(`DELETE FROM cleanup_rules`).run();
			db.exec("COMMIT");
			return { success: true };
		} catch (error) {
			db.exec("ROLLBACK");
			return {
				success: false,
				message: error.message
			};
		}
	});
	ipcMain.handle("settings:get-cleanup-rules", () => {
		return db.prepare(`SELECT * FROM cleanup_rules`).all();
	});
	ipcMain.handle("settings:save-cleanup-rule", (_event, { doctype, days }) => {
		if (days === null || days === 0) db.prepare(`DELETE FROM cleanup_rules WHERE doctype = ?`).run(doctype);
		else db.prepare(`INSERT OR REPLACE INTO cleanup_rules (doctype, days) VALUES (?, ?)`).run(doctype, days);
		return { success: true };
	});
	function runCleanup() {
		const rules = db.prepare(`SELECT * FROM cleanup_rules`).all();
		if (rules.length === 0) return;
		db.exec("BEGIN");
		try {
			for (const rule of rules) {
				const cutoffDate = Date.now() - rule.days * 24 * 60 * 60 * 1e3;
				const res = db.prepare(`
        DELETE FROM records 
        WHERE doctype = ? AND server_name IS NOT NULL AND created_at < ?
      `).run(rule.doctype, cutoffDate);
				db.prepare(`
        DELETE FROM sync_outbox 
        WHERE doctype = ? AND status = 'COMPLETED' AND local_id NOT IN (SELECT local_id FROM records)
      `).run(rule.doctype);
				if (res.changes > 0) {
					const msg = `Cleanup: Removed ${res.changes} old ${rule.doctype} records.`;
					console.log(msg);
					db.prepare(`INSERT INTO error_logs (message, stack, created_at) VALUES (?, 'Success', ?)`).run(msg, Date.now());
				}
			}
			db.exec("COMMIT");
		} catch (err) {
			db.exec("ROLLBACK");
			console.error("Cleanup failed:", err);
		}
	}
	ipcMain.handle("logs:add", (_event, { message, stack }) => {
		const now = Date.now();
		db.prepare(`INSERT INTO error_logs (message, stack, created_at) VALUES (?, ?, ?)`).run(message, stack || "", now);
		return { success: true };
	});
	ipcMain.handle("logs:list", () => {
		return db.prepare(`SELECT * FROM error_logs ORDER BY created_at DESC LIMIT 100`).all();
	});
	ipcMain.handle("logs:clear", () => {
		db.prepare(`DELETE FROM error_logs`).run();
		return { success: true };
	});
	ipcMain.handle("user:get-info", async () => {
		const config = db.prepare(`SELECT * FROM settings`).all();
		const settings = {};
		config.forEach((item) => settings[item.key] = item.value);
		if (!settings.url) return null;
		try {
			const userEmail = (await (await fetch(`${settings.url}/api/method/frappe.auth.get_logged_user`, { headers: { "Authorization": `token ${settings.api_key}:${settings.api_secret}` } })).json()).message;
			const userData = await (await fetch(`${settings.url}/api/resource/User/${encodeURIComponent(userEmail)}`, { headers: { "Authorization": `token ${settings.api_key}:${settings.api_secret}` } })).json();
			let empData = null;
			try {
				const empJson = await (await fetch(`${settings.url}/api/resource/Employee?filters=[["user_id","=","${userEmail}"]]&fields=["name","designation","department","date_of_joining","company"]`, { headers: { "Authorization": `token ${settings.api_key}:${settings.api_secret}` } })).json();
				if (empJson.data && empJson.data.length > 0) empData = empJson.data[0];
			} catch (e) {
				console.log("Error fetching employee:", e);
			}
			const getCachedName = (doctype, name) => {
				if (!name) return "N/A";
				return name;
			};
			let displayRole = "No Role Profile";
			if (userData.data.roles && userData.data.roles.length > 0) {
				displayRole = userData.data.roles.slice(0, 3).map((r) => r.role).join(", ");
				if (userData.data.roles.length > 3) displayRole += "...";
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
					api_key: settings.api_key ? `${settings.api_key.slice(0, 4)}••••••••` : "N/A",
					api_secret: settings.api_secret ? `••••••••${settings.api_secret.slice(-4)}` : "N/A"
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
				login: {
					url: "N/A",
					api_key: "N/A",
					api_secret: "N/A"
				}
			};
		}
	});
	ipcMain.handle("links:sync-all", async () => {
		const config = db.prepare(`SELECT * FROM settings`).all();
		const settings = {};
		config.forEach((item) => settings[item.key] = item.value);
		if (!settings.url) return {
			success: false,
			message: "Not logged in"
		};
		const doctypesToSync = [
			"Company",
			"Customer",
			"Customer Group",
			"Employee",
			"Supplier",
			"Supplier Group",
			"Item",
			"Item Group",
			"UOM",
			"Territory",
			"Country",
			"Designation",
			"Department",
			"Account",
			"Sales Person",
			"Currency"
		];
		let successCount = 0;
		let failedDocs = [];
		for (const doctype of doctypesToSync) try {
			let fieldsArr = ["name"];
			if (doctype === "Employee") fieldsArr.push("employee_name");
			if (doctype === "Account") fieldsArr.push("account_currency");
			if (doctype === "Company") fieldsArr.push("default_currency");
			const fields = JSON.stringify(fieldsArr);
			const response = await fetch(`${settings.url}/api/resource/${doctype}?fields=${encodeURIComponent(fields)}&limit_page_length=None`, { headers: { "Authorization": `token ${settings.api_key}:${settings.api_secret}` } });
			if (!response.ok) {
				const errBody = await response.text();
				throw new Error(`HTTP ${response.status}: ${errBody.slice(0, 400)}`);
			}
			const data = await response.json();
			db.prepare(`DELETE FROM link_cache WHERE doctype = ?`).run(doctype);
			const insertStmt = db.prepare(`INSERT INTO link_cache (doctype, name, label, extra) VALUES (?, ?, ?, ?)`);
			db.exec("BEGIN");
			data.data.forEach((d) => {
				const displayLabel = d.employee_name ? d.employee_name : d.name;
				let extraData = null;
				if (d.account_currency) extraData = JSON.stringify({ currency: d.account_currency });
				if (d.default_currency) extraData = JSON.stringify({ currency: d.default_currency });
				insertStmt.run(doctype, d.name, displayLabel, extraData);
			});
			db.exec("COMMIT");
			successCount++;
		} catch (error) {
			console.error(`Failed to auto-sync ${doctype}:`, error.message);
			failedDocs.push(doctype);
		}
		if (failedDocs.length > 0) return {
			success: true,
			message: `Synced ${successCount} lists. Failed to sync: ${failedDocs.join(", ")}`
		};
		return {
			success: true,
			message: `Successfully synced ${successCount} master lists.`
		};
	});
	ipcMain.handle("settings:get-log-retention", () => {
		const s = db.prepare(`SELECT value FROM settings WHERE key = 'log_retention_days'`).get();
		return s ? parseInt(s.value) : 7;
	});
	ipcMain.handle("settings:set-log-retention", (_event, days) => {
		db.prepare(`UPDATE settings SET value = ? WHERE key = 'log_retention_days'`).run(days.toString());
		return { success: true };
	});
	function clearOldLogs() {
		const retentionSetting = db.prepare(`SELECT value FROM settings WHERE key = 'log_retention_days'`).get();
		const days = retentionSetting ? parseInt(retentionSetting.value) : 7;
		const cutoff = Date.now() - days * 24 * 60 * 60 * 1e3;
		const res = db.prepare(`DELETE FROM error_logs WHERE created_at < ?`).run(cutoff);
		if (res.changes > 0) console.log(`Cleared ${res.changes} old error logs.`);
	}
	ipcMain.handle("settings:get-app-info", () => {
		const url = db.prepare(`SELECT value FROM settings WHERE key = 'url'`).get();
		return {
			appName: "ERPNext SyncFlow",
			client: "Future Medicals",
			version: "1.0.0",
			developer: "Buyinza Devp't",
			whatsapp: "+256 703455638",
			connectedUrl: url ? url.value : "Not connected"
		};
	});
	ipcMain.handle("settings:save-default", (_event, { key, value }) => {
		db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)`).run(`default_${key}`, value);
		return { success: true };
	});
	ipcMain.handle("settings:get-defaults", () => {
		const rows = db.prepare(`SELECT key, value FROM settings WHERE key LIKE 'default_%'`).all();
		const defaults = {};
		rows.forEach((r) => {
			defaults[r.key.replace("default_", "")] = r.value;
		});
		return defaults;
	});
	module.exports = {
		syncAllPending,
		runCleanup,
		clearOldLogs
	};
}));
// node_modules/electron-squirrel-startup/node_modules/ms/index.js
var require_ms = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	/**
	* Helpers.
	*/
	var s = 1e3;
	var m = s * 60;
	var h = m * 60;
	var d = h * 24;
	var y = d * 365.25;
	/**
	* Parse or format the given `val`.
	*
	* Options:
	*
	*  - `long` verbose formatting [false]
	*
	* @param {String|Number} val
	* @param {Object} [options]
	* @throws {Error} throw an error if val is not a non-empty string or a number
	* @return {String|Number}
	* @api public
	*/
	module.exports = function(val, options) {
		options = options || {};
		var type = typeof val;
		if (type === "string" && val.length > 0) return parse(val);
		else if (type === "number" && isNaN(val) === false) return options.long ? fmtLong(val) : fmtShort(val);
		throw new Error("val is not a non-empty string or a valid number. val=" + JSON.stringify(val));
	};
	/**
	* Parse the given `str` and return milliseconds.
	*
	* @param {String} str
	* @return {Number}
	* @api private
	*/
	function parse(str) {
		str = String(str);
		if (str.length > 100) return;
		var match = /^((?:\d+)?\.?\d+) *(milliseconds?|msecs?|ms|seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d|years?|yrs?|y)?$/i.exec(str);
		if (!match) return;
		var n = parseFloat(match[1]);
		switch ((match[2] || "ms").toLowerCase()) {
			case "years":
			case "year":
			case "yrs":
			case "yr":
			case "y": return n * y;
			case "days":
			case "day":
			case "d": return n * d;
			case "hours":
			case "hour":
			case "hrs":
			case "hr":
			case "h": return n * h;
			case "minutes":
			case "minute":
			case "mins":
			case "min":
			case "m": return n * m;
			case "seconds":
			case "second":
			case "secs":
			case "sec":
			case "s": return n * s;
			case "milliseconds":
			case "millisecond":
			case "msecs":
			case "msec":
			case "ms": return n;
			default: return;
		}
	}
	/**
	* Short format for `ms`.
	*
	* @param {Number} ms
	* @return {String}
	* @api private
	*/
	function fmtShort(ms) {
		if (ms >= d) return Math.round(ms / d) + "d";
		if (ms >= h) return Math.round(ms / h) + "h";
		if (ms >= m) return Math.round(ms / m) + "m";
		if (ms >= s) return Math.round(ms / s) + "s";
		return ms + "ms";
	}
	/**
	* Long format for `ms`.
	*
	* @param {Number} ms
	* @return {String}
	* @api private
	*/
	function fmtLong(ms) {
		return plural(ms, d, "day") || plural(ms, h, "hour") || plural(ms, m, "minute") || plural(ms, s, "second") || ms + " ms";
	}
	/**
	* Pluralization helper.
	*/
	function plural(ms, n, name) {
		if (ms < n) return;
		if (ms < n * 1.5) return Math.floor(ms / n) + " " + name;
		return Math.ceil(ms / n) + " " + name + "s";
	}
}));
// node_modules/electron-squirrel-startup/node_modules/debug/src/debug.js
var require_debug = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	/**
	* This is the common logic for both the Node.js and web browser
	* implementations of `debug()`.
	*
	* Expose `debug()` as the module.
	*/
	exports = module.exports = createDebug.debug = createDebug["default"] = createDebug;
	exports.coerce = coerce;
	exports.disable = disable;
	exports.enable = enable;
	exports.enabled = enabled;
	exports.humanize = require_ms();
	/**
	* The currently active debug mode names, and names to skip.
	*/
	exports.names = [];
	exports.skips = [];
	/**
	* Map of special "%n" handling functions, for the debug "format" argument.
	*
	* Valid key names are a single, lower or upper-case letter, i.e. "n" and "N".
	*/
	exports.formatters = {};
	/**
	* Previous log timestamp.
	*/
	var prevTime;
	/**
	* Select a color.
	* @param {String} namespace
	* @return {Number}
	* @api private
	*/
	function selectColor(namespace) {
		var hash = 0, i;
		for (i in namespace) {
			hash = (hash << 5) - hash + namespace.charCodeAt(i);
			hash |= 0;
		}
		return exports.colors[Math.abs(hash) % exports.colors.length];
	}
	/**
	* Create a debugger with the given `namespace`.
	*
	* @param {String} namespace
	* @return {Function}
	* @api public
	*/
	function createDebug(namespace) {
		function debug() {
			if (!debug.enabled) return;
			var self = debug;
			var curr = +/* @__PURE__ */ new Date();
			self.diff = curr - (prevTime || curr);
			self.prev = prevTime;
			self.curr = curr;
			prevTime = curr;
			var args = new Array(arguments.length);
			for (var i = 0; i < args.length; i++) args[i] = arguments[i];
			args[0] = exports.coerce(args[0]);
			if ("string" !== typeof args[0]) args.unshift("%O");
			var index = 0;
			args[0] = args[0].replace(/%([a-zA-Z%])/g, function(match, format) {
				if (match === "%%") return match;
				index++;
				var formatter = exports.formatters[format];
				if ("function" === typeof formatter) {
					var val = args[index];
					match = formatter.call(self, val);
					args.splice(index, 1);
					index--;
				}
				return match;
			});
			exports.formatArgs.call(self, args);
			(debug.log || exports.log || console.log.bind(console)).apply(self, args);
		}
		debug.namespace = namespace;
		debug.enabled = exports.enabled(namespace);
		debug.useColors = exports.useColors();
		debug.color = selectColor(namespace);
		if ("function" === typeof exports.init) exports.init(debug);
		return debug;
	}
	/**
	* Enables a debug mode by namespaces. This can include modes
	* separated by a colon and wildcards.
	*
	* @param {String} namespaces
	* @api public
	*/
	function enable(namespaces) {
		exports.save(namespaces);
		exports.names = [];
		exports.skips = [];
		var split = (typeof namespaces === "string" ? namespaces : "").split(/[\s,]+/);
		var len = split.length;
		for (var i = 0; i < len; i++) {
			if (!split[i]) continue;
			namespaces = split[i].replace(/\*/g, ".*?");
			if (namespaces[0] === "-") exports.skips.push(new RegExp("^" + namespaces.substr(1) + "$"));
			else exports.names.push(new RegExp("^" + namespaces + "$"));
		}
	}
	/**
	* Disable debug output.
	*
	* @api public
	*/
	function disable() {
		exports.enable("");
	}
	/**
	* Returns true if the given mode name is enabled, false otherwise.
	*
	* @param {String} name
	* @return {Boolean}
	* @api public
	*/
	function enabled(name) {
		var i = 0, len = exports.skips.length;
		for (; i < len; i++) if (exports.skips[i].test(name)) return false;
		for (i = 0, len = exports.names.length; i < len; i++) if (exports.names[i].test(name)) return true;
		return false;
	}
	/**
	* Coerce `val`.
	*
	* @param {Mixed} val
	* @return {Mixed}
	* @api private
	*/
	function coerce(val) {
		if (val instanceof Error) return val.stack || val.message;
		return val;
	}
}));
// node_modules/electron-squirrel-startup/node_modules/debug/src/browser.js
var require_browser = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	/**
	* This is the web browser implementation of `debug()`.
	*
	* Expose `debug()` as the module.
	*/
	exports = module.exports = require_debug();
	exports.log = log;
	exports.formatArgs = formatArgs;
	exports.save = save;
	exports.load = load;
	exports.useColors = useColors;
	exports.storage = "undefined" != typeof chrome && "undefined" != typeof chrome.storage ? chrome.storage.local : localstorage();
	/**
	* Colors.
	*/
	exports.colors = [
		"lightseagreen",
		"forestgreen",
		"goldenrod",
		"dodgerblue",
		"darkorchid",
		"crimson"
	];
	/**
	* Currently only WebKit-based Web Inspectors, Firefox >= v31,
	* and the Firebug extension (any Firefox version) are known
	* to support "%c" CSS customizations.
	*
	* TODO: add a `localStorage` variable to explicitly enable/disable colors
	*/
	function useColors() {
		if (typeof window !== "undefined" && window.process && window.process.type === "renderer") return true;
		return typeof document !== "undefined" && document.documentElement && document.documentElement.style && document.documentElement.style.WebkitAppearance || typeof window !== "undefined" && window.console && (window.console.firebug || window.console.exception && window.console.table) || typeof navigator !== "undefined" && navigator.userAgent && navigator.userAgent.toLowerCase().match(/firefox\/(\d+)/) && parseInt(RegExp.$1, 10) >= 31 || typeof navigator !== "undefined" && navigator.userAgent && navigator.userAgent.toLowerCase().match(/applewebkit\/(\d+)/);
	}
	/**
	* Map %j to `JSON.stringify()`, since no Web Inspectors do that by default.
	*/
	exports.formatters.j = function(v) {
		try {
			return JSON.stringify(v);
		} catch (err) {
			return "[UnexpectedJSONParseError]: " + err.message;
		}
	};
	/**
	* Colorize log arguments if enabled.
	*
	* @api public
	*/
	function formatArgs(args) {
		var useColors = this.useColors;
		args[0] = (useColors ? "%c" : "") + this.namespace + (useColors ? " %c" : " ") + args[0] + (useColors ? "%c " : " ") + "+" + exports.humanize(this.diff);
		if (!useColors) return;
		var c = "color: " + this.color;
		args.splice(1, 0, c, "color: inherit");
		var index = 0;
		var lastC = 0;
		args[0].replace(/%[a-zA-Z%]/g, function(match) {
			if ("%%" === match) return;
			index++;
			if ("%c" === match) lastC = index;
		});
		args.splice(lastC, 0, c);
	}
	/**
	* Invokes `console.log()` when available.
	* No-op when `console.log` is not a "function".
	*
	* @api public
	*/
	function log() {
		return "object" === typeof console && console.log && Function.prototype.apply.call(console.log, console, arguments);
	}
	/**
	* Save `namespaces`.
	*
	* @param {String} namespaces
	* @api private
	*/
	function save(namespaces) {
		try {
			if (null == namespaces) exports.storage.removeItem("debug");
			else exports.storage.debug = namespaces;
		} catch (e) {}
	}
	/**
	* Load `namespaces`.
	*
	* @return {String} returns the previously persisted debug modes
	* @api private
	*/
	function load() {
		var r;
		try {
			r = exports.storage.debug;
		} catch (e) {}
		if (!r && typeof process !== "undefined" && "env" in process) r = process.env.DEBUG;
		return r;
	}
	/**
	* Enable namespaces listed in `localStorage.debug` initially.
	*/
	exports.enable(load());
	/**
	* Localstorage attempts to return the localstorage.
	*
	* This is necessary because safari throws
	* when a user disables cookies/localstorage
	* and you attempt to access it.
	*
	* @return {LocalStorage}
	* @api private
	*/
	function localstorage() {
		try {
			return window.localStorage;
		} catch (e) {}
	}
}));
// node_modules/electron-squirrel-startup/node_modules/debug/src/node.js
var require_node = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	/**
	* Module dependencies.
	*/
	var tty = require("tty");
	var util = require("util");
	/**
	* This is the Node.js implementation of `debug()`.
	*
	* Expose `debug()` as the module.
	*/
	exports = module.exports = require_debug();
	exports.init = init;
	exports.log = log;
	exports.formatArgs = formatArgs;
	exports.save = save;
	exports.load = load;
	exports.useColors = useColors;
	/**
	* Colors.
	*/
	exports.colors = [
		6,
		2,
		3,
		4,
		5,
		1
	];
	/**
	* Build up the default `inspectOpts` object from the environment variables.
	*
	*   $ DEBUG_COLORS=no DEBUG_DEPTH=10 DEBUG_SHOW_HIDDEN=enabled node script.js
	*/
	exports.inspectOpts = Object.keys(process.env).filter(function(key) {
		return /^debug_/i.test(key);
	}).reduce(function(obj, key) {
		var prop = key.substring(6).toLowerCase().replace(/_([a-z])/g, function(_, k) {
			return k.toUpperCase();
		});
		var val = process.env[key];
		if (/^(yes|on|true|enabled)$/i.test(val)) val = true;
		else if (/^(no|off|false|disabled)$/i.test(val)) val = false;
		else if (val === "null") val = null;
		else val = Number(val);
		obj[prop] = val;
		return obj;
	}, {});
	/**
	* The file descriptor to write the `debug()` calls to.
	* Set the `DEBUG_FD` env variable to override with another value. i.e.:
	*
	*   $ DEBUG_FD=3 node script.js 3>debug.log
	*/
	var fd = parseInt(process.env.DEBUG_FD, 10) || 2;
	if (1 !== fd && 2 !== fd) util.deprecate(function() {}, "except for stderr(2) and stdout(1), any other usage of DEBUG_FD is deprecated. Override debug.log if you want to use a different log function (https://git.io/debug_fd)")();
	var stream = 1 === fd ? process.stdout : 2 === fd ? process.stderr : createWritableStdioStream(fd);
	/**
	* Is stdout a TTY? Colored output is enabled when `true`.
	*/
	function useColors() {
		return "colors" in exports.inspectOpts ? Boolean(exports.inspectOpts.colors) : tty.isatty(fd);
	}
	/**
	* Map %o to `util.inspect()`, all on a single line.
	*/
	exports.formatters.o = function(v) {
		this.inspectOpts.colors = this.useColors;
		return util.inspect(v, this.inspectOpts).split("\n").map(function(str) {
			return str.trim();
		}).join(" ");
	};
	/**
	* Map %o to `util.inspect()`, allowing multiple lines if needed.
	*/
	exports.formatters.O = function(v) {
		this.inspectOpts.colors = this.useColors;
		return util.inspect(v, this.inspectOpts);
	};
	/**
	* Adds ANSI color escape codes if enabled.
	*
	* @api public
	*/
	function formatArgs(args) {
		var name = this.namespace;
		if (this.useColors) {
			var c = this.color;
			var prefix = "  \x1B[3" + c + ";1m" + name + " \x1B[0m";
			args[0] = prefix + args[0].split("\n").join("\n" + prefix);
			args.push("\x1B[3" + c + "m+" + exports.humanize(this.diff) + "\x1B[0m");
		} else args[0] = (/* @__PURE__ */ new Date()).toUTCString() + " " + name + " " + args[0];
	}
	/**
	* Invokes `util.format()` with the specified arguments and writes to `stream`.
	*/
	function log() {
		return stream.write(util.format.apply(util, arguments) + "\n");
	}
	/**
	* Save `namespaces`.
	*
	* @param {String} namespaces
	* @api private
	*/
	function save(namespaces) {
		if (null == namespaces) delete process.env.DEBUG;
		else process.env.DEBUG = namespaces;
	}
	/**
	* Load `namespaces`.
	*
	* @return {String} returns the previously persisted debug modes
	* @api private
	*/
	function load() {
		return process.env.DEBUG;
	}
	/**
	* Copied from `node/src/node.js`.
	*
	* XXX: It's lame that node doesn't expose this API out-of-the-box. It also
	* relies on the undocumented `tty_wrap.guessHandleType()` which is also lame.
	*/
	function createWritableStdioStream(fd) {
		var stream;
		switch (process.binding("tty_wrap").guessHandleType(fd)) {
			case "TTY":
				stream = new tty.WriteStream(fd);
				stream._type = "tty";
				if (stream._handle && stream._handle.unref) stream._handle.unref();
				break;
			case "FILE":
				stream = new (require("fs")).SyncWriteStream(fd, { autoClose: false });
				stream._type = "fs";
				break;
			case "PIPE":
			case "TCP":
				stream = new (require("net")).Socket({
					fd,
					readable: false,
					writable: true
				});
				stream.readable = false;
				stream.read = null;
				stream._type = "pipe";
				if (stream._handle && stream._handle.unref) stream._handle.unref();
				break;
			default: throw new Error("Implement me. Unknown stream file type!");
		}
		stream.fd = fd;
		stream._isStdio = true;
		return stream;
	}
	/**
	* Init logic for `debug` instances.
	*
	* Create a new `inspectOpts` object in case `useColors` is set
	* differently for a particular `debug` instance.
	*/
	function init(debug) {
		debug.inspectOpts = {};
		var keys = Object.keys(exports.inspectOpts);
		for (var i = 0; i < keys.length; i++) debug.inspectOpts[keys[i]] = exports.inspectOpts[keys[i]];
	}
	/**
	* Enable namespaces listed in `process.env.DEBUG` initially.
	*/
	exports.enable(load());
}));
// node_modules/electron-squirrel-startup/node_modules/debug/src/index.js
var require_src = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	/**
	* Detect Electron renderer process, which is node, but we should
	* treat as a browser.
	*/
	if (typeof process !== "undefined" && process.type === "renderer") module.exports = require_browser();
	else module.exports = require_node();
}));
// node_modules/electron-squirrel-startup/index.js
var require_electron_squirrel_startup = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var path = require("path");
	var spawn = require("child_process").spawn;
	var debug = require_src()("electron-squirrel-startup");
	var app = require("electron").app;
	var run = function(args, done) {
		var updateExe = path.resolve(path.dirname(process.execPath), "..", "Update.exe");
		debug("Spawning `%s` with args `%s`", updateExe, args);
		spawn(updateExe, args, { detached: true }).on("close", done);
	};
	var check = function() {
		if (process.platform === "win32") {
			var cmd = process.argv[1];
			debug("processing squirrel command `%s`", cmd);
			var target = path.basename(process.execPath);
			if (cmd === "--squirrel-install" || cmd === "--squirrel-updated") {
				run(["--createShortcut=" + target], app.quit);
				return true;
			}
			if (cmd === "--squirrel-uninstall") {
				run(["--removeShortcut=" + target], app.quit);
				return true;
			}
			if (cmd === "--squirrel-obsolete") {
				app.quit();
				return true;
			}
		}
		return false;
	};
	module.exports = check();
}));
require_ipc();
var import_electron_squirrel_startup = /* @__PURE__ */ __toESM(require_electron_squirrel_startup());
var db = require_database();
var { syncAllPending, runCleanup, clearOldLogs } = require_ipc();
if (import_electron_squirrel_startup.default) electron.app.quit();
var createWindow = () => {
	new electron.BrowserWindow({
		width: 1e3,
		height: 700,
		webPreferences: {
			preload: node_path.default.join(__dirname, "preload.cjs"),
			nodeIntegration: true,
			contextIsolation: false,
			sandbox: false
		}
	}).loadURL("http://localhost:5173");
};
electron.app.whenReady().then(() => {
	createWindow();
	setTimeout(() => {
		runCleanup();
		clearOldLogs();
	}, 5e3);
	setInterval(runCleanup, 864e5);
	setInterval(async () => {
		const outboxCount = db.prepare(`SELECT count(*) as count FROM sync_outbox WHERE status = 'PENDING'`).get();
		if (outboxCount.count > 0) {
			console.log(`[Auto-Sync] Found ${outboxCount.count} pending records. Syncing...`);
			await syncAllPending();
		}
	}, 3e4);
	electron.app.on("activate", () => {
		if (electron.BrowserWindow.getAllWindows().length === 0) createWindow();
	});
});
electron.app.on("window-all-closed", () => {
	if (process.platform !== "darwin") electron.app.quit();
});
