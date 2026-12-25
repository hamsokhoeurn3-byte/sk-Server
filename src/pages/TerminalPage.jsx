import React, { useRef, useState } from "react";
import { ExternalLink, Play, Terminal as TerminalIcon, Trash2 } from "lucide-react";

const QUICK_CMDS = ["status", "ports", "php -v", "php -m", "httpd -v", "mysql --version", "node -v", "projects", "sysinfo", "help"];

export default function TerminalPage({ onRunCommand, onOpenExternalShell }) {
  const [input, setInput] = useState("");
  const [running, setRunning] = useState(false);
  const [history, setHistory] = useState([]);
  const [histIdx, setHistIdx] = useState(-1);
  const [entries, setEntries] = useState([
    {
      cmd: null,
      output: "sk-Server 2.0 — Safe Developer Console\nType 'help' or click a quick command below. For a full shell, click 'Open PowerShell'.",
      ok: true
    }
  ]);
  const outputRef = useRef(null);

  async function execute(cmdText) {
    const trimmed = String(cmdText || "").trim();
    if (!trimmed) return;
    if (trimmed.toLowerCase() === "clear") {
      setEntries([]);
      setInput("");
      return;
    }

    setHistory((prev) => [trimmed, ...prev.slice(0, 30)]);
    setHistIdx(-1);
    setInput("");
    setRunning(true);
    try {
      const res = await onRunCommand(trimmed);
      setEntries((prev) => [...prev, { cmd: trimmed, output: res.output || "", ok: res.ok }]);
      setTimeout(() => {
        if (outputRef.current) outputRef.current.scrollTop = outputRef.current.scrollHeight;
      }, 20);
    } finally {
      setRunning(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === "ArrowUp" && history.length) {
      e.preventDefault();
      const next = Math.min(histIdx + 1, history.length - 1);
      setHistIdx(next);
      setInput(history[next]);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (histIdx <= 0) {
        setHistIdx(-1);
        setInput("");
      } else {
        const next = histIdx - 1;
        setHistIdx(next);
        setInput(history[next]);
      }
    }
  }

  return (
    <section className="panel page-panel">
      <div className="panel-header-row">
        <div>
          <h2><TerminalIcon size={20} /> Developer Console</h2>
          <p className="subtitle">Run safe allow-listed diagnostic commands without exposing an arbitrary shell endpoint.</p>
        </div>
        <div className="head-actions">
          <button className="btn" onClick={() => setEntries([])}><Trash2 size={14} /> Clear</button>
          <button className="btn primary" onClick={onOpenExternalShell}><ExternalLink size={14} /> Open PowerShell</button>
        </div>
      </div>

      <div className="cmd-chips">
        {QUICK_CMDS.map((cmd) => (
          <button key={cmd} className="chip-btn" disabled={running} onClick={() => execute(cmd)}>
            {cmd}
          </button>
        ))}
      </div>

      <div className="terminal-box interactive" ref={outputRef}>
        {entries.map((entry, idx) => (
          <div key={idx} className="term-block">
            {entry.cmd && <div className="term-cmd">$ {entry.cmd}</div>}
            <pre className={`term-out ${entry.ok ? "" : "err"}`}>{entry.output}</pre>
          </div>
        ))}
      </div>

      <form
        className="form-row compact"
        style={{ marginTop: 12 }}
        onSubmit={(e) => {
          e.preventDefault();
          execute(input);
        }}
      >
        <input
          placeholder="Enter command (e.g. status, ports, php -v, help)..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <button type="submit" className="btn primary" disabled={running || !input.trim()}>
          <Play size={14} /> Run
        </button>
      </form>
    </section>
  );
}
