const fs = require("fs");
const path = require("path");
const net = require("net");
const { spawn } = require("child_process");

const configDir = path.join(__dirname, "../config");
const configPath = path.join(configDir, "services.json");
const running = new Map(); // id -> { child, pid, startedAt }
const eventLogs = [];

const defaults = [
  { id: "apache", name: "Apache 2", version: "Not configured", port: 80, icon: "A" },
  { id: "php", name: "PHP", version: "Not configured", port: 9000, icon: "php" },
  { id: "mysql", name: "MySQL", version: "Not configured", port: 3306, icon: "My" },
  { id: "mongodb", name: "MongoDB", version: "Not configured", port: 27017, icon: "M" },
  { id: "postgresql", name: "PostgreSQL", version: "Not configured", port: 5432, icon: "Pg" }
];

function pushLog(source, level, message) {
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    time: new Date().toLocaleTimeString(),
    source,
    level,
    message: String(message).trim()
  };
  if (!entry.message) return entry;
  eventLogs.unshift(entry);
  if (eventLogs.length > 250) eventLogs.length = 250;
  return entry;
}

pushLog("system", "info", "sk-Server service manager initialized.");

function getLogs() {
  return [...eventLogs];
}

function clearLogs() {
  eventLogs.length = 0;
  pushLog("system", "info", "Logs cleared.");
  return { ok: true };
}

function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(configPath, "utf8"));
  } catch {
    return {};
  }
}

function saveConfig(nextServices) {
  const existing = readConfig();
  const output = {
    _instructions:
      existing._instructions ||
      "Configure only after installing each runtime. Use absolute executable paths."
  };

  for (const def of defaults) {
    const incoming = nextServices?.[def.id] || existing[def.id] || {};
    const rawArgs = Array.isArray(incoming.args)
      ? incoming.args
      : typeof incoming.args === "string"
        ? incoming.args.trim()
          ? incoming.args.match(/(?:[^\s"]+|"[^"]*")+/g)?.map((s) => s.replace(/^"|"$/g, "")) || []
          : []
        : [];
    const portNum = Number(incoming.port);
    output[def.id] = {
      executable: String(incoming.executable || "").trim(),
      args: rawArgs,
      cwd: String(incoming.cwd || "").trim(),
      version: String(incoming.version || "").trim(),
      port: Number.isFinite(portNum) && portNum > 0 && portNum <= 65535 ? portNum : def.port
    };
  }

  fs.mkdirSync(configDir, { recursive: true });
  fs.writeFileSync(configPath, JSON.stringify(output, null, 2) + "\n", "utf8");
  pushLog("config", "info", "Saved runtime configuration to config/services.json.");
  return { ok: true, config: output };
}

function checkPortOpen(port, host = "127.0.0.1", timeoutMs = 250) {
  return new Promise((resolve) => {
    if (!port || port <= 0) return resolve({ open: false, latencyMs: null });
    const start = Date.now();
    const socket = new net.Socket();
    let settled = false;

    const finish = (open) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve({ open, latencyMs: open ? Date.now() - start : null });
    };

    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));
    socket.connect(port, host);
  });
}

async function getServices() {
  const config = readConfig();
  const list = await Promise.all(
    defaults.map(async (service) => {
      const item = config[service.id] || {};
      const managed = running.get(service.id);
      const port = Number(item.port || service.port);
      const portProbe = await checkPortOpen(port);
      const configured = Boolean(item.executable);
      const executableExists = configured ? fs.existsSync(item.executable) : false;

      let status = "stopped";
      let managedByApp = false;
      if (managed) {
        status = "running";
        managedByApp = true;
      } else if (portProbe.open) {
        status = "external";
      }

      return {
        ...service,
        version: item.version || service.version,
        port,
        executable: item.executable || "",
        args: Array.isArray(item.args) ? item.args : [],
        cwd: item.cwd || "",
        configured,
        executableExists,
        status,
        managedByApp,
        portOpen: portProbe.open,
        latencyMs: portProbe.latencyMs,
        pid: managed ? managed.pid : null,
        startedAt: managed ? managed.startedAt : null
      };
    })
  );
  return list;
}

async function startService(id) {
  const service = defaults.find((item) => item.id === id);
  if (!service) throw new Error("Unknown service.");
  if (running.has(id)) {
    return { ok: true, message: `${service.name} is already running under sk-Server.` };
  }

  const config = readConfig()[id];
  if (!config || !config.executable) {
    const msg = `${service.name} is not configured yet. Set its executable path in Configuration.`;
    pushLog(id, "warn", msg);
    return { ok: false, message: msg };
  }
  if (!fs.existsSync(config.executable)) {
    const msg = `Executable not found: ${config.executable}`;
    pushLog(id, "error", msg);
    return { ok: false, message: msg };
  }

  const port = Number(config.port || service.port);
  const probe = await checkPortOpen(port);
  if (probe.open) {
    const msg = `${service.name} port ${port} is already in use by an external process (e.g. WAMP Windows service).`;
    pushLog(id, "warn", msg);
    return { ok: false, message: msg };
  }

  const args = Array.isArray(config.args) ? config.args : [];
  const cwd = config.cwd && fs.existsSync(config.cwd) ? config.cwd : path.dirname(config.executable);

  const child = spawn(config.executable, args, {
    cwd,
    windowsHide: true,
    shell: false,
    stdio: ["ignore", "pipe", "pipe"]
  });

  const info = { child, pid: child.pid || null, startedAt: new Date().toISOString() };
  running.set(id, info);

  child.stdout?.on("data", (chunk) => {
    const lines = chunk.toString("utf8").split(/\r?\n/).filter(Boolean);
    lines.slice(0, 5).forEach((line) => pushLog(id, "info", line));
  });
  child.stderr?.on("data", (chunk) => {
    const lines = chunk.toString("utf8").split(/\r?\n/).filter(Boolean);
    lines.slice(0, 5).forEach((line) => pushLog(id, "warn", line));
  });

  child.once("exit", (code, signal) => {
    running.delete(id);
    pushLog(id, code && code !== 0 ? "warn" : "info", `${service.name} exited (code=${code ?? "null"}, signal=${signal ?? "none"}).`);
  });
  child.once("error", (err) => {
    running.delete(id);
    pushLog(id, "error", `${service.name} error: ${err.message}`);
  });

  const msg = `${service.name} started (PID ${child.pid ?? "pending"}).`;
  pushLog(id, "info", msg);
  return { ok: true, message: msg };
}

function stopService(id) {
  const service = defaults.find((item) => item.id === id);
  const entry = running.get(id);
  if (!entry) {
    const msg = "This service is not running under sk-Server.";
    pushLog(id, "warn", msg);
    return { ok: false, message: msg };
  }
  try {
    entry.child.kill();
  } catch {
    // ignore
  }
  running.delete(id);
  const msg = `${service ? service.name : id} stopped.`;
  pushLog(id, "info", msg);
  return { ok: true, message: msg };
}

async function restartService(id) {
  if (running.has(id)) {
    stopService(id);
    await new Promise((r) => setTimeout(r, 300));
  }
  return startService(id);
}

async function startAllServices() {
  const services = await getServices();
  const messages = [];
  for (const s of services) {
    if (s.configured && s.status === "stopped") {
      const res = await startService(s.id);
      messages.push(res.message);
    }
  }
  if (!messages.length) {
    return { ok: true, message: "All configured services are already running or listening." };
  }
  return { ok: true, message: messages.join(" | ") };
}

function stopAllServices() {
  const ids = [...running.keys()];
  if (!ids.length) {
    return { ok: true, message: "No services are currently managed by sk-Server." };
  }
  for (const id of ids) stopService(id);
  return { ok: true, message: `Stopped ${ids.length} managed service(s).` };
}

function listInstalledPhpVersions() {
  const versions = [];
  const roots = ["C:\\wamp64\\bin\\php", "C:\\laragon\\bin\\php"];
  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    try {
      const dirs = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory());
      for (const dir of dirs) {
        const cgi = path.join(root, dir.name, "php-cgi.exe");
        const cli = path.join(root, dir.name, "php.exe");
        if (fs.existsSync(cgi)) {
          const ver = dir.name.replace(/^php/i, "");
          versions.push({
            version: ver,
            dir: path.join(root, dir.name),
            cgi,
            cli: fs.existsSync(cli) ? cli : cgi
          });
        }
      }
    } catch {
      // ignore permission errors
    }
  }
  if (fs.existsSync("C:\\xampp\\php\\php-cgi.exe")) {
    versions.push({
      version: "XAMPP PHP",
      dir: "C:\\xampp\\php",
      cgi: "C:\\xampp\\php\\php-cgi.exe",
      cli: "C:\\xampp\\php\\php.exe"
    });
  }
  return versions.sort((a, b) => b.version.localeCompare(a.version, undefined, { numeric: true }));
}

function detectRuntimes() {
  const detected = {};

  // Apache
  const wampApacheRoot = "C:\\wamp64\\bin\\apache";
  if (fs.existsSync(wampApacheRoot)) {
    const dirs = fs.readdirSync(wampApacheRoot).filter((d) => d.toLowerCase().startsWith("apache")).sort().reverse();
    for (const d of dirs) {
      const exe = path.join(wampApacheRoot, d, "bin", "httpd.exe");
      if (fs.existsSync(exe)) {
        detected.apache = {
          executable: exe,
          args: [],
          cwd: path.join(wampApacheRoot, d),
          version: d.replace(/^apache/i, ""),
          port: 80
        };
        break;
      }
    }
  } else if (fs.existsSync("C:\\xampp\\apache\\bin\\httpd.exe")) {
    detected.apache = {
      executable: "C:\\xampp\\apache\\bin\\httpd.exe",
      args: [],
      cwd: "C:\\xampp\\apache",
      version: "2.4 (XAMPP)",
      port: 80
    };
  }

  // PHP
  const phps = listInstalledPhpVersions();
  if (phps.length) {
    const preferred = phps.find((p) => p.version.startsWith("8.3")) || phps[0];
    detected.php = {
      executable: preferred.cgi,
      args: ["-b", "127.0.0.1:9000"],
      cwd: preferred.dir,
      version: preferred.version,
      port: 9000
    };
  }

  // MySQL
  const wampMysqlRoot = "C:\\wamp64\\bin\\mysql";
  if (fs.existsSync(wampMysqlRoot)) {
    const dirs = fs.readdirSync(wampMysqlRoot).filter((d) => d.toLowerCase().startsWith("mysql")).sort().reverse();
    for (const d of dirs) {
      const base = path.join(wampMysqlRoot, d);
      const exe = path.join(base, "bin", "mysqld.exe");
      if (fs.existsSync(exe)) {
        const ini = path.join(base, "my.ini");
        detected.mysql = {
          executable: exe,
          args: fs.existsSync(ini) ? [`--defaults-file=${ini}`, "--console"] : ["--console"],
          cwd: base,
          version: d.replace(/^mysql/i, ""),
          port: 3306
        };
        break;
      }
    }
  } else if (fs.existsSync("C:\\xampp\\mysql\\bin\\mysqld.exe")) {
    detected.mysql = {
      executable: "C:\\xampp\\mysql\\bin\\mysqld.exe",
      args: ["--defaults-file=C:\\xampp\\mysql\\bin\\my.ini", "--console"],
      cwd: "C:\\xampp\\mysql",
      version: "XAMPP",
      port: 3306
    };
  }

  // MongoDB
  const mongoRoot = "C:\\Program Files\\MongoDB\\Server";
  if (fs.existsSync(mongoRoot)) {
    const dirs = fs.readdirSync(mongoRoot).sort().reverse();
    for (const d of dirs) {
      const exe = path.join(mongoRoot, d, "bin", "mongod.exe");
      if (fs.existsSync(exe)) {
        detected.mongodb = {
          executable: exe,
          args: [],
          cwd: path.join(mongoRoot, d, "bin"),
          version: d,
          port: 27017
        };
        break;
      }
    }
  }

  // PostgreSQL
  const pgRoot = "C:\\Program Files\\PostgreSQL";
  if (fs.existsSync(pgRoot)) {
    const dirs = fs.readdirSync(pgRoot).sort().reverse();
    for (const d of dirs) {
      const exe = path.join(pgRoot, d, "bin", "postgres.exe");
      if (fs.existsSync(exe)) {
        detected.postgresql = {
          executable: exe,
          args: ["-D", path.join(pgRoot, d, "data")],
          cwd: path.join(pgRoot, d, "bin"),
          version: d,
          port: 5432
        };
        break;
      }
    }
  }

  pushLog("config", "info", `Auto-detected ${Object.keys(detected).length} runtime(s): ${Object.keys(detected).join(", ") || "none"}.`);
  return { detected, phpVersions: phps };
}

module.exports = {
  configPath,
  defaults,
  readConfig,
  saveConfig,
  getServices,
  startService,
  stopService,
  restartService,
  startAllServices,
  stopAllServices,
  checkPortOpen,
  detectRuntimes,
  listInstalledPhpVersions,
  pushLog,
  getLogs,
  clearLogs
};
