import React, { useState } from "react";
import { Copy, ListChecks, RefreshCw, Trash2 } from "lucide-react";

export default function LogsPage({ logs, query, onRefreshLogs, onClearLogs, onNotify }) {
  const [filter, setFilter] = useState("all");

  const visible = logs.filter((entry) => {
    if (filter === "errors" && entry.level !== "error" && entry.level !== "warn") return false;
    if (filter === "services" && !["apache", "php", "mysql", "mongodb", "postgresql"].includes(entry.source)) return false;
    if (filter === "system" && ["apache", "php", "mysql", "mongodb", "postgresql"].includes(entry.source)) return false;
    if (query) {
      const hay = `${entry.time} ${entry.source} ${entry.level} ${entry.message}`.toLowerCase();
      if (!hay.includes(query.toLowerCase())) return false;
    }
    return true;
  });

  function copyLogs() {
    const text = visible.map((e) => `[${e.time}] [${e.source}] ${e.message}`).join("\n");
    navigator.clipboard?.writeText(text);
    onNotify("Copied visible log entries to clipboard.");
  }

  return (
    <section className="panel page-panel">
      <div className="panel-header-row">
        <div>
          <h2><ListChecks size={20} /> Application Logs</h2>
          <p className="subtitle">Live service output, configuration changes, database queries, and system events.</p>
        </div>
        <div className="head-actions">
          <button className="btn" onClick={onRefreshLogs}><RefreshCw size={14} /> Refresh</button>
          <button className="btn" onClick={copyLogs}><Copy size={14} /> Copy</button>
          <button className="btn danger-ghost" onClick={onClearLogs}><Trash2 size={14} /> Clear</button>
        </div>
      </div>

      <div className="filter-tabs">
        {[
          ["all", `All (${logs.length})`],
          ["services", "Services"],
          ["system", "System & Tools"],
          ["errors", "Warnings & Errors"]
        ].map(([key, label]) => (
          <button
            key={key}
            className={`tab-btn ${filter === key ? "active" : ""}`}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="log-box">
        {visible.length === 0 ? (
          <div className="log-empty">No log entries match the current filter.</div>
        ) : (
          visible.map((entry) => (
            <div key={entry.id} className={`log-line level-${entry.level}`}>
              <span className="log-time">[{entry.time}]</span>
              <span className="log-src">{entry.source}</span>
              <span className="log-msg">{entry.message}</span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
