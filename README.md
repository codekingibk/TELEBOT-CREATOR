# TeleBot Creator

Turn a plain-English idea into a running Telegram bot. TeleBot Creator generates real Node.js source files, installs dependencies, runs the bot on a real runner, and gives you a file manager, live terminal and AI debugging assistant to maintain it.

**Live site:** https://telebot-creator.vercel.app

you can also use our services on telegram via [@Telebot_officialBot](https://t.me/Telebot_officialBot).

## What you get

- **Bot generation** — give a name, description, bot token and Telegram owner ID. The planner maps the idea to capabilities, custom commands and FAQ entries, then writes `package.json`, `config.js`, `index.js`, `commands.js` and `README.md`.
- **Built-in capabilities** — private notes, live weather, jokes, quotes, calculator, reminders, polls, FAQ, AI chat, welcome messages and owner admin tools. Every bot also gets `/start`, `/help` and `/id`.
- **Real runner** — `npm install --omit=dev` and `node index.js` run on the backend, with logs streamed over WebSocket. Running bots resume automatically after a server restart.
- **File manager** — create, read, update, rename and delete bot files from the browser. Core files are protected from deletion/rename and every JavaScript/JSON file is syntax-checked before start.
- **Live terminal** — allowlisted commands (`ls`, `pwd`, `cat <file>`, `node -v`, `node --check <file>`, `npm install`, `npm ls`, `clear`, `help`) run without a shell.
- **AI assistant and debug mode** — the platform assistant answers questions; each project has an assistant that reads its files and recent logs and proposes validated, applyable patches. `config.js` is never patched by AI and tokens are redacted.
- **Credits and admin** — signup credits, per-action costs, automatic refunds when generation fails, unlimited admin accounts, user/credit management, broadcast settings and maintenance mode.
- **Official Telegram bot** — `@Telebot_officialBot` offers `/start`, `/help`, `/id`, `/tools`, `/status`, `/ask`, `/website`, `/privacy` and free-text AI answers.

## Architecture

| Layer | Technology | Host |
| --- | --- | --- |
| Frontend | Vite + React + TypeScript + Tailwind + wouter | Vercel (`telebot-creator.vercel.app`) |
| Backend API + runner | Node.js 20, Express, `ws`, Telegraf | Render web service (Docker image from GHCR) |
| State | One JSONB document in PostgreSQL (`telebot_state`) with local `.data/state.json` fallback | Neon |
| Bot workspace | `generated-bots/<projectId>/` on the runner filesystem | Render disk (ephemeral on free plan) |
| Analytics | `@vercel/analytics` + `@vercel/speed-insights` (production only) | Vercel |

Vercel proxies `/api/*` to the Render service and serves the SPA with a catch-all `/index.html` rewrite. WebSocket connections go directly to Render using a one-time, short-lived ticket obtained from `/api/ws-ticket`.

### Repository layout

```
client/                 React SPA (pages, components, contexts, lib)
client/public/          robots.txt, sitemap.xml, favicon
server/
  index.ts              Express app, CORS, static SPA serving, WS attach, shutdown
  routes.ts             REST API (auth, projects, files, terminal, AI, activity, admin)
  store.ts              JSONB state store (Postgres + local fallback)
  auth.ts               HMAC-signed HTTP-only session cookie + guards
  realtime.ts           WebSocket ticket auth, project rooms, broadcasts
  agent.ts              Planner, blueprints, file generation, patch validation, diagnostics
  template-commands.ts  Source templates for generated bots
  runner.ts             install/start/stop/restart, resume, sanitized child env, terminal
  ai.ts                 OpenAI-compatible AI client, JSON extraction, secret redaction
  official-bot.ts       @Telebot_officialBot Telegraf handlers
  files.ts              Safe project file paths and CRUD helpers
.github/workflows/      Builds and pushes the container image to GHCR
Dockerfile              Multi-stage image used by Render
vercel.json             Vercel build, API proxy, SPA rewrite, asset caching
```

## Local development

Requirements: Node.js 20+.

```bash
npm install
cp .env.example .env    # fill in values
npm run dev:api         # backend on http://localhost:5000 (tsx watch)
npm run dev:web         # Vite dev server on http://localhost:5173 (proxies /api and /ws)
```

Useful scripts:

```bash
npm run check           # TypeScript type-check (client + server)
npm run build           # Vite client build + esbuild server bundle into dist/
npm start               # run the production bundle (dist/index.js)
```

For a production-style local run: `npm run build` then `npm start`, and open `http://localhost:5000`.

### Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `NODE_ENV` | Backend | `production` enables secure cookies and production mode |
| `PORT` | Backend | HTTP port (default `5000`) |
| `SESSION_SECRET` | Backend | Long random string used to sign session cookies |
| `ADMIN_EMAIL` | Backend | Admin account email (seeded on boot) |
| `ADMIN_USERNAME` | Backend | Admin username |
| `ADMIN_PASSWORD` | Backend | Admin password (seeded/rotated on boot; never commit it) |
| `WEBSITE_URL` | Backend | Public frontend URL, used in CORS, generated READMEs and bot replies |
| `DATABASE_URL` | Backend | PostgreSQL connection string (Neon). Omit to use the local JSON fallback |
| `TELEGRAM_BOT_TOKEN` | Backend | Token for `@Telebot_officialBot`. Leave empty locally so it does not fight production polling |
| `AI_BASE_URL`, `AI_MODEL`, `AI_API_KEY` | Backend | Optional AI provider overrides (defaults to the free Pollinations OpenAI-compatible endpoint) |
| `AI_PLANNER` | Backend | Set to `off` to skip AI planning and use the built-in deterministic planner |
| `BOT_WORKSPACE`, `DATA_DIR` | Backend | Optional overrides for the bot workspace and local fallback data directory |
| `TELEGRAM_API_BASE` | Backend + generated bots | Optional Telegram API base URL (defaults to `https://api.telegram.org`); mainly for local mock testing |
| `VITE_WS_URL` | Vercel build | WebSocket URL for the backend, e.g. `wss://telebot-creator-api.onrender.com/ws` |

Never prefix secrets with `VITE_` — those values are baked into the client bundle.

## Security notes

- Bot tokens are stored server-side on the runner, injected into the bot process as `BOT_TOKEN` only, never written into generated files, never returned in full by the API (`tokenHint` only) and redacted from AI prompts/logs.
- Sessions use an HMAC-SHA256 signed, HTTP-only, `SameSite=Lax` cookie (`Secure` in production). WebSocket connections require a one-time ticket valid for 90 seconds.
- Generated bot processes run with a sanitised environment (PATH, temp/home dirs only) plus `BOT_TOKEN`, `OWNER_ID` and `BOT_NAME`.
- File paths are validated against traversal, hidden paths, `node_modules`, unsupported extensions and a 200 KB per-file cap.
- AI-proposed patches are limited to 2 files per reply, capped at 120 KB, cannot touch `config.js`, and must pass `node --check` (or JSON validation) before they can be applied.
- Per-IP rate limits protect register, login, generation and AI chat endpoints. Running-bot limits: 2 per user, 6 total.

## Deployment

1. **Backend (Render):** web service built from this repo's `Dockerfile` (or the GHCR image `ghcr.io/codekingibk/telebot-creator-app:latest` built by `.github/workflows/docker-publish.yml`). Health check path: `/api/health`. Set the backend environment variables above, including `DATABASE_URL`, `WEBSITE_URL=https://telebot-creator.vercel.app` and `TELEGRAM_BOT_TOKEN`.
2. **Frontend (Vercel):** project linked to this repo, build command `npx vite build`, output directory `dist/public`. Set `VITE_WS_URL=wss://telebot-creator-api.onrender.com/ws`. `vercel.json` proxies `/api/*` to the Render service and rewrites everything else to `/index.html`.
3. **Analytics:** Web Analytics and Speed Insights are mounted once in `client/src/App.tsx` behind `import.meta.env.PROD`. Ensure both are enabled on the Vercel project so `/_vercel/insights/script.js` returns 200 and `/_vercel/speed-insights/script.js` is served.
4. **Post-deploy checks:** confirm `/api/health`, deep links (`/login`, `/app`, `/privacy`), `/robots.txt`, `/sitemap.xml`, the analytics scripts, and the full browser flow (sign in, generate a bot, install/run, edit files, terminal, AI chat/debug, credits, maintenance mode, official Telegram bot).

## Privacy

See the in-app policy at `/privacy`. In short: we store your account details, projects, bot tokens (server-side only), credit balances and AI conversation history. Vercel Web Analytics and Speed Insights are cookie-free and aggregate. AI prompts may be sent to a free OpenAI-compatible provider after token redaction. The only cookie is the strictly necessary session cookie.
