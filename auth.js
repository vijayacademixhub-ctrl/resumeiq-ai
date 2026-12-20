/* auth.js - optional Google sign-in through Supabase. Inactive unless server.js reports Supabase config. */
(function () {
  const $ = id => document.getElementById(id);
  let client = null, session = null;
  window.authHeader = () => (session ? { Authorization: "Bearer " + session.access_token } : {});
  window.authState = () => ({ enabled: !!client, signedIn: !!session });
  window.requireLogin = () => { if (client && !session) { signIn(); return true; } return false; };

  async function signIn() {
    const { error } = await client.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname } });
    if (error) alert("Sign-in failed: " + error.message);
  }
  async function signOut() { await client.auth.signOut(); }

  function paint() {
    const box = $("authBox"); if (!box) return;
    if (!client) { box.hidden = true; return; }
    box.hidden = false;
    if (session) {
      const email = (session.user && session.user.email) || "Account";
      box.innerHTML = `<span class="auth-email" title="${email.replace(/"/g, "")}">${email.replace(/[<>&"]/g, "")}</span><button type="button" class="btn btn-ghost btn-sm" id="authOut">Sign out</button>`;
      $("authOut").addEventListener("click", signOut);
    } else {
      box.innerHTML = `<button type="button" class="btn btn-ghost btn-sm" id="authIn">Sign in with Google</button>`;
      $("authIn").addEventListener("click", signIn);
    }
  }

  fetch("/api/config").then(r => r.ok ? r.json() : {}).then(async cfg => {
    if (!cfg.supabaseUrl || !window.supabase) return;
    client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
    const { data } = await client.auth.getSession(); session = data.session;
    client.auth.onAuthStateChange((_e, s) => { session = s; paint(); window.dispatchEvent(new Event("resumeiq-auth")); });
    paint(); window.dispatchEvent(new Event("resumeiq-auth"));
  }).catch(() => {});
})();
