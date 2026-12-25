import React from "react";
import { BookOpen, FolderOpen, Shield } from "lucide-react";

export default function AboutPage({ sysInfo, onNavigate, onOpenConfigFolder }) {
  return (
    <section className="panel page-panel">
      <div className="panel-header-row">
        <div>
          <h2><BookOpen size={20} /> About sk-Server 2.0</h2>
          <p className="subtitle">A local Windows development control panel built with Electron, React, Vite, and Node.js.</p>
        </div>
        <div className="head-actions">
          <button className="btn" onClick={onOpenConfigFolder}><FolderOpen size={14} /> Config Folder</button>
          <button className="btn primary" onClick={() => onNavigate("Dashboard")}>Back to Dashboard</button>
        </div>
      </div>

      <div className="about-grid">
        <div className="subpanel">
          <h3>Runtime Diagnostics</h3>
          <div className="env-list">
            <div><span>Application</span><b>sk-Server 2.0.0</b></div>
            <div><span>Hostname</span><b>{sysInfo?.hostname || "Local machine"}</b></div>
            <div><span>OS / Architecture</span><b>{sysInfo?.platform || window.navigator.platform}</b></div>
            <div><span>CPU / Memory</span><b>{sysInfo ? `${sysInfo.cpus} cores · ${sysInfo.memoryUsedGb} / ${sysInfo.memoryTotalGb} GB (${sysInfo.memoryPercent}%)` : "—"}</b></div>
            <div><span>Electron</span><b>v{sysInfo?.electronVersion || "—"}</b></div>
            <div><span>Node.js</span><b>v{sysInfo?.nodeVersion || "—"}</b></div>
            <div><span>Chromium</span><b>v{sysInfo?.chromeVersion || "—"}</b></div>
          </div>
        </div>

        <div className="subpanel">
          <h3><Shield size={16} style={{ verticalAlign: "-2px", marginRight: 6 }} />Security Architecture</h3>
          <ul className="check-list">
            <li>Context isolation and renderer sandbox enabled (<code>nodeIntegration: false</code>).</li>
            <li>All main-process actions routed through a narrow preload IPC bridge (<code>window.skServer</code>).</li>
            <li>Localhost URL opener strictly enforces a <code>localhost</code> / <code>127.0.0.1</code> allow-list.</li>
            <li>Database passwords stay in session memory only and are never written to config files.</li>
            <li>Developer console executes only allow-listed diagnostic commands with <code>shell: false</code>.</li>
          </ul>
        </div>
      </div>
    </section>
  );
}
