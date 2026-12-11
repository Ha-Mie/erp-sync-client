import './main/ipc.js';
import { app, BrowserWindow } from 'electron';
import path from 'node:path';
import started from 'electron-squirrel-startup';
const db = require('./main/database');

// Import all three functions
// const { syncAllPending, runCleanup, clearOldLogs } = require('./main/ipc');
// Import all functions
const { syncAllPending, runCleanup, clearOldLogs, performMasterSync } = require('./main/ipc');

if (started) {
  app.quit();
}

const createWindow = () => {
  const mainWindow = new BrowserWindow({
    width: 1000,
    height: 700,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: true,
      contextIsolation: false,
      sandbox: false,
    },
  });

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
    );
  }
};

app.whenReady().then(() => {
  createWindow();

  // --- STARTUP TASKS ---
  setTimeout(() => {
    runCleanup();
    clearOldLogs(); // <-- This clears old error logs on startup
  }, 5000);

  // --- BACKGROUND JOBS ---
  // Run cleanup every 24 hours
  setInterval(runCleanup, 24 * 60 * 60 * 1000);


  // Auto-sync every 30 seconds
  setInterval(async () => {
    const outboxCount = db.prepare(`SELECT count(*) as count FROM sync_outbox WHERE status = 'PENDING'`).get();
    if (outboxCount.count > 0) {
      console.log(`[Auto-Sync] Found ${outboxCount.count} pending records. Syncing...`);
      await syncAllPending();
    }
  }, 30000); 

  // Auto-sync master data every 2 hours
  setInterval(async () => {
    try {
      await performMasterSync();
      console.log("Background master data auto-synced.");
    } catch (err) {
      console.error("Background master sync failed:", err.message);
    }
  }, 2 * 60 * 60 * 1000); // 2 hours

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});