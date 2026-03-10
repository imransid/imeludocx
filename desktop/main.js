const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');

const BACKEND_URL = process.env.IMELUDOCX_BACKEND_URL || 'http://localhost:3847';

let mainWindow;

ipcMain.on('get-backend-url', (event) => {
  event.returnValue = BACKEND_URL;
});

// Run all API requests from main process so they work regardless of renderer origin (file://)
ipcMain.handle('api-request', async (_event, { method, path: urlPath, body }) => {
  const url = BACKEND_URL + urlPath;
  try {
    const res = await fetch(url, {
      method: method || 'GET',
      headers: body != null ? { 'Content-Type': 'application/json' } : undefined,
      body: body != null ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
    });
    let data;
    const text = await res.text();
    try {
      data = text ? JSON.parse(text) : {};
    } catch (_) {
      data = { raw: text };
    }
    return { ok: res.ok, status: res.status, statusText: res.statusText, data };
  } catch (err) {
    const msg = err && (err.message || String(err));
    const friendly = /fetch failed|ECONNREFUSED|Failed to fetch|NetworkError|ENOTFOUND/i.test(msg)
      ? `Backend unreachable at ${BACKEND_URL}. Is the imeludocx backend running? (e.g. yarn start in imeludocx/backend)`
      : msg || 'Network error';
    return { ok: false, status: 0, statusText: friendly, data: { message: friendly } };
  }
});

ipcMain.handle('select-project-folder', async () => {
  const win = BrowserWindow.getFocusedWindow();
  const result = await dialog.showOpenDialog(win || BrowserWindow.getAllWindows()[0], {
    properties: ['openDirectory'],
    title: 'Select project folder',
  });
  if (result.canceled || !result.filePaths.length) return null;
  return result.filePaths[0];
});

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 900,
    height: 700,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
      webSecurity: true,
    },
    title: 'imeluDocx – Project election & docs',
  });
  if (process.env.IMELUDOCX_DEVTOOLS === '1') mainWindow.webContents.openDevTools({ mode: 'detach' });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));
  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow.webContents.send('backend-url', BACKEND_URL);
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
