# BloxBot — agent notes

Desktop app (Electron + React) that connects AI models to Roblox Studio via Studio's MCP server. No plugin; OpenCode runs the AI locally.

## Setup

- Node.js 22+, pnpm 10+ (README).
- `pnpm install`
- `pnpm dev` — Vite dev server on port 1420 (`strictPort`); Electron loads it via `VITE_DEV_SERVER_URL`.
- `cp .env.example .env` and set `VITE_POSTHOG_PROJECT_TOKEN` only if you want PostHog analytics (`.env` is gitignored; analytics is off when missing).

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Start renderer + Electron in dev mode |
| `pnpm build` | `tsc && vite build` → `dist/` and `dist-electron/` |
| `pnpm package` | `pnpm build && electron-builder` |
| `pnpm lint` | `biome check src/` |
| `pnpm lint:fix` | `biome check --write src/` |
| `pnpm test` | `vitest run` then `node --test scripts/*.test.ts` |
| `pnpm test:watch` | `vitest` watch mode |
| `pnpm typecheck` | Three `tsc --noEmit` passes: root `src`, `electron`, `scripts` |
| `pnpm check:opencode-pin` | Verify pinned OpenCode hashes match GitHub |

## Before a PR

Run all three: `pnpm lint`, `pnpm typecheck`, `pnpm test`. Add user-visible changes to `CHANGELOG.md` (Keep a Changelog, `## [version]` section). For anything big, open an issue first (README).

## Tests

- All unit/component tests: `src/test/**/*.test.{ts,tsx}`, jsdom + globals, setup at `src/test/setup.ts` (mocks `localStorage`, `scrollIntoView`, `matchMedia`, `Range.getBoundingClientRect`).
- One file: `pnpm vitest run src/test/<name>.test.ts`
- One test by name: `pnpm vitest run -t "<name>"`
- `pnpm typecheck` does NOT check test files (`src/test`, `src/__mocks__` excluded from root tsconfig); vitest strips types.
- `pnpm test` also runs `node --test scripts/*.test.ts` (release validation scripts).
- `opencodeLive.test.ts` / `workflows.test.tsx` download a pinned OpenCode binary from GitHub and run real chats — slow and network-dependent. CI runs them on Windows/macOS/Linux. Don't run locally unless you touched OpenCode integration.

## Lint quirks (biome, `src/` only)

Line width 100, 2 spaces, semicolons, double quotes, trailing commas. Restricted import (error): do not import `sonner` directly — show messages through `notify` from `@/lib/notifications` (except `src/lib/notifications.ts`, `src/components/ui/sonner.tsx`, `src/test`).

## Entrypoints & build

- Renderer: `src/main.tsx` → `src/App.tsx`; providers under `src/providers/`; UI under `src/components/`.
- Electron main: `electron/main.ts`; IPC channels `electron/channels.ts`; Studio broker `electron/services/StudioMcpBroker.ts`; OpenCode runtime `electron/services/OpenCode.ts`; Blender tools `electron/services/BlenderTools.ts`.
- Alias `@/*` → `./src` (vite, vitest, tsconfig).
- Build outputs `dist/` and `dist-electron/` (both gitignored). `package.json` `main` is `dist-electron/main/main.js`.
- Single instance: a second BloxBot quits — OpenCode's SQLite database can't be shared ("database is locked").

## Providers

- `Provider.source` is `"env" | "config" | "custom" | "api"`. `"custom"` (id `"opencode"`) is the OpenCode Zen free tier; its display name is "Free models" and it can't be disconnected.
- Zen variants: a key added in BloxBot → `source: "api"` (disconnectable); a key from env/config (`OPENCODE_API_KEY` etc.) → `source: "env"|"config"` (not removable by BloxBot).
- Custom base URLs: per provider, read/write via `desktop.getProviderBaseUrl` / `setProviderBaseUrl` (Electron main handles it in `electron/main.ts`).
- `claude-agent` is OpenCode's provider for running your Claude Code login through the Agent SDK (`CLAUDE_AGENT_PROVIDER` in `src/lib/providerAuth.ts`).
- Provider checks send a real chat with tools; only models with `toolcall: true`, text input and text output can be checked (`canChat` in `src/lib/providerCheck.ts`).
- Popular provider order in Settings: `opencode`, `opencode-go`, `anthropic`, `claude-agent`, `github-copilot`, `openai`, `google`, `openrouter`, `vercel`.

## Pinned binaries

- OpenCode v2.2.5 with per-platform SHA-256: `electron/services/openCodePinnedRelease.ts`. To bump: pick a release, copy `digest` values (no `sha256:` prefix) from `gh api repos/anomalyco/opencode/releases/tags/<tag>`, run `pnpm check:opencode-pin`.
- Blender 5.2.3 + uv 0.13.2 + MCP addon 1.0.3: `electron/services/BlenderTools.ts`. Setup needs ~2 GB free disk and writes `installed.json` last.

## Releases

- `workflow_dispatch` from `main` only: `validate` → `build` → `publish`.
- `node scripts/release.ts validate` requires: stable SemVer version in `package.json` (prereleases rejected), matching `## [version]` section with body in `CHANGELOG.md`.
- Publish: `node scripts/release.ts publish release` — uploads exactly seven assets (`BloxBot-<version>-arm64-mac.{dmg,zip}`, `BloxBot-Setup-<version>.exe`, `BloxBot-<version>-linux-amd64.deb`, `latest*.yml` ×3).
- macOS artifact name carries `-arm64-mac`, so Intel Macs can't install it. Never commit `release/`, `dist/`, `dist-electron/` (gitignored).
