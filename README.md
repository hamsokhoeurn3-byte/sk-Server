# sk-Server 2.0

A Windows desktop local development control panel built with Electron, React, Vite, and Node.js.

## Requirements
- Windows 10 or 11
- Node.js LTS
- Local server runtimes (WAMP64, XAMPP, Laragon, or standalone Apache / PHP / MySQL / MongoDB / PostgreSQL)

## Install and run
```bash
npm install
npm run dev
```

## Build Windows installer
```bash
npm run dist
```
The installer will be created in `release/`.

## Features
- **Dashboard & Service Manager**: Live TCP port probing (distinguishes managed processes vs. externally running services), Start / Stop / Restart, Start All / Stop Managed, PID & latency readout, and automatic 5-second refresh.
- **Project Manager**: Persistent project registry (`config/projects.json`), active Web Root management, web root folder scanner, PHP/HTML starter scaffolding, native Windows folder picker, and one-click Open Site / Open Folder actions.
- **Database Manager**: Live port health checks for MySQL, PostgreSQL, and MongoDB, plus interactive MySQL database listing and creation (with session-only in-memory credentials) and phpMyAdmin shortcut.
- **Runtime Configuration**: Interactive editor for `config/services.json` with Auto-Detect for common Windows installs, native file/folder pickers, and installed PHP version switcher.
- **Application Logs & Activity Bell**: Structured, filterable, searchable logs capturing service output and system actions, plus a live notification banner and topbar activity popover.
- **Developer Console**: Interactive allow-listed diagnostic console (`status`, `ports`, `php -v`, `php -m`, `httpd -v`, `mysql --version`, `projects`, `sysinfo`) plus an external PowerShell launcher.
- **Diagnostics & About**: Live Electron, Node, Chromium, OS, CPU, and RAM diagnostics.

## Security
- Renderer has no Node.js integration (`nodeIntegration: false`).
- Context isolation and sandbox are enabled.
- Renderer communicates strictly through the narrow `window.skServer` preload IPC API.
- No arbitrary shell command endpoint is exposed in the renderer.
- Database passwords are never stored in configuration files.
- Localhost URL opener enforces a `localhost` / `127.0.0.1` allow-list.
