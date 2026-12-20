# UI/UX and API review (v7.1)

## Found and changed
**UI/UX**
1. Landing led with "Analyze" although the product is a builder. Hero now leads with "Build My Resume", with analyze as secondary; copy is student/placement focused.
2. AI output used browser `alert`/`confirm`. Replaced by inline suggestions under the field with "Use this" / "Dismiss", plus toast messages.
3. AI is per-field ("Improve with AI" on each bullets box, "Write with AI" on the summary), shown only when a provider is configured.
4. Builder had no progress cue. Added a readiness bar (checks passed of 8).
5. On phones the form and preview stacked into a very long page. Added Edit / Preview tabs.
6. Clear now warns that it cannot be undone.

**API layer (`server.js`)**
1. Bound to all interfaces by default, which would expose the key-backed proxy to the Wi-Fi. Now binds to `127.0.0.1` (set `HOST` to change).
2. No timeout: now 30 s with a clear message.
3. No rate limit: 12 AI requests per minute per client.
4. Provider errors were passed through raw: now mapped to plain messages (bad key, wrong model, rate limit, network) with a stable `code`.
5. Added `mode` (`bullets`, `summary`), input validation and a minimum content check; `/api/status` reports available modes.

## Not done (needs your input or later work)
- Score weights are uncalibrated (needs 20-30 real resumes with job descriptions).
- A fully designed template gallery and a visual redesign of the long analysis report.
- Importing an uploaded PDF/DOCX into the builder form (needs a parser for sections).
- Accounts, saved resumes across devices, and an admin view for the placement cell.
- Windows `.bat` scripts and a real provider call are untested here.
