const os = require("os");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { readConfig, getServices, checkPortOpen, pushLog } = require("./service-manager.cjs");
const { listProjects } = require("./project-manager.cjs");

function getSystemInfo() {
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = totalMem - freeMem;
  return {
    hostname: os.hostname(),
    platform: `${os.type()} ${os.release()} (${os.arch()})`,
    cpus: os.cpus().length,
    memoryUsedGb: (usedMem / 1024 ** 3).toFixed(1),
    memoryTotalGb: (totalMem / 1024 ** 3).toFixed(1),
    memoryPercent: Math.round((usedMem / totalMem) * 100),
    nodeVersion: process.versions.node,
    electronVersion: process.versions.electron,
    chromeVersion: process.versions.chrome,
    configPath: path.join(__dirname, "../config/services.json"),
    projectsPath: path.join(__dirname, "../config/projects.json")
  };
}

function runBinary(exe, args) {
  return new Promise((resolve) => {
    const child = spawn(exe, args, { windowsHide: true, shell: false });
    let out = "";
    const timer = setTimeout(() => {
      child.kill();
      resolve(out + "\n[Timed out after 5s]");
    }, 5000);
    child.stdout.on("data", (d) => (out += d.toString("utf8")));
    child.stderr.on("data", (d) => (out += d.toString("utf8")));
    child.once("error", (err) => {
      clearTimeout(timer);
      resolve(`Error: ${err.message}`);
    });
    child.once("close", () => {
      clearTimeout(timer);
      resolve(out.trim() || "(no output)");
    });
  });
}

function resolvePhpCli() {
  const cfg = readConfig().php;
  if (cfg?.executable) {
    const cli = path.join(path.dirname(cfg.executable), "php.exe");
    if (fs.existsSync(cli)) return cli;
  }
  return "php";
}

async function runConsoleCommand(rawInput) {
  const cmd = String(rawInput || "").trim().toLowerCase();
  if (!cmd) return { ok: true, output: "" };

  pushLog("terminal", "info", `$ ${cmd}`);

  if (cmd === "help") {
    return {
      ok: true,
      output: [
        "Available safe developer commands:",
        "  status           Show all services, ports, and live status",
        "  ports            Probe service ports on 127.0.0.1",
        "  projects         List registered projects and web root",
        "  php -v           Show configured PHP version",
        "  php -m           List loaded PHP extensions",
        "  httpd -v         Show configured Apache version",
        "  mysql --version  Show configured MySQL version",
        "  node -v          Show Node.js & Electron runtime versions",
        "  sysinfo          Show machine CPU, RAM, and OS info",
        "  clear            Clear console output"
      ].join("\n")
    };
  }

  if (cmd === "status") {
    const services = await getServices();
    return {
      ok: true,
      output: services
        .map((s) => `${s.name.padEnd(12)} | ${s.status.toUpperCase().padEnd(9)} | port ${String(s.port).padEnd(5)} | ${s.version}`)
        .join("\n")
    };
  }

  if (cmd === "ports") {
    const services = await getServices();
    const rows = await Promise.all(
      services.map(async (s) => {
        const p = await checkPortOpen(s.port);
        return `127.0.0.1:${String(s.port).padEnd(6)} (${s.name.padEnd(10)}) -> ${p.open ? `OPEN (${p.latencyMs} ms)` : "CLOSED"}`;
      })
    );
    return { ok: true, output: rows.join("\n") };
  }

  if (cmd === "projects") {
    const data = listProjects();
    if (!data.projects.length) {
      return { ok: true, output: `Web root: ${data.webRoot}\nNo projects registered yet.` };
    }
    return {
      ok: true,
      output:
        `Web root: ${data.webRoot}\n` +
        data.projects.map((p) => `- ${p.name} [${p.type}] -> ${p.path}${p.url ? ` (${p.url})` : ""}`).join("\n")
    };
  }

  if (cmd === "php -v" || cmd === "php -m") {
    const flag = cmd.split(" ")[1];
    return { ok: true, output: await runBinary(resolvePhpCli(), [flag]) };
  }

  if (cmd === "httpd -v") {
    const exe = readConfig().apache?.executable;
    if (!exe || !fs.existsSync(exe)) return { ok: false, output: "Apache executable is not configured." };
    return { ok: true, output: await runBinary(exe, ["-v"]) };
  }

  if (cmd === "mysql --version") {
    const exe = readConfig().mysql?.executable;
    if (!exe || !fs.existsSync(exe)) return { ok: false, output: "MySQL executable is not configured." };
    return { ok: true, output: await runBinary(exe, ["--version"]) };
  }

  if (cmd === "node -v") {
    return {
      ok: true,
      output: `Node.js v${process.versions.node}\nElectron v${process.versions.electron}\nChromium v${process.versions.chrome}`
    };
  }

  if (cmd === "sysinfo") {
    const s = getSystemInfo();
    return {
      ok: true,
      output: `Host: ${s.hostname}\nOS: ${s.platform}\nCPU: ${s.cpus} cores\nRAM: ${s.memoryUsedGb} / ${s.memoryTotalGb} GB (${s.memoryPercent}%)`
    };
  }

  return {
    ok: false,
    output: `Command not in allow-list: "${rawInput}". Type "help" for supported commands, or click "Open PowerShell" for a full system shell.`
  };
}

function openExternalShell(targetDir) {
  const cwd = targetDir && fs.existsSync(targetDir) ? targetDir : listProjects().webRoot;
  const safeCwd = fs.existsSync(cwd) ? cwd : os.homedir();
  const child = spawn("cmd.exe", ["/c", "start", "powershell.exe", "-NoExit"], {
    cwd: safeCwd,
    detached: true,
    stdio: "ignore",
    shell: false
  });
  child.unref();
  pushLog("terminal", "info", `Opened external PowerShell window in ${safeCwd}.`);
  return { ok: true, message: `Opened PowerShell in ${safeCwd}.` };
}

module.exports = {
  getSystemInfo,
  runConsoleCommand,
  openExternalShell
};
