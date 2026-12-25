import React, { useCallback, useEffect, useState } from "react";
import {
  Bell, CircleHelp, Database, Folder, Globe, LayoutDashboard,
  ListChecks, Search, Server, Settings, Shield, Terminal, X
} from "lucide-react";

import DashboardPage from "./pages/DashboardPage.jsx";
import ServicesPage from "./pages/ServicesPage.jsx";
import ProjectsPage from "./pages/ProjectsPage.jsx";
import DatabasesPage from "./pages/DatabasesPage.jsx";
import ConfigurationPage from "./pages/ConfigurationPage.jsx";
import LogsPage from "./pages/LogsPage.jsx";
import TerminalPage from "./pages/TerminalPage.jsx";
import AboutPage from "./pages/AboutPage.jsx";

const initialServices = [
  { id: "apache", name: "Apache 2", version: "Not configured", port: 80, status: "stopped", icon: "A", configured: false },
  { id: "php", name: "PHP", version: "Not configured", port: 9000, status: "stopped", icon: "php", configured: false },
  { id: "mysql", name: "MySQL", version: "Not configured", port: 3306, status: "stopped", icon: "My", configured: false },
  { id: "mongodb", name: "MongoDB", version: "Not configured", port: 27017, status: "stopped", icon: "M", configured: false },
  { id: "postgresql", name: "PostgreSQL", version: "Not configured", port: 5432, status: "stopped", icon: "Pg", configured: false }
];

const nav = [
  ["Dashboard", LayoutDashboard],
  ["Services", Server],
  ["Projects", Folder],
  ["Databases", Database],
  ["Configuration", Settings],
  ["Logs", ListChecks],
  ["Terminal", Terminal],
  ["About", CircleHelp]
];

export default function App() {
  const [page, setPage] = useState("Dashboard");
  const [services, setServices] = useState(initialServices);
  const [configData, setConfigData] = useState({});
  const [phpVersions, setPhpVersions] = useState([]);
  const [projectsData, setProjectsData] = useState({ webRoot: "", webRootExists: false, projects: [] });
  const [dbEngines, setDbEngines] = useState([]);
  const [mysqlDatabases, setMysqlDatabases] = useState([]);
  const [logs, setLogs] = useState([]);
  const [sysInfo, setSysInfo] = useState(null);
  const [busy, setBusy] = useState("");
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState(null);
  const [bellOpen, setBellOpen] = useState(false);

  const api = window.skServer;
  const apiReady = Boolean(api && typeof api.getSystemInfo === "function");

  const notify = useCallback((message, tone = "info") => {
    setToast({ message, tone, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const refreshServices = useCallback(async () => {
    if (!window.skServer) return;
    try {
      const list = await window.skServer.listServices();
      setServices(list);
    } catch (e) {
      notify(e.message, "error");
    }
  }, [notify]);

  const refreshLogs = useCallback(async () => {
    if (!api?.listLogs) return;
    try {
      setLogs(await api.listLogs());
    } catch {
      // ignore
    }
  }, [api]);

  const refreshConfig = useCallback(async () => {
    if (!api?.getConfig) return;
    try {
      const res = await api.getConfig();
      setConfigData(res.config || {});
      setPhpVersions(res.phpVersions || []);
    } catch {
      // ignore
    }
  }, [api]);

  const refreshProjects = useCallback(async () => {
    if (!api?.listProjects) return;
    try {
      setProjectsData(await api.listProjects());
    } catch {
      // ignore
    }
  }, [api]);

  const refreshDatabases = useCallback(async () => {
    if (!api?.getDatabaseStatus) return;
    try {
      setDbEngines(await api.getDatabaseStatus());
    } catch {
      // ignore
    }
  }, [api]);

  const refreshSystem = useCallback(async () => {
    if (!api?.getSystemInfo) return;
    try {
      setSysInfo(await api.getSystemInfo());
    } catch {
      // ignore
    }
  }, [api]);

  useEffect(() => {
    refreshServices();
    refreshConfig();
    refreshProjects();
    refreshDatabases();
    refreshLogs();
    refreshSystem();
    const interval = setInterval(() => {
      refreshServices();
    }, 5000);
    return () => clearInterval(interval);
  }, [refreshServices, refreshConfig, refreshProjects, refreshDatabases, refreshLogs, refreshSystem]);

  useEffect(() => {
    if (page === "Logs") refreshLogs();
    if (page === "Databases") refreshDatabases();
    if (page === "Configuration") refreshConfig();
    if (page === "Projects") refreshProjects();
    if (page === "About") refreshSystem();
  }, [page, refreshLogs, refreshDatabases, refreshConfig, refreshProjects, refreshSystem]);

  async function handleServiceAction(id, action) {
    if (!window.skServer) return notify("Run this application in Electron to control services.", "warn");
    setBusy(id);
    try {
      const res = await window.skServer[`${action}Service`](id);
      notify(res.message, res.ok ? "success" : "warn");
      await Promise.all([refreshServices(), refreshLogs(), refreshDatabases()]);
    } catch (e) {
      notify(`Error: ${e.message}`, "error");
    } finally {
      setBusy("");
    }
  }

  async function handleStartAll() {
    if (!api?.startAllServices) return notify("Restart Electron (npm run dev) to enable Start All.", "warn");
    setBusy("all");
    try {
      const res = await api.startAllServices();
      notify(res.message, res.ok ? "success" : "warn");
      await Promise.all([refreshServices(), refreshLogs(), refreshDatabases()]);
    } catch (e) {
      notify(`Error: ${e.message}`, "error");
    } finally {
      setBusy("");
    }
  }

  async function handleStopAll() {
    if (!api?.stopAllServices) return notify("Restart Electron (npm run dev) to enable Stop All.", "warn");
    setBusy("all");
    try {
      const res = await api.stopAllServices();
      notify(res.message, "info");
      await Promise.all([refreshServices(), refreshLogs(), refreshDatabases()]);
    } catch (e) {
      notify(`Error: ${e.message}`, "error");
    } finally {
      setBusy("");
    }
  }

  async function handleSaveConfig(nextForm) {
    if (!api?.saveConfig) return notify("Restart Electron (npm run dev) to save configuration.", "warn");
    try {
      const res = await api.saveConfig(nextForm);
      if (res.ok) {
        setConfigData(res.config);
        notify("Configuration saved to config/services.json.", "success");
        await Promise.all([refreshServices(), refreshDatabases(), refreshLogs()]);
      }
    } catch (e) {
      notify(`Save failed: ${e.message}`, "error");
    }
  }

  async function handleAutoDetect() {
    if (!api?.detectRuntimes) {
      notify("Restart Electron (npm run dev) to auto-detect runtimes.", "warn");
      return null;
    }
    try {
      const res = await api.detectRuntimes();
      setPhpVersions(res.phpVersions || []);
      const count = Object.keys(res.detected || {}).length;
      notify(
        count > 0
          ? `Detected ${count} runtime(s). Review and click Save Configuration.`
          : "No standard runtimes auto-detected.",
        count > 0 ? "success" : "warn"
      );
      await refreshLogs();
      return res.detected;
    } catch (e) {
      notify(`Auto-detect failed: ${e.message}`, "error");
      return null;
    }
  }

  async function handleAddProject(payload) {
    if (!api?.addProject) {
      notify("Restart Electron (npm run dev) to manage projects.", "warn");
      return false;
    }
    try {
      const res = await api.addProject(payload);
      notify(res.message, res.ok ? "success" : "warn");
      if (res.ok) setProjectsData({ webRoot: res.webRoot, webRootExists: res.webRootExists, projects: res.projects });
      await refreshLogs();
      return res.ok;
    } catch (e) {
      notify(`Project error: ${e.message}`, "error");
      return false;
    }
  }

  async function handleRemoveProject(id) {
    if (!api?.removeProject) return;
    try {
      const res = await api.removeProject(id);
      notify(res.message, res.ok ? "info" : "warn");
      if (res.ok) setProjectsData({ webRoot: res.webRoot, webRootExists: res.webRootExists, projects: res.projects });
      await refreshLogs();
    } catch (e) {
      notify(`Remove failed: ${e.message}`, "error");
    }
  }

  async function handleScanWebRoot() {
    if (!api?.scanWebRoot) return notify("Restart Electron (npm run dev) to scan web root.", "warn");
    try {
      const res = await api.scanWebRoot();
      notify(res.message, res.ok ? "success" : "warn");
      if (res.ok) setProjectsData({ webRoot: res.webRoot, webRootExists: res.webRootExists, projects: res.projects });
      await refreshLogs();
    } catch (e) {
      notify(`Scan failed: ${e.message}`, "error");
    }
  }

  async function handleSetWebRoot(newRoot) {
    if (!api?.setWebRoot) return;
    try {
      const res = await api.setWebRoot(newRoot);
      notify(res.message, res.ok ? "success" : "warn");
      if (res.ok) setProjectsData({ webRoot: res.webRoot, webRootExists: res.webRootExists, projects: res.projects });
      await refreshLogs();
    } catch (e) {
      notify(`Web root error: ${e.message}`, "error");
    }
  }

  async function handleTestDb(payload) {
    if (!api?.testDbConnection) return notify("Restart Electron (npm run dev) to test databases.", "warn");
    try {
      const res = await api.testDbConnection(payload);
      notify(res.message, res.ok ? "success" : "warn");
      await Promise.all([refreshDatabases(), refreshLogs()]);
    } catch (e) {
      notify(`Test failed: ${e.message}`, "error");
    }
  }

  async function handleListMysql(payload) {
    if (!api?.listMysqlDatabases) return notify("Restart Electron (npm run dev) to query MySQL.", "warn");
    try {
      const res = await api.listMysqlDatabases(payload);
      if (res.ok) setMysqlDatabases(res.databases || []);
      notify(res.message, res.ok ? "success" : "error");
      await refreshLogs();
    } catch (e) {
      notify(`MySQL error: ${e.message}`, "error");
    }
  }

  async function handleCreateMysql(payload) {
    if (!api?.createMysqlDatabase) return false;
    try {
      const res = await api.createMysqlDatabase(payload);
      if (res.ok && res.databases) setMysqlDatabases(res.databases);
      notify(res.message, res.ok ? "success" : "error");
      await refreshLogs();
      return res.ok;
    } catch (e) {
      notify(`Create DB error: ${e.message}`, "error");
      return false;
    }
  }

  async function handleOpenUrl(url) {
    if (!window.skServer) return;
    try {
      await window.skServer.openLocalUrl(url);
      notify(`Opened ${url}`, "info");
    } catch (e) {
      notify(e.message, "error");
    }
  }

  async function handleOpenPath(targetPath) {
    if (!api?.openPath) return notify("Restart Electron (npm run dev) to open folders.", "warn");
    const res = await api.openPath(targetPath);
    if (!res.ok) notify(res.message, "warn");
  }

  async function handleOpenConfigFolder() {
    if (!sysInfo?.configPath) return;
    const dir = sysInfo.configPath.replace(/[\\/][^\\/]+$/, "");
    await handleOpenPath(dir);
  }

  const filteredServices = services.filter((s) =>
    `${s.name} ${s.id} ${s.version}`.toLowerCase().includes(query.toLowerCase())
  );

  const searchPlaceholder =
    page === "Projects" ? "Filter projects..."
    : page === "Logs" ? "Filter logs..."
    : "Search services...";

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">SK</div>
          <div>
            <b>sk-Server</b>
            <small>Local Development</small>
          </div>
        </div>
        <div className="side-label">WORKSPACE</div>
        {nav.map(([name, Icon]) => (
          <button
            key={name}
            className={`nav-item ${page === name ? "active" : ""}`}
            onClick={() => { setPage(name); setBellOpen(false); }}
          >
            <Icon size={18} />
            <span>{name}</span>
          </button>
        ))}

        <div className="side-bottom">
          <div className="side-label">SHORTCUTS</div>
          <button className="nav-item" onClick={() => handleOpenUrl("http://localhost")}>
            <Globe size={18} />Open localhost
          </button>
          <button
            className="nav-item"
            onClick={() => projectsData.webRootExists ? handleOpenPath(projectsData.webRoot) : setPage("Projects")}
          >
            <Folder size={18} />Web root folder
          </button>
          <div className="version">
            <span className="online-dot" /> sk-Server 2.0.0<br />
            Windows desktop
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <div className="eyebrow">LOCAL DEVELOPMENT ENVIRONMENT</div>
            <h1>{page}</h1>
          </div>
          <div className="top-actions">
            <div className="search">
              <Search size={16} />
              <input
                placeholder={searchPlaceholder}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query && (
                <button className="clear-x" onClick={() => setQuery("")} title="Clear search">
                  <X size={13} />
                </button>
              )}
            </div>

            <div className="bell-wrap">
              <button
                className="icon-btn"
                title="Recent activity"
                onClick={() => { setBellOpen((o) => !o); refreshLogs(); }}
              >
                <Bell size={18} />
                {logs.length > 0 && <span className="bell-dot" />}
              </button>
              {bellOpen && (
                <div className="bell-popover">
                  <div className="bell-head">
                    <strong>Recent Activity</strong>
                    <button className="link-btn" onClick={() => { setPage("Logs"); setBellOpen(false); }}>
                      View all
                    </button>
                  </div>
                  <div className="bell-list">
                    {logs.slice(0, 6).map((item) => (
                      <div key={item.id} className="bell-item">
                        <span className="bell-meta">{item.time} · {item.source}</span>
                        <div>{item.message}</div>
                      </div>
                    ))}
                    {logs.length === 0 && <div className="bell-item muted">No recent activity.</div>}
                  </div>
                </div>
              )}
            </div>

            <button className="profile" onClick={() => setPage("About")} title="System diagnostics">
              <div className="avatar">SK</div>
              <span>{sysInfo?.hostname || "Developer"}</span>
            </button>
          </div>
        </header>

        {!apiReady && (
          <div className="toast-bar tone-warn" role="alert">
            <span>
              {api
                ? "Electron backend was updated. Restart npm run dev to enable Projects, Databases, Configuration, Logs, and Terminal."
                : "Running in browser preview mode. Launch via Electron (npm run dev) to enable desktop controls."}
            </span>
          </div>
        )}

        {toast && (
          <div className={`toast-bar tone-${toast.tone}`} role="status">
            <span>{toast.message}</span>
            <button onClick={() => setToast(null)} aria-label="Dismiss"><X size={14} /></button>
          </div>
        )}

        {page === "Dashboard" && (
          <DashboardPage
            services={services}
            filtered={filteredServices}
            busy={busy}
            sysInfo={sysInfo}
            webRoot={projectsData.webRoot}
            onServiceAction={handleServiceAction}
            onStartAll={handleStartAll}
            onStopAll={handleStopAll}
            onRefresh={refreshServices}
            onNavigate={setPage}
            onOpenLocalUrl={handleOpenUrl}
          />
        )}

        {page === "Services" && (
          <ServicesPage
            services={filteredServices}
            busy={busy}
            onServiceAction={handleServiceAction}
            onStartAll={handleStartAll}
            onStopAll={handleStopAll}
            onRefresh={refreshServices}
            onNavigate={setPage}
          />
        )}

        {page === "Projects" && (
          <ProjectsPage
            projectsData={projectsData}
            query={query}
            onSetWebRoot={handleSetWebRoot}
            onScanWebRoot={handleScanWebRoot}
            onAddProject={handleAddProject}
            onRemoveProject={handleRemoveProject}
            onOpenLocalUrl={handleOpenUrl}
            onOpenPath={handleOpenPath}
            onPickFolder={(def) => api?.pickFolder?.(def)}
          />
        )}

        {page === "Databases" && (
          <DatabasesPage
            dbEngines={dbEngines}
            mysqlDatabases={mysqlDatabases}
            onRefreshStatus={refreshDatabases}
            onTestConnection={handleTestDb}
            onListMysql={handleListMysql}
            onCreateMysql={handleCreateMysql}
            onOpenLocalUrl={handleOpenUrl}
          />
        )}

        {page === "Configuration" && (
          <ConfigurationPage
            configData={configData}
            phpVersions={phpVersions}
            onSaveConfig={handleSaveConfig}
            onAutoDetect={handleAutoDetect}
            onPickFile={(def) => api?.pickFile?.(def)}
            onPickFolder={(def) => api?.pickFolder?.(def)}
            onOpenConfigFolder={handleOpenConfigFolder}
          />
        )}

        {page === "Logs" && (
          <LogsPage
            logs={logs}
            query={query}
            onRefreshLogs={refreshLogs}
            onClearLogs={async () => {
              if (!api?.clearLogs) return notify("Restart Electron (npm run dev) to clear logs.", "warn");
              await api.clearLogs();
              await refreshLogs();
              notify("Application logs cleared.", "info");
            }}
            onNotify={(m) => notify(m, "info")}
          />
        )}

        {page === "Terminal" && (
          <TerminalPage
            onRunCommand={async (cmd) => {
              if (!api?.runConsoleCommand) return { ok: false, output: "Restart Electron (npm run dev) to enable Developer Console." };
              const res = await api.runConsoleCommand(cmd);
              refreshLogs();
              return res;
            }}
            onOpenExternalShell={async () => {
              if (!api?.openExternalShell) return notify("Restart Electron (npm run dev) to open PowerShell.", "warn");
              const res = await api.openExternalShell(projectsData.webRoot);
              if (res) notify(res.message, "info");
            }}
          />
        )}

        {page === "About" && (
          <AboutPage
            sysInfo={sysInfo}
            onNavigate={setPage}
            onOpenConfigFolder={handleOpenConfigFolder}
          />
        )}

        <footer className="footer">
          <span>© 2026 sk-Server</span>
          <span><Shield size={13} /> Local machine · Development mode</span>
        </footer>
      </main>
    </div>
  );
}
