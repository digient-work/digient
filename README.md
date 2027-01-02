# Digient Works

**English** | [简体中文](./README.zh-CN.md) | [Documentation index](./docs/INDEX.md)

**Digient Desktop** is the macOS, Windows and Linux app. **Digient Web** provides the browser interface and server. Both are built on [pi](https://github.com/earendil-works/pi). The server package is `digient`, with the commands `digient` and `dg`.

Desktop and Web versions start at 1.0.0 and advance independently. The desktop installer bundles a Digient Web server. Deploy Digient Web privately from source or [public GHCR images](./docs/ghcr-deployment.zh-CN.md). See [versioning and deployment](./docs/release.md).

## Features

- Browse and resume past Pi sessions by project, without digging through terminal history or `.jsonl` files. The sidebar also has a Chats section for conversations outside any project.
- Talk to the agent in real time in a desktop window or the browser, with thinking, tool calls, context usage, cost, and compaction state all visible.
- Continue from any earlier message as a branch, or fork the conversation into an independent session.
- Manage models, OAuth/API keys, custom model configuration, skills, plugins, MCP servers, and agents.
- Switch Git worktrees from the sidebar, browse project files, and open a workspace terminal.
- Scheduled tasks: run a saved prompt in a new session on a schedule (hourly, daily, weekly, a custom cron expression, or once). They run while the app is open, even with its window hidden, default to read-only tools, catch up once after a sleep, and notify you when a run succeeds or fails.
- Preview source code, diffs, Markdown, images, audio, PDF, and DOCX files, and review artifacts plus inline HTML/SVG previews from the conversation.
- Connect Digient Desktop to a remote Digient Web workspace.
- [Customize appearance and interface icons](./docs/appearance.zh-CN.md): frosted glass, visual effects, separate GNOME icon themes for light and dark mode, a resizable composer, and saved phrases.
- Dark mode, automatic session naming, a completion sound, and restored run state. The interface is available in English, Simplified Chinese, and Traditional Chinese.

![Digient Desktop light mode](./docs/screenshots/pi-agent-light.webp)

![Digient Desktop dark mode](./docs/screenshots/pi-agent-dark.webp)

**[Deployment guide](./docs/deployment.md) · [Operations handbook](./docs/operations.md) · [Desktop releases](./docs/desktop-updates.md) · [Appearance](./docs/appearance.zh-CN.md)**

Repository: [digient-work/digient](https://github.com/digient-work/digient)

## Installation And Usage

### Install The Desktop App

Download an installer from [GitHub Releases](https://github.com/digient-work/digient/releases), build from source with the [desktop guide](./docs/desktop.zh-CN.md), or use Homebrew on macOS.

- Mac: download the `aarch64.dmg` on Apple Silicon, open it, and drag the app into `Applications`.
- Mac with [Homebrew](https://brew.sh): install from this repository's tap. The tap is added from the repo URL, so the first command is needed once:

  ```bash
  brew tap digient-work/digient https://github.com/digient-work/digient
  brew install --cask digient-work/digient/digient
  ```

  `brew upgrade --cask digient` upgrades the installed app. Use `brew info --cask digient`. `brew uninstall --cask --zap digient` removes the app and its window state but never `~/.pi`, which the pi CLI shares.
- Linux x64: download the `.deb` package and install it with your distribution's package manager.

- Windows x64: download the installer whose name ends in `x64-setup.exe` and run it. The installer pulls in Microsoft WebView2 when it is missing.

Official releases support Macs (Apple Silicon) running macOS 11 or later, Windows 10/11 x64, and Linux x64 distributions with WebKitGTK 4.1 and GTK 3. The desktop package bundles the Next.js server, the Node.js runtime, and the current Pi SDK, so the local server starts with the app — no separate terminal, Node.js installation, or manually started web server is required.

> Installing Digient Desktop gives you the agent inside the app, but it does not install a global `pi` command. If you also want the Pi CLI in your terminal, install it separately by following the [pi project](https://github.com/earendil-works/pi) instructions.

> **macOS blocks the first launch**: the macOS build is not yet signed with an Apple Developer ID or notarized, so Gatekeeper may say the developer cannot be verified or that the app "is damaged and can't be opened" (Homebrew installs included). Click "Open Anyway" in System Settings › Privacy & Security, or run:
>
> ```bash
> xattr -dr com.apple.quarantine "/Applications/Digient Desktop.app"
> ```

Before signed auto-updates can be used for the first time, an older build without the updater has to be replaced by manually installing a signed one. Upgrades then happen from Settings.

### Deploy Digient Web

Digient Web is for private deployment. The root package stays `private: true` and is not published to npm. On a Linux x86-64 host you can [use the public GHCR images](./docs/ghcr-deployment.zh-CN.md), or follow the [deployment guide](./docs/deployment.md) to build from source or Compose. A single instance is for one trusted user. When each person needs separate credentials, sessions, and a workspace, use [tenant deployment](./docs/tenant-deployment.md). Digient Desktop can then [connect to those instances as remote workspaces](./docs/remote-workspaces.md).

### Use Existing Pi Data

Digient Desktop reads Pi's local data directory by default:

```text
~/.pi/agent/
```

Sessions normally live under:

```text
~/.pi/agent/sessions/<encoded-cwd>/<timestamp>_<uuid>.jsonl
```

If you have used Pi on this machine before, the app picks up your existing sessions, models, and authentication after installation. Set `PI_CODING_AGENT_DIR` to point at a different Pi agent data directory.

Model keys and session data stay on your machine. The file-browsing API only allows access to the current session, the selected project, and explicitly authorized working directories.

## Update Checks And Upgrades

Download desktop builds from [GitHub Releases](https://github.com/digient-work/digient/releases). Digient Desktop checks for new releases automatically. You can install signed updates from Settings → General. For Digient Web upgrades, see [container release and upgrade](./docs/web-release.zh-CN.md).

## HTTP Proxy

Turn on **Settings › General › Network proxy** and enter an address such as `http://127.0.0.1:7890` to send this app's outbound requests through an HTTP(S) proxy: model APIs, model lists, sign-in, update checks, and commands the agent or a terminal starts afterwards. Other apps keep their direct connection, so no TUN mode is needed. The change applies immediately; `localhost` and `127.0.0.1` always bypass the proxy, and **Test connection** reports whether the proxy works. The setting is stored in `~/.pi/agent/pi-web/settings.json` (`networkProxy`).

When the switch is off, the standard `HTTP_PROXY`, `HTTPS_PROXY`, and `NO_PROXY` environment variables still apply, then `httpProxy` from pi's `settings.json`. For example, when starting the dev server from a terminal:

```bash
HTTP_PROXY=http://127.0.0.1:7890 \
HTTPS_PROXY=http://127.0.0.1:7890 \
NO_PROXY=localhost,127.0.0.1 \
npm run dev
```

## Error Reports And Usage Data

Reports stay local unless an administrator configures PI_WEB_TELEMETRY_URL and telemetry is enabled.

With uploads enabled, reports contain the following information.

- **Errors** the app did not catch, on the server and in the page: error type, the first line of the message, stack frames, where it happened (a route pattern or page name), and how often and when (first and last time) it occurred that day. Paths are cut to the app's own files (`node_modules/…`, `.next/…`, `<app>/…`); every other path, the home directory, URL queries, email addresses and anything that looks like a key or token is replaced before the report is stored.
- **Feature counts** per day, such as `cmd.prompt: 12`, `session.new.project: 2`, `page.tasks: 1` or `settings.mcp: 1`.
- A random install ID (generated on this computer, not tied to any account or device serial), the app version, the OS and CPU architecture, and whether it is the desktop app or a web server.

Never sent: conversations, prompts, replies, file names or contents, project names, model names, API keys, or your IP address (the receiver does not store it).

Waiting reports are kept in `~/.pi/agent/pi-web/telemetry.json` (14 days at most). Turning the switch off deletes them. Setting `DO_NOT_TRACK=1` or `PI_WEB_TELEMETRY=0` in the environment turns it off for that machine; it is also off under `CI`.

## Local Development

### Requirements

- macOS 11+ (Apple Silicon), Windows 10/11 x64, or Linux x64 with WebKitGTK 4.1 and GTK 3
- Node.js 22.19 or a later 22.x release
- npm
- Rust 1.85+
- macOS: Xcode Command Line Tools
- Windows: Microsoft C++ Build Tools and WebView2
- Linux: GTK/WebKitGTK development packages

### Start The Web Dev Server

```bash
npm install
npm run dev
```

The dev server runs at [http://localhost:30141](http://localhost:30141) and does not open a browser. `npm run web` starts the same loopback server and opens `http://127.0.0.1:30141` in the desktop browser after it is ready. From WSL that is the Windows browser. See [Web profile](./docs/web-profile.md).

Do not run `next build` or `npm run build` during normal development. They write into `.next/` and can disrupt a running dev server; production builds are done by the desktop preparation script or by CI.

### Network Exposure (LAN)

`npm run dev` and `npm start` listen on `127.0.0.1` only. `npm run dev:lan`, `npm run start:lan` and `digient -H 0.0.0.0` listen on every interface. Digient Web can run shell commands (the terminal tab and the agent's own tools) and read files as you, so **anyone who can reach the port gets the same access**. Before using a LAN mode, set a password:

```bash
PI_WEB_PASSWORD='choose-a-long-passphrase' npm run dev:lan
```

With `PI_WEB_PASSWORD` set, the browser asks for it on first visit and failed attempts are throttled. The connection is still plain HTTP, so put it behind HTTPS or a trusted VPN, and use `PI_WEB_ALLOWED_HOSTS` (comma-separated) to allow a DNS name other than an IP address. Without a password the launcher refuses to listen beyond loopback; on a network you trust, `PI_WEB_ALLOW_UNAUTHENTICATED=1` starts it anyway with a warning. The packaged desktop app is unaffected: it binds to loopback and authenticates the WebView with a per-process token.

### Start Desktop Dev Mode

```bash
npm run desktop:dev
```

This starts the existing Next.js dev server and opens it in a native Tauri window, without producing an installer.

### Common Checks

```bash
# Node tests (identical to the CI checks, including components/ tests)
npm test

# TypeScript
node_modules/.bin/tsc --noEmit

# ESLint and the branding protection test
npm run lint

# Divergence from pi-web upstream, split into "styling" and "structural" changes
npm run drift

# Rust/Tauri
cargo fmt --check --manifest-path src-tauri/Cargo.toml
cargo clippy --manifest-path src-tauri/Cargo.toml -- -D warnings

# Verify the component manifest and versions
npm run release:verify -- --offline
```

Offline verification checks local versions and installed dependencies. Online verification also checks the latest Digient Desktop release.

## Desktop Packaging

```bash
npm run desktop:build
```

The desktop build:

1. Generates the Next.js standalone server in an isolated directory.
2. Bundles the Node.js runtime for the current architecture.
3. Places the server and runtime into the app as Tauri resources.
4. Produces `.app`, `.dmg`, and updater artifacts for Apple Silicon Macs; an NSIS `-setup.exe` plus updater artifacts on Windows x64; and a `.deb` package on Linux x64.

On Linux, the package requires a WebKitGTK 4.1 runtime and GTK 3. It includes the Node.js runtime, so users do not need to install Node.js separately.

Local builds do not register the production updater and cannot accept official updates. Official releases must inject the updater public key through GitHub Actions and sign with the matching private key.

## Development branch

Development continues independently on `main` in [digient-work/digient](https://github.com/digient-work/digient).

## Project Structure

```text
app/
  api/                  Next.js APIs: agent, sessions, models, files, update checks
components/             Pages, chat, sidebar, settings, and version notices
hooks/                  Client state: session streams, audio, drag and drop, theme
lib/                    AgentSession, HTTP proxy, session reading, file security, upgrade logic
scripts/                Desktop packaging, component version management, release verification
src-tauri/
  capabilities/         Tauri permission configuration
  resources/            Desktop resources and the component version manifest
  src/                  Desktop window, local server, and updater registration
.github/workflows/      CI and manual desktop releases
instrumentation.ts     Next.js server-side HTTP proxy initialization
```

## Related Documents

- [Pi SDK maintenance](./docs/fork-sync.zh-CN.md)
- [Desktop updates and releases](./docs/desktop-updates.md)
- [Desktop app build](./docs/desktop.zh-CN.md)
- [Appearance and interface icons](./docs/appearance.zh-CN.md)
- [Public GHCR image deployment](./docs/ghcr-deployment.zh-CN.md)
- [Remote workspaces](./docs/remote-workspaces.md)
- [Git worktrees](./docs/worktrees.md)
- [Pi session and project architecture](./AGENTS.md)

## Credits and license

Digient Works is derived from [abcwyc/pi-agent-desktop](https://github.com/abcwyc/pi-agent-desktop) 0.9.4 and retains the [MIT license](./LICENSE). See [origin and attribution](./NOTICE.md).
