# Cinyan10 Piano Website

Cloudflare Worker + D1 + React/Vite personal site for piano progress, repertoire tracking, and private admin management.

## Local development

Prerequisites:

- Node available on PATH
- Wrangler authenticated if you want remote Cloudflare operations
- `.dev.vars` present with `SESSION_SECRET`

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

That runs:

- `npm run dev:client`: Vite build in watch mode, writing assets into `dist/`
- `npm run dev:worker`: Wrangler local dev server, serving the Worker plus `dist/`

Open:

- `http://127.0.0.1:8787`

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
