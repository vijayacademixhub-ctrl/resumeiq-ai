# Security review and hardening

Honest scope: this is a self-review plus automated tests (`npm test`). It is **not** a professional penetration test, and no website can be guaranteed unhackable. Treat it as a strong baseline and book an outside review before handling large volumes of real student data.

## Found and fixed
| # | Finding | Fix |
|---|---|---|
| 1 | **DOM XSS (high).** The "Suggested Rewrites" section put raw resume lines into the page. A resume or job description containing `<img onerror=...>` (for example pasted from an attacker) ran script. Reproduced before the fix. | All analysis output is HTML-escaped before display (`esc()` in `app.js`); the builder already escaped. Regression test `tests/xss.test.js`. |
| 2 | **No Content-Security-Policy.** | Strict CSP: scripts only from this site (plus Razorpay), no inline or eval scripts, no plugins, no framing, restricted connections. The one inline script was moved to a file. Test checks the real libraries run under it with zero violations. |
| 3 | **Provider error text was forwarded to the browser.** Some providers echo part of the API key in errors. | Errors are mapped to fixed, generic messages; details go to the server log only. Tested with a fake provider that echoes a key. |
| 4 | **Server listened on every network interface.** | Binds to `127.0.0.1` unless `HOST` is set (for hosting). |
| 5 | **No limits on abuse and cost.** | Per-IP rate limit, per-user AI limit, checkout limit, per-user and whole-site **daily AI caps**, 30 s provider timeout, request size cap, request timeouts. |
| 6 | **Free-scan farming.** Anyone could create accounts with fake emails. | Server requires a **verified** email; optional `ALLOWED_EMAIL_DOMAINS` (for example only your university domain). |
| 7 | **Secret keys could be mistaken for public ones.** | The server refuses to serve `SUPABASE_ANON_KEY` if it is a service-role or `sb_secret_` key. Tested. |
| 8 | **Cross-site requests.** | POSTs with an `Origin` that is not this site are refused. No CORS headers are sent, so other sites cannot read API responses. Login uses a bearer token (not cookies), which also removes classic CSRF. |
| 9 | **Vulnerable libraries.** pdf.js 3.11.174 has CVE-2024-4367 (script execution from a malicious PDF); jsPDF 2.5.1 and mammoth 1.6.0 have newer fixes. | jsPDF 4.2.1 and mammoth 1.13.1 installed. pdf.js stays on 3.11.174 with the documented mitigation (`isEvalSupported: false`) plus the CSP that blocks eval. Upgrading pdf.js to a current release is a larger migration (ES modules): schedule it. File hashes in `vendor/SHA256SUMS` are checked by tests. |
| 10 | **Unhandled errors could crash or leak.** | All errors return a generic message; file errors and promise rejections are caught. |
| 11 | **Database writes.** | Supabase tables use row-level security: users may only *read* their own rows; credits change only through server-only database functions (not callable from browsers). Run all of `docs/supabase.sql`. |
| 12 | **Payments.** | Razorpay signature verified with a constant-time compare; webhook signature verified on the raw body; credits come from the order re-read from Razorpay (never from the browser); idempotent so replays cannot double-credit; one account cannot claim another's order. Tested. |

## What keeps keys out of the browser and the repo
- Keys are read only by `server.js` from `.env` (git-ignored) or the host's settings. Browser code contains none of the secret names (tested).
- The only values sent to browsers are the Supabase URL and anon/publishable key, which are designed to be public and are protected by row-level security.
- The file server serves a fixed allow-list; `.env`, `server.js`, `docs/`, `.git` and path tricks all return 404 (tested).
- A test scans every committed file for key-like strings and checks `.env` is untracked.

## You must do at deploy time
1. Put all keys only in the host's settings; never in chat, screenshots or the repo. **Revoke and recreate any key that was ever pasted in a chat.** The Supabase **service_role** and Razorpay **secret** keys are the most dangerous.
2. Run the full `docs/supabase.sql`. In Supabase **Authentication**: turn **off** the Email provider (Google only) or keep **Confirm email** on; set Site URL and Redirect URLs to your real domain only; enable CAPTCHA/rate limits if offered.
3. Set `ALLOWED_EMAIL_DOMAINS` for the university pilot, and sensible `DAILY_AI_CAP` / `USER_DAILY_AI_LIMIT`. Set a **spending limit** with the AI provider.
4. First deploy with `CSP_REPORT_ONLY=1`, do one full test purchase and sign-in, check the browser console for CSP messages, then remove it. Loosen only for a specific host that Razorpay or Google actually needs.
5. Use HTTPS only (hosts provide it). `HOST=0.0.0.0` and `TRUST_PROXY=1` only behind the host's proxy. Run a single instance (limits are in memory).
6. Add the Razorpay webhook with a secret; keep test keys until a real test purchase works.
7. Turn on two-factor sign-in for GitHub, Supabase, Razorpay, the host, the domain registrar and Google. Protect `main` on GitHub and require review before merging.
8. Turn on GitHub secret scanning / push protection (repository Settings, Code security) and Dependabot alerts.
9. Add uptime and error monitoring; read the host's logs after launch; keep an incident contact.
10. Publish the privacy notice, terms and refund policy; have a lawyer review data-protection duties before collecting real student data at scale.
11. Tell students on shared lab computers to use **Clear** in the builder (drafts are saved in the browser).

## Known remaining risks
- pdf.js is an old release (mitigated, not upgraded).
- Rate limits and daily counters reset when the server restarts; a determined attacker with many Google accounts can still use each account's free scan, which is why the site-wide cap exists.
- AI output can be wrong or contain invented facts; students must review it. Resume text sent to AI goes to a third party.
- No automated scan for dependency vulnerabilities runs yet (there are no npm dependencies; the vendored libraries are updated by hand).
- Not covered: DDoS protection beyond the host's own, a penetration test, and legal compliance review.
