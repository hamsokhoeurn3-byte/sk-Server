const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("skServer", {
  // Services
  listServices: () => ipcRenderer.invoke("services:list"),
  startService: (id) => ipcRenderer.invoke("services:start", id),
  stopService: (id) => ipcRenderer.invoke("services:stop", id),
  restartService: (id) => ipcRenderer.invoke("services:restart", id),
  startAllServices: () => ipcRenderer.invoke("services:start-all"),
  stopAllServices: () => ipcRenderer.invoke("services:stop-all"),

  // Configuration
  getConfig: () => ipcRenderer.invoke("config:get"),
  saveConfig: (nextServices) => ipcRenderer.invoke("config:save", nextServices),
  detectRuntimes: () => ipcRenderer.invoke("config:detect"),

  // Projects
  listProjects: () => ipcRenderer.invoke("projects:list"),
  setWebRoot: (rootPath) => ipcRenderer.invoke("projects:set-root", rootPath),
  addProject: (payload) => ipcRenderer.invoke("projects:add", payload),
  removeProject: (id) => ipcRenderer.invoke("projects:remove", id),
  scanWebRoot: () => ipcRenderer.invoke("projects:scan"),

  // Databases
  getDatabaseStatus: () => ipcRenderer.invoke("db:status"),
  testDbConnection: (payload) => ipcRenderer.invoke("db:test", payload),
  listMysqlDatabases: (payload) => ipcRenderer.invoke("db:mysql-list", payload),
  createMysqlDatabase: (payload) => ipcRenderer.invoke("db:mysql-create", payload),

  // Logs & Console
  listLogs: () => ipcRenderer.invoke("logs:list"),
  clearLogs: () => ipcRenderer.invoke("logs:clear"),
  runConsoleCommand: (cmd) => ipcRenderer.invoke("console:run", cmd),
  openExternalShell: (dir) => ipcRenderer.invoke("console:open-external", dir),

  // System & Native Dialogs
  getSystemInfo: () => ipcRenderer.invoke("system:info"),
  openLocalUrl: (url) => ipcRenderer.invoke("system:open-url", url),
  openPath: (targetPath) => ipcRenderer.invoke("system:open-path", targetPath),
  pickFile: (defaultPath) => ipcRenderer.invoke("dialog:pick-file", defaultPath),
  pickFolder: (defaultPath) => ipcRenderer.invoke("dialog:pick-folder", defaultPath)
});
