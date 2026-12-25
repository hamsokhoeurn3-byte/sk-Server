import React, { useEffect, useState } from "react";
import { FolderOpen, Save, SearchCheck, Settings } from "lucide-react";

const SERVICE_META = [
  { id: "apache", label: "Apache 2", defaultPort: 80 },
  { id: "php", label: "PHP (FastCGI)", defaultPort: 9000 },
  { id: "mysql", label: "MySQL", defaultPort: 3306 },
  { id: "mongodb", label: "MongoDB", defaultPort: 27017 },
  { id: "postgresql", label: "PostgreSQL", defaultPort: 5432 }
];

function toFormState(config) {
  const next = {};
  for (const s of SERVICE_META) {
    const item = config?.[s.id] || {};
    next[s.id] = {
      executable: item.executable || "",
      args: Array.isArray(item.args) ? item.args.join(" ") : String(item.args || ""),
      cwd: item.cwd || "",
      version: item.version || "",
      port: String(item.port || s.defaultPort)
    };
  }
  return next;
}

export default function ConfigurationPage({
  configData,
  phpVersions,
  onSaveConfig,
  onAutoDetect,
  onPickFile,
  onPickFolder,
  onOpenConfigFolder
}) {
  const [form, setForm] = useState(() => toFormState(configData));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(toFormState(configData));
  }, [configData]);

  function updateField(id, field, value) {
    setForm((prev) => ({ ...prev, [id]: { ...prev[id], [field]: value } }));
  }

  function applyPhpVersion(ver) {
    const found = phpVersions.find((p) => p.version === ver);
    if (!found) return;
    setForm((prev) => ({
      ...prev,
      php: {
        ...prev.php,
        executable: found.cgi,
        cwd: found.dir,
        version: found.version,
        args: prev.php.args || `-b 127.0.0.1:${prev.php.port || 9000}`
      }
    }));
  }

  async function handleDetect() {
    const detected = await onAutoDetect();
    if (!detected) return;
    setForm((prev) => {
      const merged = { ...prev };
      for (const [id, val] of Object.entries(detected)) {
        merged[id] = {
          executable: val.executable || "",
          args: Array.isArray(val.args) ? val.args.join(" ") : "",
          cwd: val.cwd || "",
          version: val.version || "",
          port: String(val.port || merged[id]?.port || "")
        };
      }
      return merged;
    });
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveConfig(form);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel page-panel">
      <div className="panel-header-row">
        <div>
          <h2><Settings size={20} /> Runtime Configuration</h2>
          <p className="subtitle">Edit executable paths, ports, arguments, and PHP version—saved directly to <code>config/services.json</code>.</p>
        </div>
        <div className="head-actions">
          <button type="button" className="btn" onClick={handleDetect}><SearchCheck size={14} /> Auto-Detect</button>
          <button type="button" className="btn" onClick={onOpenConfigFolder}><FolderOpen size={14} /> Open Config Folder</button>
          <button type="button" className="btn primary" disabled={saving} onClick={handleSave}>
            <Save size={14} /> {saving ? "Saving..." : "Save Configuration"}
          </button>
        </div>
      </div>

      {phpVersions.length > 1 && (
        <div className="webroot-bar" style={{ marginBottom: 16 }}>
          <span>Installed PHP Versions:</span>
          <select
            className="inline-select"
            value={form.php?.version || ""}
            onChange={(e) => applyPhpVersion(e.target.value)}
          >
            <option value="">Select PHP version...</option>
            {phpVersions.map((p) => (
              <option key={p.version} value={p.version}>
                PHP {p.version} ({p.dir})
              </option>
            ))}
          </select>
          <span className="muted">Click Save Configuration to apply.</span>
        </div>
      )}

      <form className="config-list" onSubmit={handleSave}>
        {SERVICE_META.map((svc) => {
          const item = form[svc.id] || {};
          return (
            <div className="config-card" key={svc.id}>
              <div className="config-card-head">
                <strong>{svc.label}</strong>
                <span className={`type-pill ${item.executable ? "ok" : ""}`}>
                  {item.executable ? "Configured" : "Not configured"}
                </span>
              </div>
              <div className="config-grid">
                <label className="span-2">
                  <span>Executable Path</span>
                  <div className="input-with-btn">
                    <input
                      placeholder="Absolute path to .exe"
                      value={item.executable || ""}
                      onChange={(e) => updateField(svc.id, "executable", e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn small"
                      onClick={async () => {
                        const file = await onPickFile(item.executable || item.cwd);
                        if (file) updateField(svc.id, "executable", file);
                      }}
                    >
                      Browse
                    </button>
                  </div>
                </label>

                <label>
                  <span>Version</span>
                  <input
                    placeholder="e.g. 8.3.28"
                    value={item.version || ""}
                    onChange={(e) => updateField(svc.id, "version", e.target.value)}
                  />
                </label>

                <label>
                  <span>Port</span>
                  <input
                    type="number"
                    min="1"
                    max="65535"
                    value={item.port || ""}
                    onChange={(e) => updateField(svc.id, "port", e.target.value)}
                  />
                </label>

                <label className="span-2">
                  <span>Working Directory (cwd)</span>
                  <div className="input-with-btn">
                    <input
                      placeholder="Optional working directory"
                      value={item.cwd || ""}
                      onChange={(e) => updateField(svc.id, "cwd", e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn small"
                      onClick={async () => {
                        const dir = await onPickFolder(item.cwd);
                        if (dir) updateField(svc.id, "cwd", dir);
                      }}
                    >
                      Browse
                    </button>
                  </div>
                </label>

                <label className="span-2">
                  <span>Arguments (space-separated)</span>
                  <input
                    placeholder="e.g. -b 127.0.0.1:9000"
                    value={item.args || ""}
                    onChange={(e) => updateField(svc.id, "args", e.target.value)}
                  />
                </label>
              </div>
            </div>
          );
        })}
      </form>
    </section>
  );
}
