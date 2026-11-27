// src/preload.js
var { ipcRenderer } = require("electron");
window.api = {
	checkLogin: () => ipcRenderer.invoke("auth:check"),
	login: (data) => ipcRenderer.invoke("auth:login", data),
	logout: () => ipcRenderer.invoke("auth:logout"),
	getDocTypes: () => ipcRenderer.invoke("doctypes:list"),
	getSchema: (doctype) => ipcRenderer.invoke("doctypes:schema", doctype),
	createRecord: (doctype, data) => ipcRenderer.invoke("records:create", {
		doctype,
		data
	}),
	listRecords: (doctype) => ipcRenderer.invoke("records:list", doctype),
	syncRecords: (doctype) => ipcRenderer.invoke("records:sync", doctype),
	getLinkOptions: (linkDoctype) => ipcRenderer.invoke("doctypes:link-options", { linkDoctype }),
	deleteRecord: (localId) => ipcRenderer.invoke("records:delete", localId),
	updateRecord: (localId, doctype, data) => ipcRenderer.invoke("records:update", {
		localId,
		doctype,
		data
	}),
	getChildSchema: (doctype) => ipcRenderer.invoke("doctypes:child-schema", doctype),
	getAutoSync: () => ipcRenderer.invoke("settings:get"),
	setAutoSync: (val) => ipcRenderer.invoke("settings:set-auto-sync", val),
	getLinkCounts: () => ipcRenderer.invoke("links:get-counts"),
	syncLinkDoctype: (doctype) => ipcRenderer.invoke("links:sync-doctype", doctype),
	getCleanupRules: () => ipcRenderer.invoke("settings:get-cleanup-rules"),
	saveCleanupRule: (data) => ipcRenderer.invoke("settings:save-cleanup-rule", data),
	runCleanupNow: () => ipcRenderer.invoke("settings:run-cleanup-now"),
	addErrorLog: (data) => ipcRenderer.invoke("logs:add", data),
	getErrorLogs: () => ipcRenderer.invoke("logs:list"),
	clearErrorLogs: () => ipcRenderer.invoke("logs:clear"),
	getUserInfo: () => ipcRenderer.invoke("user:get-info")
};
