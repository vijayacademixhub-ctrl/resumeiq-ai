# ResumeIQ

ATS-friendly resume builder and resume-vs-job-description analyzer. Runs in the browser; nothing is stored on a server.

## Windows quick start (with AI)

1. Install Node.js LTS from https://nodejs.org (one time).
2. Download or clone this repository and open its folder.
3. Double-click `setup.bat`. It creates `.env` from `.env.example` (the key is left empty) and opens it in Notepad.
4. On the line `LLM_API_KEY=` paste your NVIDIA key right after the `=`, with no quotes or spaces, then save and close. The key stays on your laptop: `.env` is git-ignored.
5. Double-click `start.bat`. The terminal should say `ResumeIQ on http://localhost:3000 (AI enabled)` and the browser opens.
6. Test one AI scan: in **Build an ATS-friendly resume** click **Load sample**, then **Improve with AI** above the bullets box. A suggestion appears under it; click **Use this** to apply it. Use **Full analysis** to score the same resume.

The server listens on this laptop only (`127.0.0.1`). See [docs/REVIEW.md](docs/REVIEW.md) for what changed and what is still open.

If it says `AI disabled`, the key is empty or the file was not saved. If the provider returns an error (401, 404, 429), see [docs/API_KEYS.md](docs/API_KEYS.md). Never paste your key into chat, code or GitHub.

## Optional: Google login (Supabase)

Leave `SUPABASE_URL` and `SUPABASE_ANON_KEY` blank in `.env` to run without accounts. To require sign-in for AI features, follow [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md) (you create the Supabase project and Google client yourself).

## Payments, deployment, providers
- Scan credits and Razorpay (test mode first): [docs/PAYMENTS_SETUP.md](docs/PAYMENTS_SETUP.md)
- Hosting steps (prepared, not deployed): [docs/DEPLOY.md](docs/DEPLOY.md)
- Claude API and free providers: [docs/API_KEYS.md](docs/API_KEYS.md)
- Security review, fixes and deploy-time checklist: [docs/SECURITY.md](docs/SECURITY.md)
- Overall plan and who does what: [docs/GO_LIVE_PLAN.md](docs/GO_LIVE_PLAN.md)

## Test

    npm test        # analyzer, payments, security, and (if Playwright is installed) a browser XSS/CSP test

## Run
Open `index.html` directly (no AI), or for the optional AI features:

    cp .env.example .env     # then fill in LLM_API_KEY yourself
    node server.js           # http://localhost:3000

Provider options, how to get each key, and limits: see [docs/API_KEYS.md](docs/API_KEYS.md).

`.env` is git-ignored. The key is read only by `server.js` and never sent to the browser. Defaults use NVIDIA's OpenAI-compatible endpoint; change `LLM_BASE_URL` and `LLM_MODEL` to use another free provider.
