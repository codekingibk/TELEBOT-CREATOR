# TELEBOT CREATOR

AI-powered web app that turns natural-language descriptions into deployable Telegram bots. React + Vite + TypeScript frontend with an Express + WebSocket backend that generates bot code, runs generated bots, and provides a set of built-in utilities.

This repository is the public deployment mirror for TELEBOT CREATOR. Credentials are not stored in the repository; configure the environment variables below instead.

## Architecture

| Layer | Host | What it runs |
| --- | --- | --- |
| Frontend | Vercel | Vite build of `client/` (`dist/public`), proxies `/api/*` to the backend, Vercel Web Analytics + Speed Insights |
| Backend | Render (Node web service) | `dist/index.js` from `server/`, REST API, WebSocket (`/ws`), Telegram verification bot, generated bot runner |

The frontend WebSocket URL is configured at build time with `VITE_WS_URL` so the browser connects directly to the backend.

## Environment variables

### Backend (Render)

| Variable | Required | Description |
| --- | --- | --- |
| `SESSION_SECRET` | yes (prod) | Random string used to sign session cookies |
| `ADMIN_EMAIL` | no | Admin login email (default `admin@telebot.com`) |
| `ADMIN_USERNAME` | no | Admin username (default `Adegboyega`) |
| `ADMIN_PASSWORD` | yes | Password for the seeded admin account; admin is skipped if unset |
| `ADMIN_SETUP_TOKEN` | no | Enables `POST /api/auth/init-admin` when sent as `x-admin-setup-token` |
| `AI_CHAT_SECRET` | no | Shared header token expected by `/api/ai/chat` |
| `TELEGRAM_BOT_TOKEN` | no | Token for the official verification bot; bot is disabled if unset |
| `TELEGRAM_OWNER_ID` | no | Telegram user ID that receives health alerts |
| `GROUP_CHAT_ID` | no | Telegram group chat ID used by the verification bot |
| `WEBSITE_URL` | no | Public site URL used in bot messages and health checks |
| `VERIFICATION_TOKEN` | no | Account verification token (default `TELEBOT-2025-VERIFY`) |

### Frontend (Vercel build)

| Variable | Description |
| --- | --- |
| `VITE_WS_URL` | WebSocket URL of the backend, e.g. `wss://<backend>.onrender.com/ws` |
| `VITE_AI_CHAT_SECRET` | Must match the backend `AI_CHAT_SECRET` |

## Local development

```bash
npm ci
npm run dev        # Express + Vite dev server (development only)
npm run build      # builds client to dist/public and server to dist/index.js
npm start          # serves production build on PORT (default 5000)
```

## Notes

- Account/project data is held in memory by the backend and resets on restart or redeploy. Generated bots live on the backend's ephemeral filesystem.
- Free Render instances sleep after inactivity, so the first request after idle can take a while.
- The original private development repository keeps its own history; this mirror contains only scrubbed, deployable source.
