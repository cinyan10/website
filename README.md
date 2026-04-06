# Cinyan10 Piano Website

Cloudflare Worker + D1 + React/Vite personal site for piano progress, repertoire tracking, and private admin management.

## Local development

Prerequisites:

- Node available on PATH
- Wrangler authenticated if you want remote Cloudflare operations
- `.dev.vars` present with `SESSION_SECRET`
- `wrangler.jsonc` present; start by copying `wrangler.jsonc.example` and filling in your local D1 IDs

Initial local database setup:

```bash
export PATH=/usr/local/bin:$PATH
npm install
npm run dev:db
```

Start the full local stack:

```bash
export PATH=/usr/local/bin:$PATH
npm run dev
```

`npm run dev` applies local D1 migrations first, then starts both the frontend dev server and Wrangler.

That runs:

- `npm run dev:client`: Vite dev server with hot reload
- `npm run dev:worker`: Wrangler local dev server for the Worker API

Open:

- `http://127.0.0.1:5173`

Notes:

- `http://127.0.0.1:5173` is the app you should open in the browser during development.
- `http://127.0.0.1:8787` is the local Worker/API target used behind the scenes.
- Local Steam login also returns to `127.0.0.1:5173`.

Individual commands:

```bash
npm run dev:client
npm run dev:worker
npm run dev:db
```

## Deploy

```bash
export PATH=/usr/local/bin:$PATH
npm run check
npx wrangler d1 migrations apply cinyan10-piano-website --remote
npx wrangler deploy
```
