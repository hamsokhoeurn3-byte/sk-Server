import React from "react";
import {
  Activity, Code2, Database, Folder, Globe, Play, RefreshCw, RotateCw,
  Server, Settings, Square, Terminal, Wrench
} from "lucide-react";

function statusLabel(status) {
  if (status === "running") return "Running";
  if (status === "external") return "External";
  return "Stopped";
}

export default function DashboardPage({
  services,
  filtered,
  busy,
  sysInfo,
  webRoot,
  onServiceAction,
  onStartAll,
  onStopAll,
  onRefresh,
  onNavigate,
  onOpenLocalUrl
}) {
  const activeCount = services.filter((s) => s.status === "running" || s.status === "external").length;
  const managedCount = services.filter((s) => s.status === "running").length;
  const configuredCount = services.filter((s) => s.configured).length;

  return (
    <>
      <section className="welcome">
        <div>
          <span className="eyebrow light">SK-SERVER CONTROL CENTER</span>
          <h2>Build something great.</h2>
          <p>Manage your local development services, projects, and databases in one place.</p>
          <div className="welcome-bar">
            <div className="health">
              <span className={`health-dot ${activeCount > 0 ? "" : "idle"}`} />
              {activeCount} of {services.length} services active
            </div>
            <div className="welcome-btns">
              <button className="btn hero-btn" disabled={busy === "all"} onClick={onStartAll}>
                <Play size={13} /> Start All
              </button>
              <button className="btn hero-btn ghost" disabled={busy === "all" || managedCount === 0} onClick={onStopAll}>
                <Square size={12} /> Stop Managed
              </button>
            </div>
          </div>
        </div>
        <div className="welcome-art">
          <Code2 size={82} />
          <span>DEV</span>
        </div>
      </section>

      <section className="section-head">
        <div>
          <h2><Server size={20} /> Services</h2>
          <p>Live status across managed and externally listening local runtimes.</p>
        </div>
        <div className="head-actions">
          <button className="btn" onClick={() => onNavigate("Services")}><Server size={15} /> Details</button>
          <button className="btn" onClick={() => onNavigate("Configuration")}><Settings size={15} /> Configure</button>
          <button className="btn" onClick={onRefresh}><RefreshCw size={15} /> Refresh</button>
        </div>
      </section>

      <div className="service-grid">
        {filtered.map((s) => {
          const isManaged = s.status === "running";
          const isExternal = s.status === "external";
          return (
            <article className="service-card" key={s.id}>
              <div className={`service-symbol ${s.id}`}>{s.icon}</div>
              <h3>{s.name}</h3>
              <p>{s.version} · Port {s.port}</p>
              <div className={`status ${s.status}`} title={isExternal ? "Port is open via an external process (e.g. WAMP service)" : ""}>
                <i />
                {statusLabel(s.status)}
              </div>
              {!s.configured && <div className="config-hint">Configure executable path to enable</div>}
              {s.configured && isExternal && (
                <div className="config-hint external-hint">Listening externally ({s.latencyMs ?? 0}ms)</div>
              )}
              {s.configured && isManaged && s.pid && (
                <div className="config-hint running-hint">PID {s.pid}</div>
              )}
              <div className="card-actions">
                <button
                  className="btn small"
                  disabled={!s.configured || busy === s.id || isManaged || isExternal}
                  onClick={() => onServiceAction(s.id, "start")}
                >
                  <Play size={13} /> Start
                </button>
                {isManaged ? (
                  <button
                    className="btn small"
                    disabled={busy === s.id}
                    title="Restart service"
                    onClick={() => onServiceAction(s.id, "restart")}
                  >
                    <RotateCw size={13} />
                  </button>
                ) : null}
                <button
                  className="btn small danger-ghost"
                  disabled={!isManaged || busy === s.id}
                  onClick={() => onServiceAction(s.id, "stop")}
                >
                  <Square size={12} /> Stop
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <div className="lower-grid">
        <section className="panel">
          <div className="panel-title"><h2><Wrench size={19} /> Quick Access</h2></div>
          <div className="quick-grid">
            <button onClick={() => onNavigate("Projects")}>
              <Folder /><b>Projects</b><small>Manage folders</small>
            </button>
            <button onClick={() => onOpenLocalUrl("http://localhost")}>
              <Globe /><b>Localhost</b><small>Open website</small>
            </button>
            <button onClick={() => onNavigate("Databases")}>
              <Database /><b>Databases</b><small>MySQL &amp; ports</small>
            </button>
            <button onClick={() => onNavigate("Terminal")}>
              <Terminal /><b>Terminal</b><small>Dev console</small>
            </button>
          </div>
        </section>

        <section className="panel">
          <div className="panel-title"><h2><Activity size={19} /> Environment</h2></div>
          <div className="env-list">
            <div><span>Application</span><b>sk-Server 2.0</b></div>
            <div><span>System</span><b>{sysInfo ? `${sysInfo.cpus} cores · ${sysInfo.memoryUsedGb}/${sysInfo.memoryTotalGb} GB RAM` : window.navigator.platform}</b></div>
            <div><span>Web root</span><b className="mono-small" title={webRoot}>{webRoot || "Not set"}</b></div>
            <div><span>Services</span><b>{activeCount} active / {services.length - activeCount} stopped</b></div>
            <div>
              <span>Configuration</span>
              {configuredCount === 0
                ? <b className="warning-text">Pending setup</b>
                : <b>{configuredCount} of {services.length} configured</b>}
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
