import React from "react";
import { Play, RefreshCw, RotateCw, Server, Settings, Square } from "lucide-react";

function statusText(s) {
  if (s.status === "running") return `Running (PID ${s.pid ?? "?"})`;
  if (s.status === "external") return `External (${s.latencyMs ?? 0} ms)`;
  return "Stopped";
}

export default function ServicesPage({
  services,
  busy,
  onServiceAction,
  onStartAll,
  onStopAll,
  onRefresh,
  onNavigate
}) {
  const managedCount = services.filter((s) => s.status === "running").length;

  return (
    <section className="panel page-panel">
      <div className="panel-header-row">
        <div>
          <h2><Server size={20} /> Service Manager</h2>
          <p className="subtitle">Detailed runtime status, executable paths, port probes, and process controls.</p>
        </div>
        <div className="head-actions">
          <button className="btn primary" disabled={busy === "all"} onClick={onStartAll}>
            <Play size={14} /> Start All
          </button>
          <button className="btn danger-ghost" disabled={busy === "all" || managedCount === 0} onClick={onStopAll}>
            <Square size={13} /> Stop Managed
          </button>
          <button className="btn" onClick={onRefresh}><RefreshCw size={14} /> Refresh</button>
          <button className="btn" onClick={() => onNavigate("Configuration")}><Settings size={14} /> Configure</button>
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Service</th>
              <th>Version</th>
              <th>Port</th>
              <th>Status</th>
              <th>Executable</th>
              <th style={{ width: 220 }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {services.map((s) => {
              const isManaged = s.status === "running";
              const isExternal = s.status === "external";
              return (
                <tr key={s.id}>
                  <td>
                    <div className="svc-name-cell">
                      <span className={`mini-symbol ${s.id}`}>{s.icon}</span>
                      <strong>{s.name}</strong>
                    </div>
                  </td>
                  <td>{s.version}</td>
                  <td className="mono-small">:{s.port}</td>
                  <td>
                    <span className={`status ${s.status}`}><i />{statusText(s)}</span>
                  </td>
                  <td className="mono-small path-cell" title={s.executable || "Not configured"}>
                    {s.executable ? (
                      <>
                        {s.executable}
                        {!s.executableExists && <span className="badge-err">Missing</span>}
                      </>
                    ) : (
                      <span className="muted">Not configured</span>
                    )}
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        className="btn small"
                        disabled={!s.configured || busy === s.id || isManaged || isExternal}
                        onClick={() => onServiceAction(s.id, "start")}
                      >
                        <Play size={13} /> Start
                      </button>
                      <button
                        className="btn small"
                        disabled={!isManaged || busy === s.id}
                        onClick={() => onServiceAction(s.id, "restart")}
                        title="Restart"
                      >
                        <RotateCw size={13} />
                      </button>
                      <button
                        className="btn small danger-ghost"
                        disabled={!isManaged || busy === s.id}
                        onClick={() => onServiceAction(s.id, "stop")}
                      >
                        <Square size={12} /> Stop
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="notice-box" style={{ marginTop: 18, marginBottom: 0 }}>
        <strong>External services:</strong> Services marked <b>External</b> are already listening on their port via another process (such as WAMP Windows services). To let sk-Server manage them directly, stop the external service first.
      </div>
    </section>
  );
}
