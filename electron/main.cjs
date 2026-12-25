const { app, BrowserWindow, ipcMain, shell, dialog } = require("electron");
const path = require("path");
const fs = require("fs");
const {
  readConfig,
  saveConfig,
  getServices,
  startService,
  stopService,
  restartService,
  startAllServices,
  stopAllServices,
  detectRuntimes,
  listInstalledPhpVersions,
  getLogs,
  clearLogs,
  pushLog
} = require("./service-manager.cjs");
const {
  listProjects,
  setWebRoot,
  addProject,
  removeProject,
  scanWebRoot
} = require("./project-manager.cjs");
const {
  getDatabaseStatus,
  testConnection,
  listMysqlDatabases,
  createMysqlDatabase
} = require("./database-manager.cjs");
const {
  getSystemInfo,
  runConsoleCommand,
  openExternalShell
} = require("./system-info.cjs");

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1500,
    height: 950,
    minWidth: 1120,
    minHeight: 720,
    title: "sk-Server 2.0",
    backgroundColor: "#eef3ff",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  const devServerUrl =
    process.env.VITE_DEV_SERVER_URL || (process.argv.includes("--dev") ? "http://127.0.0.1:5173" : "");
  if (devServerUrl) {
    mainWindow.loadURL(devServerUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  }
}

app.whenReady().then(() => {
  // Services
  ipcMain.handle("services:list", () => getServices());
  ipcMain.handle("services:start", (_e, id) => startService(id));
  ipcMain.handle("services:stop", (_e, id) => stopService(id));
  ipcMain.handle("services:restart", (_e, id) => restartService(id));
  ipcMain.handle("services:start-all", () => startAllServices());
  ipcMain.handle("services:stop-all", () => stopAllServices());

  // Configuration
  ipcMain.handle("config:get", () => ({
    config: readConfig(),
    phpVersions: listInstalledPhpVersions()
  }));
  ipcMain.handle("config:save", (_e, nextServices) => saveConfig(nextServices));
  ipcMain.handle("config:detect", () => detectRuntimes());

  // Projects
  ipcMain.handle("projects:list", () => listProjects());
  ipcMain.handle("projects:set-root", (_e, rootPath) => setWebRoot(rootPath));
  ipcMain.handle("projects:add", (_e, payload) => addProject(payload));
  ipcMain.handle("projects:remove", (_e, id) => removeProject(id));
  ipcMain.handle("projects:scan", () => scanWebRoot());

  // Databases
  ipcMain.handle("db:status", () => getDatabaseStatus());
  ipcMain.handle("db:test", (_e, payload) => testConnection(payload));
  ipcMain.handle("db:mysql-list", (_e, payload) => listMysqlDatabases(payload));
  ipcMain.handle("db:mysql-create", (_e, payload) => createMysqlDatabase(payload));

  // Logs & Console
  ipcMain.handle("logs:list", () => getLogs());
  ipcMain.handle("logs:clear", () => clearLogs());
  ipcMain.handle("console:run", (_e, cmd) => runConsoleCommand(cmd));
  ipcMain.handle("console:open-external", (_e, dir) => openExternalShell(dir));

  // System & Dialogs
  ipcMain.handle("system:info", () => getSystemInfo());
  ipcMain.handle("system:open-url", async (_e, url) => {
    if (typeof url !== "string" || !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/.*)?$/.test(url)) {
      throw new Error("Only localhost URLs are allowed.");
    }
    await shell.openExternal(url);
    pushLog("system", "info", `Opened ${url}`);
    return { ok: true };
  });
  ipcMain.handle("system:open-path", async (_e, targetPath) => {
    if (typeof targetPath !== "string" || !targetPath.trim() || !fs.existsSync(targetPath)) {
      return { ok: false, message: `Path not found: ${targetPath}` };
    }
    const err = await shell.openPath(targetPath);
    if (err) return { ok: false, message: err };
    return { ok: true, message: `Opened ${targetPath}` };
  });
  ipcMain.handle("dialog:pick-file", async (_e, defaultPath) => {
    const res = await dialog.showOpenDialog(mainWindow, {
      defaultPath: defaultPath && fs.existsSync(defaultPath) ? defaultPath : undefined,
      properties: ["openFile"],
      filters: [{ name: "Executables", extensions: ["exe", "bat", "cmd"] }, { name: "All Files", extensions: ["*"] }]
    });
    return res.canceled ? null : res.filePaths[0];
  });
  ipcMain.handle("dialog:pick-folder", async (_e, defaultPath) => {
    const res = await dialog.showOpenDialog(mainWindow, {
      defaultPath: defaultPath && fs.existsSync(defaultPath) ? defaultPath : undefined,
      properties: ["openDirectory"]
    });
    return res.canceled ? null : res.filePaths[0];
  });

  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("before-quit", () => {
  stopAllServices();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
