# Scan credits and Razorpay payments (test mode first) - you do the sign-ups

Status: built and tested against fake servers only. **Never tested with the real Razorpay or Supabase.** Run everything in Razorpay **test mode** until a full test purchase works.

## How it works
- Each signed-in student gets `FREE_SCANS` free AI scans (default 1). After that each AI scan uses one paid credit.
- A pack costs `PACK_PRICE_INR` and adds `PACK_SCANS` credits. Both are plain settings in `.env`, so you can change the price without code.
- Payments are **off** while `PACK_PRICE_INR` is blank or 0; free scans still work.
- Credits are checked on the server before the AI is called, and given back automatically if the AI provider fails.
- Credits are granted only after the server verifies the Razorpay signature and re-reads the order from Razorpay. The same payment can never add credits twice (the browser confirmation and the webhook can both arrive safely).
- The browser never sees the Razorpay secret or the Supabase service key.

## Steps (you)
1. Finish `docs/SUPABASE_SETUP.md` first (login must work).
2. In Supabase **SQL Editor**, run the whole `docs/supabase.sql` again (the credits/payments block is at the bottom; it is safe to re-run).
3. Supabase **Project Settings -> API**: copy the **service_role** key into `SUPABASE_SERVICE_KEY` in your local `.env`. This key bypasses all security. Never paste it in chat, never commit it, never put it in browser code.
4. Create a Razorpay account (razorpay.com) and complete KYC for live payments (PAN, bank account, business details; it can take days; start early). **Test mode needs no KYC.**
5. In the Razorpay dashboard switch to **Test mode**, open **Account & Settings -> API Keys**, generate a key pair, and put them in `.env` as `RAZORPAY_KEY_ID` (starts with `rzp_test_`) and `RAZORPAY_KEY_SECRET`.
6. Set your price in `.env`, for example `PACK_PRICE_INR=49` and `PACK_SCANS=5` (placeholders; you decide). Restart `node server.js`.
7. **Webhook (recommended safety net):** the webhook needs a public URL, so do this after deploying (see `docs/DEPLOY.md`): Razorpay dashboard -> **Webhooks -> Add**, URL `https://YOUR-DOMAIN/api/razorpay-webhook`, event `payment.captured` (and `order.paid`), choose a secret, and put the same secret in `RAZORPAY_WEBHOOK_SECRET`.

## Test checklist (test mode)
1. Sign in, use your free scan, then click an AI button again: you should see "You have used your free scan" and a **Buy ... (test)** button in the top bar.
2. Click Buy, pay with Razorpay's test UPI/card details (shown in their test-mode docs). Expect "Payment received" and the scan counter to rise.
3. Use a scan: the counter drops by one.
4. In Supabase **Table editor**, check `payments` has one row and `profiles.credits` is correct.

## Before real money
- Complete live KYC; generate **live** keys (`rzp_live_`) and replace the test keys only in the host's settings.
- Publish Terms, Privacy and a **Refund/cancellation policy** with a real contact email; Razorpay reviews these.
- Ask a CA about GST and fees. Prices, fees and rules here are not verified.
- Decide refund handling: refunds in Razorpay do not remove credits automatically; adjust `profiles.credits` by hand in Supabase for now.
