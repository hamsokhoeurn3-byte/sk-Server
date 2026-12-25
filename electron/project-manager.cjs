const fs = require("fs");
const path = require("path");
const { pushLog } = require("./service-manager.cjs");

const configDir = path.join(__dirname, "../config");
const projectsPath = path.join(configDir, "projects.json");

function defaultWebRoot() {
  const candidates = ["C:\\wamp64\\www", "C:\\xampp\\htdocs", "C:\\laragon\\www"];
  for (const dir of candidates) {
    if (fs.existsSync(dir)) return dir;
  }
  return path.join(__dirname, "../projects");
}

function readProjectsStore() {
  try {
    const parsed = JSON.parse(fs.readFileSync(projectsPath, "utf8"));
    return {
      webRoot: parsed.webRoot || defaultWebRoot(),
      projects: Array.isArray(parsed.projects) ? parsed.projects : []
    };
  } catch {
    return { webRoot: defaultWebRoot(), projects: [] };
  }
}

function writeProjectsStore(store) {
  fs.mkdirSync(configDir, { recursive: true });
  fs.writeFileSync(projectsPath, JSON.stringify(store, null, 2) + "\n", "utf8");
}

function detectProjectType(folderPath) {
  if (!folderPath || !fs.existsSync(folderPath)) return "Missing";
  try {
    if (fs.existsSync(path.join(folderPath, "artisan"))) return "Laravel";
    if (fs.existsSync(path.join(folderPath, "wp-config.php")) || fs.existsSync(path.join(folderPath, "wp-config-sample.php"))) return "WordPress";
    if (fs.existsSync(path.join(folderPath, "package.json"))) return "Node / JS";
    if (fs.existsSync(path.join(folderPath, "index.php"))) return "PHP";
    if (fs.existsSync(path.join(folderPath, "index.html"))) return "HTML";
    return "Folder";
  } catch {
    return "Folder";
  }
}

function computeLocalUrl(folderPath, webRoot) {
  if (!folderPath || !webRoot) return "";
  const normFolder = path.resolve(folderPath).toLowerCase();
  const normRoot = path.resolve(webRoot).toLowerCase();
  if (normFolder.startsWith(normRoot + path.sep)) {
    const rel = path.relative(webRoot, folderPath).split(path.sep).join("/");
    return `http://localhost/${encodeURI(rel)}`;
  }
  return "";
}

function listProjects() {
  const store = readProjectsStore();
  const enriched = store.projects.map((p) => ({
    ...p,
    exists: fs.existsSync(p.path),
    type: detectProjectType(p.path),
    url: p.url || computeLocalUrl(p.path, store.webRoot)
  }));
  return {
    webRoot: store.webRoot,
    webRootExists: fs.existsSync(store.webRoot),
    projects: enriched
  };
}

function setWebRoot(newRoot) {
  const trimmed = String(newRoot || "").trim();
  if (!trimmed) return { ok: false, message: "Web root path cannot be empty." };
  const store = readProjectsStore();
  store.webRoot = trimmed;
  writeProjectsStore(store);
  pushLog("projects", "info", `Web root updated to ${trimmed}`);
  return { ok: true, message: `Web root set to ${trimmed}.`, ...listProjects() };
}

function addProject({ name, folderPath, template = "existing" }) {
  const cleanName = String(name || "").trim();
  const store = readProjectsStore();
  let targetPath = String(folderPath || "").trim();

  if (!cleanName) {
    return { ok: false, message: "Enter a project name." };
  }

  const slug = cleanName.toLowerCase().replace(/[^a-z0-9-_]+/g, "-").replace(/^-+|-+$/g, "") || "project";
  if (!targetPath) {
    targetPath = path.join(store.webRoot, slug);
  }
  targetPath = path.resolve(targetPath);

  if (template === "php" || template === "html") {
    fs.mkdirSync(targetPath, { recursive: true });
    if (template === "php") {
      const indexFile = path.join(targetPath, "index.php");
      if (!fs.existsSync(indexFile)) {
        fs.writeFileSync(
          indexFile,
          `<?php\n$appName = ${JSON.stringify(cleanName)};\n?>\n<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="utf-8" />\n  <title><?= htmlspecialchars($appName) ?> — sk-Server</title>\n  <style>body{font-family:Segoe UI,sans-serif;background:#f3f6fc;color:#14264a;padding:48px}main{max-width:640px;margin:0 auto;background:#fff;padding:32px;border-radius:14px;box-shadow:0 8px 24px #102b5514}code{background:#eef3fb;padding:2px 6px;border-radius:5px}</style>\n</head>\n<body>\n  <main>\n    <h1><?= htmlspecialchars($appName) ?></h1>\n    <p>Running on <strong>sk-Server 2.0</strong> with PHP <code><?= PHP_VERSION ?></code>.</p>\n  </main>\n</body>\n</html>\n`,
          "utf8"
        );
      }
    } else if (template === "html") {
      const indexFile = path.join(targetPath, "index.html");
      if (!fs.existsSync(indexFile)) {
        fs.writeFileSync(
          indexFile,
          `<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="utf-8" />\n  <title>${cleanName.replace(/</g, "&lt;")} — sk-Server</title>\n  <style>body{font-family:Segoe UI,sans-serif;background:#f3f6fc;color:#14264a;padding:48px}main{max-width:640px;margin:0 auto;background:#fff;padding:32px;border-radius:14px;box-shadow:0 8px 24px #102b5514}</style>\n</head>\n<body>\n  <main>\n    <h1>${cleanName.replace(/</g, "&lt;")}</h1>\n    <p>Static starter created by <strong>sk-Server 2.0</strong>.</p>\n  </main>\n</body>\n</html>\n`,
          "utf8"
        );
      }
    }
  } else if (!fs.existsSync(targetPath)) {
    return { ok: false, message: `Folder does not exist: ${targetPath}. Choose PHP/HTML starter to create it.` };
  }

  const duplicate = store.projects.find((p) => path.resolve(p.path).toLowerCase() === targetPath.toLowerCase());
  if (duplicate) {
    return { ok: false, message: `Project already registered at ${targetPath}.` };
  }

  const project = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    path: targetPath,
    url: computeLocalUrl(targetPath, store.webRoot),
    createdAt: new Date().toISOString()
  };

  store.projects.unshift(project);
  writeProjectsStore(store);
  pushLog("projects", "info", `Added project "${cleanName}" (${targetPath}).`);
  return { ok: true, message: `Project "${cleanName}" added.`, ...listProjects() };
}

function removeProject(id) {
  const store = readProjectsStore();
  const target = store.projects.find((p) => p.id === id);
  if (!target) return { ok: false, message: "Project not found." };
  store.projects = store.projects.filter((p) => p.id !== id);
  writeProjectsStore(store);
  pushLog("projects", "info", `Removed project "${target.name}" from list (files untouched).`);
  return { ok: true, message: `Removed "${target.name}" from sk-Server.`, ...listProjects() };
}

function scanWebRoot() {
  const store = readProjectsStore();
  if (!fs.existsSync(store.webRoot)) {
    return { ok: false, message: `Web root not found: ${store.webRoot}` };
  }
  const ignored = new Set(["wamplangues", "wampthemes", "dashboard", "img", "xampp", "node_modules"]);
  let added = 0;

  try {
    const entries = fs.readdirSync(store.webRoot, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith(".") || ignored.has(entry.name.toLowerCase())) continue;
      const fullPath = path.resolve(path.join(store.webRoot, entry.name));
      const existsInStore = store.projects.some((p) => path.resolve(p.path).toLowerCase() === fullPath.toLowerCase());
      if (!existsInStore) {
        store.projects.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: entry.name,
          path: fullPath,
          url: computeLocalUrl(fullPath, store.webRoot),
          createdAt: new Date().toISOString()
        });
        added++;
      }
    }
    if (added > 0) writeProjectsStore(store);
    const msg = added > 0 ? `Found and added ${added} project folder(s) from ${store.webRoot}.` : `No new project folders found in ${store.webRoot}.`;
    pushLog("projects", "info", msg);
    return { ok: true, message: msg, ...listProjects() };
  } catch (err) {
    return { ok: false, message: `Scan failed: ${err.message}` };
  }
}

module.exports = {
  projectsPath,
  listProjects,
  setWebRoot,
  addProject,
  removeProject,
  scanWebRoot
};
