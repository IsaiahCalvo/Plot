# Agent-Native on a local Windows Plot v1

Ticket: [KAL-450](https://linear.app/kal-voe/issue/KAL-450/can-agent-native-run-plot-locally-on-windows)

Question: can Plot version 1 be a real Agent-Native app on Isaiah's Windows PC (browser UI, local SQLite, every click is an action an agent can call), or do we only steal the action pattern and skip the framework?

**Verdict: do not recommend `@agent-native/core` as Plot v1's runtime. Steal the action pattern.**

The framework can boot locally without a cloud account. Node 22 plus `pnpm dev` opens a browser app at `localhost:8080`, writes SQLite to `data/app.db`, and auto-mounts `/mcp`. That is a local-dev shape, not a local-first product contract. Official docs treat on-disk SQLite as a zero-config fallback, treat production as hosted SQL plus Better Auth, and define an Agent-Native app as "all app state lives in the database." Plot v1 is a single-user shop-drawing tool whose store is a Windows disk file plus PDF underlays and geometry. Take the typed-action idea (UI and agents call the same function). Do not take the hosted-app platform as the spine.

Primary sources: [BuilderIO/agent-native](https://github.com/BuilderIO/agent-native) and [agent-native.com/docs](https://www.agent-native.com/docs). Checked 2026-08-20.

## 1. What it takes to run

Current package name is still `@agent-native/core` (npm version seen on `main`: `0.166.1`). Create and CLI commands go through that package, not a renamed successor.

```bash
npx @agent-native/core@latest create my-app --standalone --template chat
pnpm install
pnpm dev
```

Sources: [Getting Started](https://www.agent-native.com/docs), [GitHub README](https://github.com/BuilderIO/agent-native), [`packages/core/package.json`](https://github.com/BuilderIO/agent-native/blob/main/packages/core/package.json).

### Node

| Source | Requirement |
| --- | --- |
| Official Getting Started | Node.js 22 or later, plus [pnpm](https://pnpm.io) |
| `@agent-native/core` `engines` | `"node": ">=22.22.0"` |

Windows is not called out as unsupported. The documented local path is Node + pnpm + a browser on `http://localhost:8080`. That path works on Windows the same way it works on macOS or Linux, as long as Node 22.22+ and pnpm install.

The official "self-host locally" path in [Deployment](https://www.agent-native.com/docs/deployment) is Docker Compose with **Postgres 18**, not SQLite. That is a Linux container stack. It is not the Windows-desktop-plus-file-DB story Plot wants.

The monorepo also lists an Electron `desktop-app` package in [DEVELOPMENT.md](https://github.com/BuilderIO/agent-native/blob/main/DEVELOPMENT.md). That is their product shell, not a documented way to ship a third-party local Windows app.

### Database

No hosted database is required to start. If `DATABASE_URL` is unset, the app creates `data/app.db` (SQLite) on first run. See section 2.

### Auth

Templates ship [Better Auth](https://www.agent-native.com/docs/authentication). You do not create a Builder.io or Agent-Native cloud account to open the local UI.

- Local loopback (`localhost`, `127.0.0.0/8`, `::1` in development or test): Welcome screen **Continue as local dev** creates or reuses a real Better Auth development account. No email or password.
- `AUTH_DISABLED=true`: skip login and run every request as one shared user. Docs say local / preview / demo only.
- `AUTH_MODE=local`: CLI and agent identity only. Not a browser login bypass.
- Production standalone apps need a stable `BETTER_AUTH_SECRET` (at least 32 characters) plus a persistent SQL URL.

Sources: [Authentication](https://www.agent-native.com/docs/authentication), [Environment Variables](https://www.agent-native.com/docs/environment-variables), [Getting Started](https://www.agent-native.com/docs).

### LLM (in-app agent only)

Getting Started lists an LLM connection as a prerequisite: Builder.io, an Anthropic or OpenAI API key, or a local Ollama model. That is for the **embedded agent chat**, not for serving the UI or exposing actions.

[Deployment](https://www.agent-native.com/docs/deployment) says you can leave `ANTHROPIC_API_KEY` empty if you only want to verify that the app and database start. MCP `tools/call` on a normal action is a direct tool call. It does not run an extra LLM. See [MCP Server](https://www.agent-native.com/docs/mcp-protocol).

So: no cloud account to run the browser app, SQLite, or MCP tool surface. A cloud or local model is needed only if Plot also wants the framework's built-in chat agent.

## 2. Is SQLite on disk a first-class store?

**Supported as the local-dev default. Not the intended production store.**

Official wording is consistent across [Database](https://www.agent-native.com/docs/database), [server Database](https://www.agent-native.com/docs/server-database), [Deployment](https://www.agent-native.com/docs/deployment), and [Environment Variables](https://www.agent-native.com/docs/environment-variables):

- Unset `DATABASE_URL` creates `data/app.db`. Zero config. File appears on first run.
- "This is for local development only."
- The reason given is ephemeral filesystems: containers, serverless, and preview environments can wipe the file.
- Production: set `DATABASE_URL` to a persistent hosted database (Neon, Supabase, plain Postgres, Turso/libSQL). Cloudflare D1 is also a listed adapter.
- Local Postgres-shaped testing uses PGlite (`DATABASE_URL=pglite:./data/pglite`). Docs say do not use PGlite for production either.
- Build and runtime diagnostics "report ... local databases" and do not silently accept the SQLite fallback as production configuration. Redacted report: `/_agent-native/ping?configuration=1`.

The adapter list does include "SQLite file URLs," and one Database page sentence lists "durable SQLite" among common production choices. That is an adapter capability, not the product default. Schema helpers (`table`, `text`, `integer` from `@agent-native/core/db/schema`) are dialect-agnostic so the same schema can run on SQLite locally and Postgres in production.

For Isaiah's Windows PC with a real disk, `data/app.db` would persist across `pnpm dev` restarts. That still leaves Plot fighting the framework's production contract: hosted SQL, `owner_email` / org scoping, SQL-backed live sync, and diagnostics that treat a local file as a warning.

Key Concepts rule 1: "Data lives in SQL: all app state lives in the database via Drizzle ORM." Application state (what the user is looking at) is also supposed to live in SQL. Source: [Key Concepts](https://www.agent-native.com/docs/key-concepts).

Plot sheets, underlays, and geometry are a poor fit for that rule. A shop drawing is not a row-scoped CRUD app.

## 3. How actions become MCP tools (and whether that is local)

You define an action once with `defineAction` from `@agent-native/core/action`. The same function is a React hook (`useActionQuery` / `useActionMutation`), an HTTP endpoint, a CLI command, an MCP tool, and an A2A tool. Sources: [Getting Started](https://www.agent-native.com/docs), [Key Concepts](https://www.agent-native.com/docs/key-concepts).

MCP mapping ([MCP Server](https://www.agent-native.com/docs/mcp-protocol)):

| Action | MCP |
| --- | --- |
| Action name | Tool name |
| `tool.description` | `description` |
| `tool.parameters` | `inputSchema` |

Every app auto-mounts Streamable HTTP MCP at `/mcp` (POST + SSE). Handshake is `initialize` → `initialized` → `tools/list` → `tools/call`. No extra code for the default mount. The agent-chat plugin does it. Optional `mountMCP` exists for custom servers.

### Local, no cloud account

Yes. The hosted Dispatch / `*.agent-native.com` path is the **recommended** connect flow for their first-party apps. It is not required for a local app.

Documented local path ([External Agents catalog](https://www.agent-native.com/docs/external-agents-catalog)):

1. Run the app (`pnpm dev` or `npx @agent-native/core@latest dev`).
2. `npx @agent-native/core@latest mcp install --client claude-code|codex|...`
3. That writes a **stdio** client entry which runs `npx @agent-native/core@latest mcp serve --app <id>`.
4. `mcp serve` is a thin stdio proxy to the running app's `/mcp`. `--standalone` builds the registry in-process instead.

`mcp install` writes a hosted HTTP + Bearer JWT entry only when it sees a **non-localhost** `APP_URL` / `BETTER_AUTH_URL` / `AGENT_NATIVE_MCP_URL`. Localhost stays on the stdio proxy.

MCP auth modes ([MCP Server](https://www.agent-native.com/docs/mcp-protocol)):

| Mode | Use |
| --- | --- |
| Standard remote MCP OAuth | Hosted apps, Claude / ChatGPT connectors |
| Connect-minted JWT | `npx @agent-native/core@latest connect` |
| `ACCESS_TOKEN` / `ACCESS_TOKENS` | Static bearer |
| `A2A_SECRET` JWTs | Cryptographic tokens |
| None set, loopback only | "No auth required for local dev probes" |

Companion local commands: `mcp status`, `mcp token [--rotate]`, `mcp uninstall`.

Caveats that matter for "every click is an action an agent can call":

- Default MCP catalog is a **compact** allow-list (roughly 20–30 tools), not every action. Full catalog is opt-in (`--full-catalog` or `AGENT_NATIVE_MCP_FULL_CATALOG=1`). `tool-search` can discover the rest.
- In plain local dev, `tools/list` further filters to generic builtins plus actions with `publicAgent.requiresAuth === false`. Mutating app actions are filtered unless you opt in.
- So "define an action" is not automatically "Cursor can call this click." You still have to expose it.

An in-app LLM is not required for those tool calls. Builder.io / Dispatch is not required for localhost MCP.

## 4. License

`@agent-native/core` `package.json` declares `"license": "MIT"`.

Checked 2026-08-20:

- [`packages/core/package.json`](https://raw.githubusercontent.com/BuilderIO/agent-native/main/packages/core/package.json): `"license": "MIT"`
- GitHub repo search for a `LICENSE` file: no matches
- `https://github.com/BuilderIO/agent-native/LICENSE` and `packages/core/LICENSE`: 404
- GitHub license API for the repo: 404

Legal posture for Plot: treat the published npm package as MIT as declared. There is no standalone LICENSE file in the public repo to quote. If Plot ever vendors or ships the framework, confirm MIT text is actually distributed with the package tarball.

No copyleft obligation showed up in the primary sources used here.

## 5. Recommend / do not recommend

**Do not recommend making Plot version 1 a real Agent-Native app.**

**Recommend stealing the action pattern:** one typed function per user operation, called from the browser UI and exposed as an MCP tool from Plot's own local process. Skip `@agent-native/core` as the runtime.

### Why not the framework

1. **Wrong product contract.** Key Concepts says an app counts as Agent-Native when data, ephemeral UI state, and live sync all live in SQL, auth is Better Auth / orgs / RBAC, and every AI call goes through the agent chat bridge. Plot v1 is a contractor shop-drawing app on one Windows PC. Sheets, underlays, blocks, and schedules do not want `owner_email` org scoping or SQL-polled application state.

2. **SQLite is a fallback, not the product store.** Docs repeat "local development only" and point production at hosted Postgres or Turso. Plot wants on-disk SQLite as the real store. You can force the fallback to persist on a Windows disk. You then inherit production diagnostics that treat that choice as unhealthy, plus a schema layer designed to hop dialects.

3. **The framework is a hosted 0.x platform.** Current core is `0.166.x`. Surface area includes Nitro, Vite, Better Auth, A2A, Dispatch, MCP Apps, workspace mode, and SQL-backed agent resources. Plot v1 does not need that. Adopting Core means Plot's ship cadence tracks Builder.io's.

4. **Windows local-first is incidental, not designed.** Documented happy path: `pnpm dev` on localhost, or Docker + Postgres. There is no official "install Plot.exe, open `C:\Users\...\plot.db`" story. Native addons in the wider repo (`better-sqlite3` is in `onlyBuiltDependencies`) can fail on Windows without build tools. That is a risk, not a documented blocker.

5. **The valuable part is cheap to copy.** Actions as the single implementation, then MCP `tools/list` / `tools/call` on localhost, do not require Core. The framework's extra gift is everything Plot is not trying to be in v1.

### Why the pattern is still right

Isaiah's bar ("every click is an action an agent can call") matches Key Concepts: a UI-only feature is invisible to the agent. Plot should keep that rule. Define place-device, move-block, paste-schedule, and export-sheet as named, schema-validated operations. Call them from React. Serve them over local MCP so Cursor or Claude Code can drive the same operations. No Builder.io account. No hosted SQL.

That is Agent-Native the idea, not Agent-Native the framework.

### When to revisit

Reopen this if Plot later becomes a multi-user hosted product with a shared SQL database, or if `@agent-native/core` publishes a documented local-first / durable-SQLite production mode that is more than an unset `DATABASE_URL` fallback. Until then, skip the framework.

## Sources

- [Getting Started](https://www.agent-native.com/docs)
- [Key Concepts](https://www.agent-native.com/docs/key-concepts)
- [Database](https://www.agent-native.com/docs/database)
- [Database (server)](https://www.agent-native.com/docs/server-database)
- [Authentication](https://www.agent-native.com/docs/authentication)
- [Environment Variables](https://www.agent-native.com/docs/environment-variables)
- [Deployment](https://www.agent-native.com/docs/deployment)
- [MCP Server](https://www.agent-native.com/docs/mcp-protocol)
- [External Agents](https://www.agent-native.com/docs/external-agents)
- [External Agents catalog](https://www.agent-native.com/docs/external-agents-catalog)
- [BuilderIO/agent-native](https://github.com/BuilderIO/agent-native)
- [DEVELOPMENT.md](https://github.com/BuilderIO/agent-native/blob/main/DEVELOPMENT.md)
- [`packages/core/package.json`](https://raw.githubusercontent.com/BuilderIO/agent-native/main/packages/core/package.json)
