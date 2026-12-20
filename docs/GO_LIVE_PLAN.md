# ResumeIQ go-live plan (students, Jain University pilot)

Status (updated): built and tested against fake servers only: Google login (section 3), scan credits and Razorpay test-mode payments (section 4), Claude API provider option (section 6), UI wording (section 7), deploy files (section 2: `Dockerfile`, `render.yaml`, `docs/DEPLOY.md`). **Not done:** every [YOU] item, real-provider testing, the full legal pages, and deployment.

Legend: **[YOU]** needs the owner personally (sign-up, KYC, payment, keys, permissions). **[BUILD]** code work for Claude. **[VERIFY]** facts that change; confirm on the provider's page or with a professional before relying on them.

## 0. Product and pricing (decide first)
1. **[YOU]** Confirm the model: one free first scan, then a small fee per scan or per resume pack. Decide the price points (for example a per-scan price and a 5- or 10-scan pack) and what is free forever (the builder and local score can stay free; charge only for AI features, which cost money to run).
2. **[YOU]** Decide the launch audience: Jain placement cohort only, or open to all students.
3. **[BUILD]** Define the credit rules in one place: 1 free AI scan per account, then credits; credits never go negative; refunds restore credits.

## 1. Architecture change (what "live" means technically)
Today the app is a browser app plus a local `server.js`. A public site cannot use the local server, and the AI key must never reach the browser.
- **[BUILD]** Static front end (existing files) plus a few server-side functions: `/api/improve` (AI), `/api/me` (credits), `/api/checkout` and `/api/razorpay-webhook` (payments).
- **[BUILD]** The AI function checks the signed-in user and deducts a credit on the server. Never trust a client-side counter.
- **[BUILD]** Keep resumes **in the browser by default**. The server stores only: user id, email, credit balance, payment records. This greatly reduces privacy risk (section 5).

## 2. Hosting and domain
1. **[YOU]** Choose a host. Suggested: Vercel or Netlify for the site and serverless functions (free tier is enough for a pilot). Create the account.
2. **[YOU]** Buy a domain (a short `.in` or `.com`; roughly a few hundred to ~1,000 INR a year **[VERIFY]**). Ideally an address the university can recognise.
3. **[BUILD]** Add deployment config, move `server.js` logic into serverless functions, set security headers, enable HTTPS (automatic on these hosts).
4. **[BUILD]** Environment variables set in the host dashboard, not in the repo.
5. **[BUILD]** Error logging and a basic uptime check.

## 3. Login
Suggested: **Supabase Auth** (as in the earlier roadmap) with Google sign-in plus email magic link. Students all have Gmail or college mail, so password handling is avoided.
1. **[YOU]** Create a Supabase account and project (free tier **[VERIFY]**); create a Google OAuth client in Google Cloud Console and paste its ID and secret into Supabase.
2. **[BUILD]** Sign-in and sign-out UI, session handling, protected API calls (server verifies the user token).
3. **[BUILD]** Database tables: `profiles` (id, email, free_scan_used), `credits` ledger, `payments`. Row-level security so a user can only read their own rows.
4. **[BUILD]** Optional later: restrict or discount for college email domains for the pilot.

## 4. Payments (India, no credit card)
Suggested: **Razorpay**, which supports UPI, debit cards and netbanking, so a debit card or bank account is enough for the owner to *receive* money; students pay by UPI.
1. **[YOU]** Register on Razorpay and complete KYC. Expect: PAN, bank account, address proof, and a business type (an individual/proprietor is usually possible; a company is not required **[VERIFY]**). Activation can take days.
2. **[YOU]** Provide the website URL plus required pages (terms, privacy, refund/cancellation policy, contact details); the gateway reviews these before enabling live payments.
3. **[YOU]** Generate test-mode keys first, then live keys. Put them only in the host's environment variables.
4. **[BUILD]** Checkout flow: server creates an order, browser opens Razorpay Checkout, server **verifies the payment signature** and the **webhook**, then adds credits. Idempotent, so a repeated webhook never double-credits.
5. **[BUILD]** Receipts by email, a simple billing page, and a refund path.
6. **[YOU] [VERIFY]** Gateway fees (typically a percentage of each payment plus tax) and whether GST registration applies at your expected revenue; ask a CA. Keep records for tax filing.
7. **[BUILD]** Test end to end in test mode before any real money.

## 5. Privacy and data protection (student resumes)
Resumes contain names, phone numbers, emails and education: personal data.
1. **[BUILD]** Data minimisation: resume text stays in the browser; the AI function forwards text to the AI provider and does not store it. No resume text in logs.
2. **[BUILD]** Replace `PRIVACY.md` with a full Privacy Policy and add Terms of Use and a Refund policy: what is collected, why, who processes it (host, Supabase, Razorpay, AI provider), retention, and how to delete the account and data.
3. **[BUILD]** Clear consent text before the first AI use, saying the text is sent to the AI provider. Account deletion button.
4. **[YOU] [VERIFY]** India's Digital Personal Data Protection Act applies to personal data of Indian users; its rules and timelines have been changing. Get a short review from a lawyer or the university's legal/IT office before collecting real student data at scale.
5. **[YOU]** Ask Jain University (Office of Academics) in writing what it requires before the tool is promoted to students, and whether placement data may ever be shared. Do not ingest any university-held student lists without permission.
6. **[YOU]** Name a contact email for privacy requests (a dedicated address, not a personal one).

## 6. AI provider and keys
1. Testing stays on free keys (NVIDIA etc.), documented in `docs/API_KEYS.md`.
2. **[YOU]** Before real student data: create a paid Claude API account, set a monthly spending limit, and create a key **[VERIFY: current pricing and models]**.
3. **[BUILD]** Provider-agnostic server code already exists; going live means changing `LLM_API_KEY`, `LLM_BASE_URL` and `LLM_MODEL` in host settings, and adjusting the request format if the Claude API is used directly rather than an OpenAI-compatible endpoint.
4. **[YOU]** Rotate (revoke and recreate) any key that was ever pasted in a chat, screenshot or commit. Keys live only in the host dashboard and your local `.env`.
5. **[BUILD]** Per-user daily AI cap and cost alerts so one student cannot run up the bill.

## 7. UI text, so it reads like a proper website
Audit and rewrite all visible copy (no new design needed):
1. **[BUILD]** One clear headline and sub-headline for students; consistent product name; plain-language section headings (Build, Check, Improve, Download).
2. **[BUILD]** Button labels that say the action ("Build my resume", "Check against a job", "Download PDF"), not generic ("Submit").
3. **[BUILD]** Helper text under each form field with a short example (for example a bullet written with a number), and friendly empty states and error messages.
4. **[BUILD]** Pricing section (free scan, credit packs), FAQ (is my resume stored, what is ATS, can I use it for off-campus), About/contact page, footer with Terms, Privacy, Refund, Contact.
5. **[BUILD]** Remove marketing claims that cannot be proven (for example "beat the bots" style promises); state that scores are estimates.
6. **[YOU]** Approve the final wording and add the real contact email and university logo/permission if used.

## 8. Quality, launch and support
1. **[BUILD]** Automated tests for scoring and credits logic; a manual test pass on Android Chrome, iPhone Safari and a college lab PC; print-to-PDF check on all three templates.
2. **[YOU]** Test with 5-10 friends; collect real resumes with job descriptions (names removed) so scoring weights can be calibrated against actual placement outcomes.
3. **[BUILD]** Feedback widget, a short onboarding hint, and analytics that do not record resume content (or none at all).
4. **[YOU]** Pilot with one batch via the Office of Academics, then widen. Support channel (WhatsApp or email) and a response promise.

## Suggested order
1. Approve this plan and pricing (you).
2. UI text and legal pages (build) while you do hosting, domain, Supabase and Razorpay sign-ups in parallel; KYC is the slowest item, so start it first.
3. Login, then credits, then payments in test mode.
4. Private beta with friends, calibration, fixes.
5. Switch to the paid AI key with spending limits; go live for the pilot batch.

## What only the owner can do (checklist)
- [ ] Approve pricing and the free-scan rule
- [ ] Hosting account and domain purchase
- [ ] Supabase project and Google OAuth client
- [ ] Razorpay registration, KYC, test and live keys, policy pages approved
- [ ] Paid Claude API account with a spending limit and a new key
- [ ] Revoke any key that has been shared in chat or screenshots
- [ ] Lawyer/CA check on data protection, GST and refunds
- [ ] Written go-ahead from the university
- [ ] Privacy contact email
- [ ] Resumes with job descriptions for score calibration
