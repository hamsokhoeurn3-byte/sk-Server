const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { readConfig, checkPortOpen, pushLog } = require("./service-manager.cjs");

function resolveMysqlClient() {
  const cfg = readConfig().mysql;
  if (cfg?.executable) {
    const candidate = path.join(path.dirname(cfg.executable), "mysql.exe");
    if (fs.existsSync(candidate)) return candidate;
  }
  const wampMysqlRoot = "C:\\wamp64\\bin\\mysql";
  if (fs.existsSync(wampMysqlRoot)) {
    const dirs = fs.readdirSync(wampMysqlRoot).sort().reverse();
    for (const d of dirs) {
      const exe = path.join(wampMysqlRoot, d, "bin", "mysql.exe");
      if (fs.existsSync(exe)) return exe;
    }
  }
  if (fs.existsSync("C:\\xampp\\mysql\\bin\\mysql.exe")) return "C:\\xampp\\mysql\\bin\\mysql.exe";
  return null;
}

function runMysqlQuery({ host = "127.0.0.1", port = 3306, user = "root", password = "", sql }) {
  return new Promise((resolve) => {
    const client = resolveMysqlClient();
    if (!client) {
      return resolve({ ok: false, message: "MySQL CLI client (mysql.exe) not found. Configure MySQL first." });
    }
    const cleanHost = String(host || "127.0.0.1").trim();
    const cleanPort = String(Number(port) || 3306);
    const cleanUser = String(user || "root").trim();

    const env = { ...process.env };
    if (password) env.MYSQL_PWD = String(password);
    else delete env.MYSQL_PWD;

    const child = spawn(
      client,
      ["-h", cleanHost, "-P", cleanPort, "-u", cleanUser, "--batch", "--skip-column-names", "-e", sql],
      { windowsHide: true, shell: false, env }
    );

    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill();
      resolve({ ok: false, message: "MySQL query timed out after 5 seconds." });
    }, 5000);

    child.stdout.on("data", (d) => (stdout += d.toString("utf8")));
    child.stderr.on("data", (d) => (stderr += d.toString("utf8")));
    child.once("error", (err) => {
      clearTimeout(timer);
      resolve({ ok: false, message: err.message });
    });
    child.once("close", (code) => {
      clearTimeout(timer);
      if (code === 0) {
        const lines = stdout.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        resolve({ ok: true, lines });
      } else {
        const errMsg = stderr.split(/\r?\n/).filter((l) => l && !l.includes("Using a password")).join(" ").trim() || `MySQL exited with code ${code}`;
        resolve({ ok: false, message: errMsg });
      }
    });
  });
}

async function getDatabaseStatus() {
  const cfg = readConfig();
  const engines = [
    { id: "mysql", name: "MySQL", port: Number(cfg.mysql?.port || 3306), version: cfg.mysql?.version || "Not configured", cliAvailable: Boolean(resolveMysqlClient()) },
    { id: "postgresql", name: "PostgreSQL", port: Number(cfg.postgresql?.port || 5432), version: cfg.postgresql?.version || "Not configured", cliAvailable: Boolean(cfg.postgresql?.executable && fs.existsSync(path.join(path.dirname(cfg.postgresql.executable), "psql.exe"))) },
    { id: "mongodb", name: "MongoDB", port: Number(cfg.mongodb?.port || 27017), version: cfg.mongodb?.version || "Not configured", cliAvailable: false }
  ];

  const results = await Promise.all(
    engines.map(async (eng) => {
      const probe = await checkPortOpen(eng.port);
      return { ...eng, online: probe.open, latencyMs: probe.latencyMs };
    })
  );
  return results;
}

async function testConnection({ engine = "mysql", host = "127.0.0.1", port }) {
  const cfg = readConfig();
  const targetPort = Number(port || cfg[engine]?.port || (engine === "mysql" ? 3306 : engine === "postgresql" ? 5432 : 27017));
  const probe = await checkPortOpen(targetPort, host, 800);
  const msg = probe.open
    ? `${engine.toUpperCase()} is reachable at ${host}:${targetPort} (${probe.latencyMs} ms).`
    : `Cannot reach ${engine.toUpperCase()} at ${host}:${targetPort}. Ensure the service is running.`;
  pushLog("database", probe.open ? "info" : "warn", msg);
  return { ok: probe.open, latencyMs: probe.latencyMs, message: msg };
}

async function listMysqlDatabases({ host = "127.0.0.1", port = 3306, user = "root", password = "" }) {
  const res = await runMysqlQuery({ host, port, user, password, sql: "SHOW DATABASES;" });
  if (!res.ok) {
    pushLog("database", "error", `MySQL list failed: ${res.message}`);
    return res;
  }
  pushLog("database", "info", `Connected to MySQL (${user}@${host}:${port}): ${res.lines.length} databases found.`);
  return { ok: true, databases: res.lines, message: `Loaded ${res.lines.length} MySQL database(s).` };
}

async function createMysqlDatabase({ host = "127.0.0.1", port = 3306, user = "root", password = "", dbName }) {
  const cleanName = String(dbName || "").trim();
  if (!/^[a-zA-Z0-9_]{1,64}$/.test(cleanName)) {
    return { ok: false, message: "Database name must use only letters, numbers, and underscores (1-64 chars)." };
  }
  const res = await runMysqlQuery({
    host,
    port,
    user,
    password,
    sql: `CREATE DATABASE IF NOT EXISTS \`${cleanName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
  });
  if (!res.ok) {
    pushLog("database", "error", `Create database "${cleanName}" failed: ${res.message}`);
    return res;
  }
  pushLog("database", "info", `Created MySQL database "${cleanName}".`);
  const list = await listMysqlDatabases({ host, port, user, password });
  return {
    ok: true,
    databases: list.ok ? list.databases : undefined,
    message: `Database "${cleanName}" created.`
  };
}

module.exports = {
  getDatabaseStatus,
  testConnection,
  listMysqlDatabases,
  createMysqlDatabase
};
