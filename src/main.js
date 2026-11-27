import './main/ipc.js';
import { app, BrowserWindow } from 'electron';
import path from 'node:path';
import started from 'electron-squirrel-startup';
const db = require('./main/database');
// const { syncAllPending } = require('./main/ipc');
const { syncAllPending, runCleanup } = require('./main/ipc');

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

setInterval(async () => {
  const autoSyncSetting = db.prepare(`SELECT value FROM settings WHERE key = 'auto_sync'`).get();
  if (autoSyncSetting && autoSyncSetting.value === 'true') {
    console.log("Auto-syncing...");
    await syncAllPending();
  }
}, 60000); // 60 seconds

app.whenReady().then(() => {
  createWindow();

  // --- CLEANUP JOBS ---
  // Run cleanup 5 seconds after startup
  setTimeout(runCleanup, 5000);
  // Run cleanup every 24 hours
  setInterval(runCleanup, 24 * 60 * 60 * 1000);

  // --- AUTO SYNC JOB ---
  setInterval(async () => {
    const autoSyncSetting = db.prepare(`SELECT value FROM settings WHERE key = 'auto_sync'`).get();
    if (autoSyncSetting && autoSyncSetting.value === 'true') {
      console.log("Auto-syncing...");
      await syncAllPending();
    }
  }, 60000);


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