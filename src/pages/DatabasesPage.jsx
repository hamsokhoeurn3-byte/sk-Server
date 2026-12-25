import React, { useState } from "react";
import { Database, ExternalLink, Plus, RefreshCw, Wifi } from "lucide-react";

export default function DatabasesPage({
  dbEngines,
  mysqlDatabases,
  onRefreshStatus,
  onTestConnection,
  onListMysql,
  onCreateMysql,
  onOpenLocalUrl
}) {
  const [host, setHost] = useState("127.0.0.1");
  const [port, setPort] = useState("3306");
  const [user, setUser] = useState("root");
  const [password, setPassword] = useState("");
  const [newDbName, setNewDbName] = useState("");
  const [busy, setBusy] = useState("");

  async function handleConnect(e) {
    e.preventDefault();
    setBusy("connect");
    try {
      await onListMysql({ host, port: Number(port) || 3306, user, password });
    } finally {
      setBusy("");
    }
  }

  async function handleCreateDb(e) {
    e.preventDefault();
    if (!newDbName.trim()) return;
    setBusy("create");
    try {
      const ok = await onCreateMysql({ host, port: Number(port) || 3306, user, password, dbName: newDbName });
      if (ok) setNewDbName("");
    } finally {
      setBusy("");
    }
  }

  return (
    <section className="panel page-panel">
      <div className="panel-header-row">
        <div>
          <h2><Database size={20} /> Database Manager</h2>
          <p className="subtitle">Live engine availability, connection checks, and MySQL database management.</p>
        </div>
        <div className="head-actions">
          <button className="btn" onClick={() => onOpenLocalUrl("http://localhost/phpmyadmin")}>
            <ExternalLink size={14} /> phpMyAdmin
          </button>
          <button className="btn" onClick={onRefreshStatus}><RefreshCw size={14} /> Refresh Status</button>
        </div>
      </div>

      <div className="db-cards">
        {dbEngines.map((eng) => (
          <div className="db-card" key={eng.id}>
            <div className="db-card-head">
              <strong>{eng.name}</strong>
              <span className={`status ${eng.online ? "running" : "stopped"}`}>
                <i />{eng.online ? `Online (${eng.latencyMs ?? 0}ms)` : "Offline"}
              </span>
            </div>
            <div className="db-card-meta">Version: {eng.version} · Port {eng.port}</div>
            <button
              className="btn small"
              onClick={() => onTestConnection({ engine: eng.id, host: "127.0.0.1", port: eng.port })}
            >
              <Wifi size={13} /> Test Port
            </button>
          </div>
        ))}
      </div>

      <div className="subpanel">
        <h3>MySQL Connection &amp; Databases</h3>
        <p className="subtitle">Passwords stay in memory for this session only and are never saved to disk.</p>

        <form className="form-row compact" onSubmit={handleConnect}>
          <input placeholder="Host" value={host} onChange={(e) => setHost(e.target.value)} style={{ maxWidth: 150 }} />
          <input placeholder="Port" value={port} onChange={(e) => setPort(e.target.value)} style={{ maxWidth: 90 }} />
          <input placeholder="User" value={user} onChange={(e) => setUser(e.target.value)} style={{ maxWidth: 140 }} />
          <input
            type="password"
            placeholder="Password (blank if none)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button type="submit" className="btn primary" disabled={busy === "connect"}>
            <Database size={14} /> {busy === "connect" ? "Connecting..." : "Connect & List"}
          </button>
        </form>

        <form className="form-row compact" onSubmit={handleCreateDb} style={{ marginTop: 12 }}>
          <input
            placeholder="New MySQL database name (letters, numbers, underscores)"
            value={newDbName}
            onChange={(e) => setNewDbName(e.target.value)}
          />
          <button type="submit" className="btn" disabled={busy === "create" || !newDbName.trim()}>
            <Plus size={14} /> Create Database
          </button>
        </form>

        {mysqlDatabases.length > 0 ? (
          <div className="db-list">
            {mysqlDatabases.map((db) => (
              <div className="db-pill" key={db}>
                <Database size={13} />
                <span>{db}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="notice-box" style={{ marginTop: 16, marginBottom: 0 }}>
            Click <b>Connect &amp; List</b> to query your running MySQL server (<code>{user}@{host}:{port}</code>).
          </div>
        )}
      </div>
    </section>
  );
}
