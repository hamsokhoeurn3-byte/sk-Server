import React, { useState } from "react";
import { ExternalLink, Folder, FolderOpen, FolderPlus, RefreshCw, Trash2 } from "lucide-react";

export default function ProjectsPage({
  projectsData,
  query,
  onSetWebRoot,
  onScanWebRoot,
  onAddProject,
  onRemoveProject,
  onOpenLocalUrl,
  onOpenPath,
  onPickFolder
}) {
  const [name, setName] = useState("");
  const [folderPath, setFolderPath] = useState("");
  const [template, setTemplate] = useState("php");
  const [saving, setSaving] = useState(false);

  const projects = (projectsData.projects || []).filter((p) =>
    `${p.name} ${p.path} ${p.type}`.toLowerCase().includes((query || "").toLowerCase())
  );

  async function handleBrowseProject() {
    const picked = await onPickFolder(folderPath || projectsData.webRoot);
    if (picked) {
      setFolderPath(picked);
      if (!name) {
        const parts = picked.split(/[\\/]/).filter(Boolean);
        setName(parts[parts.length - 1] || "");
      }
      setTemplate("existing");
    }
  }

  async function handleChangeWebRoot() {
    const picked = await onPickFolder(projectsData.webRoot);
    if (picked) await onSetWebRoot(picked);
  }

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const ok = await onAddProject({ name, folderPath, template });
      if (ok) {
        setName("");
        setFolderPath("");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel page-panel">
      <div className="panel-header-row">
        <div>
          <h2><Folder size={20} /> Project Manager</h2>
          <p className="subtitle">Create starter projects, scan your web root, and launch local sites in one click.</p>
        </div>
        <div className="head-actions">
          <button className="btn" onClick={onScanWebRoot}><RefreshCw size={14} /> Scan Web Root</button>
          <button className="btn" onClick={() => onOpenPath(projectsData.webRoot)}><FolderOpen size={14} /> Open Root</button>
          <button className="btn" onClick={handleChangeWebRoot}>Change Root</button>
        </div>
      </div>

      <div className="webroot-bar">
        <span>Active Web Root:</span>
        <code>{projectsData.webRoot || "Not set"}</code>
        {!projectsData.webRootExists && <span className="badge-err">Folder not found</span>}
      </div>

      <form className="form-row" onSubmit={handleCreate}>
        <input
          placeholder="Project name (e.g. demo-app)"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="input-with-btn">
          <input
            placeholder={`Folder path (blank = ${projectsData.webRoot}\\<name>)`}
            value={folderPath}
            onChange={(e) => setFolderPath(e.target.value)}
          />
          <button type="button" className="btn" onClick={handleBrowseProject}>Browse</button>
        </div>
        <select style={{ maxWidth: 165 }} value={template} onChange={(e) => setTemplate(e.target.value)}>
          <option value="php">PHP Starter</option>
          <option value="html">HTML Starter</option>
          <option value="existing">Existing Folder</option>
        </select>
        <button type="submit" className="btn primary" disabled={saving}>
          <FolderPlus size={14} /> {template === "existing" ? "Register" : "Create Project"}
        </button>
      </form>

      {projects.length === 0 ? (
        <div className="empty-state">
          <Folder size={34} />
          <b>No projects registered yet</b>
          <span>Create a new PHP/HTML starter above or click <b>Scan Web Root</b> to discover existing folders.</span>
        </div>
      ) : (
        <div className="project-grid">
          {projects.map((p) => (
            <article className="project-card" key={p.id}>
              <div className="project-card-top">
                <div>
                  <h3>{p.name}</h3>
                  <span className="type-pill">{p.type}</span>
                  {!p.exists && <span className="badge-err">Missing</span>}
                </div>
                <button
                  className="icon-ghost"
                  title="Remove from list (does not delete files)"
                  onClick={() => onRemoveProject(p.id)}
                >
                  <Trash2 size={15} />
                </button>
              </div>
              <div className="project-path" title={p.path}>{p.path}</div>
              {p.url && <div className="project-url">{p.url}</div>}
              <div className="project-actions">
                <button
                  className="btn small primary"
                  disabled={!p.url}
                  onClick={() => p.url && onOpenLocalUrl(p.url)}
                >
                  <ExternalLink size={13} /> Open Site
                </button>
                <button
                  className="btn small"
                  disabled={!p.exists}
                  onClick={() => onOpenPath(p.path)}
                >
                  <FolderOpen size={13} /> Folder
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
