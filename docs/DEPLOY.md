# Deploying ResumeIQ (prepared, not deployed)

Nothing has been deployed, signed up for or paid for. `server.js` is a normal Node 18+ web server that serves the site and the API, so any host that runs Node or Docker works. A static-only host (plain Vercel/Netlify static) is **not enough**, because the AI key and payments must stay on a server.

## Options
| Host | How |
|---|---|
| Render (web service) | Connect the GitHub repo, use `render.yaml` in this repo (Blueprint) or set build: none, start: `node server.js`. |
| Railway / Fly.io / any Docker host | Use the included `Dockerfile`. |
| A VPS | `node server.js` behind a reverse proxy with HTTPS (Caddy or Nginx). |
Free tiers sleep when idle and change often **[VERIFY]**; for the placement season use a plan that stays awake.

## Settings to enter in the host's dashboard (never in the repo)
`HOST=0.0.0.0`, `TRUST_PROXY=1`, `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` (or `LLM_PROVIDER=anthropic`), `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_KEY`, `FREE_SCANS`, `PACK_SCANS`, `PACK_PRICE_INR`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`. The host sets `PORT` itself.

## Steps (you)
1. Choose a host and create the account; connect this GitHub repository (branch to deploy: after you merge to `main`).
2. Enter the settings above. Start with free-tier AI and Razorpay **test** keys.
3. Open `https://<your-app>/healthz`; it should return `{"ok":true}`.
4. Buy a domain and attach it in the host (HTTPS is automatic on these hosts). Add the domain to Supabase **Authentication -> URL Configuration** (Site URL and Redirect URLs) and to the Google OAuth client if asked.
5. Add the Razorpay webhook (see `docs/PAYMENTS_SETUP.md`).
6. Test the whole flow on a phone: sign in, free scan, buy in test mode, scan again.
7. Only then switch to the paid Claude key and live Razorpay keys.

## Safety notes
- Keep `HOST` unset on your own laptop (listens on localhost only).
- Rate limits are in memory per server instance; run a single instance.
- Add uptime monitoring (a free monitor pinging `/healthz`) and watch the AI provider's spend alerts.
- Back up Supabase data (its dashboard offers backups on some plans **[VERIFY]**).
