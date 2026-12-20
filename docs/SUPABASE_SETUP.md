# Setting up login (Supabase + Google) - you do these steps yourself

Login is optional. With `SUPABASE_URL` and `SUPABASE_ANON_KEY` blank, the app works exactly as before (no accounts). When both are filled in, the **AI buttons require Google sign-in**; the builder, score and PDF stay open to everyone.

Screens and menu names change; follow the provider's current docs if something differs.

## 1. Create the Supabase project
1. Sign up at supabase.com and click **New project** (free tier is enough for testing). Choose a region near India and set a database password (keep it in a password manager, not in this repo).
2. In the project, open **Project Settings -> API**. Copy the **Project URL** and the **anon / public key**. Do not use the `service_role` key anywhere in this app.
3. Open **SQL Editor**, paste the contents of `docs/supabase.sql`, and run it.

## 2. Turn on Google sign-in
1. Go to console.cloud.google.com, create or choose a project, and open **APIs & Services -> OAuth consent screen**. Fill in the app name and your support email; add yourself as a test user while testing.
2. **Credentials -> Create credentials -> OAuth client ID -> Web application.**
3. In Supabase, **Authentication -> Providers -> Google**: enable it and copy the **Callback URL** shown there.
4. Paste that callback URL under **Authorized redirect URIs** in the Google client, create it, then copy the **Client ID** and **Client secret** back into the Supabase Google provider and save.
5. In Supabase **Authentication -> URL Configuration**: set **Site URL** to `http://localhost:3000` for testing, and add `http://localhost:3000` under **Redirect URLs**. When you go live, add your real domain here too.

## 2b. Lock down sign-in (security)
In **Authentication -> Providers** turn the **Email** provider off (Google only), or keep **Confirm email** on. The server also refuses unverified emails. Use `ALLOWED_EMAIL_DOMAINS` in `.env` to limit AI features to your university domain. See `docs/SECURITY.md`.

## 3. Put the two values in your local `.env`
    SUPABASE_URL=<Project URL>
    SUPABASE_ANON_KEY=<anon public key>
Restart `node server.js`. A **Sign in with Google** button appears in the top bar. `.env` is git-ignored; never paste these into chat or commit them.

## 4. Test
1. Open http://localhost:3000 and click **Sign in with Google**; after returning you should see your email and **Sign out**.
2. Load the sample resume and click **Improve with AI**; it works only when signed in. Signed out, the click sends you to Google sign-in.
3. The server checks your sign-in token with Supabase on every AI request, so a copied URL or edited page cannot bypass login.

## Notes
- The anon key is designed to be visible to browsers, but keep it out of the repo anyway so each environment has its own.
- Payments, credits and the one-free-scan rule are not built yet (see `docs/GO_LIVE_PLAN.md`); the `profiles` table already has a `free_scan_used` column for that.
