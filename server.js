/* server.js — zero-dependency local server (Node 18+).
   Serves the static app and proxies POST /api/improve to an OpenAI-compatible LLM,
   reading the key from .env so it never reaches the browser or the repo.
   Run: node server.js   then open http://localhost:3000 */
const http = require("http"), fs = require("fs"), path = require("path");

function loadEnv() {
  try {
    for (const line of fs.readFileSync(path.join(__dirname, ".env"), "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/i);
      if (m && !line.trim().startsWith("#") && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch (e) { /* no .env: AI features simply stay disabled */ }
}
loadEnv();
const isLocal = b => /^https?:\/\/(localhost|127\.0\.0\.1)/.test(b);
const pay = require("./payments");
const cfg = () => {
  const anthropic = (process.env.LLM_PROVIDER || "").toLowerCase() === "anthropic";
  return {
    anthropic,
    key: process.env.LLM_API_KEY || "",
    base: (process.env.LLM_BASE_URL || (anthropic ? "https://api.anthropic.com/v1" : "https://integrate.api.nvidia.com/v1")).replace(/\/$/, ""),
    model: process.env.LLM_MODEL || (anthropic ? "claude-haiku-5-5" : "meta/llama-3.1-70b-instruct")
  };
};
// One call, two wire formats: OpenAI-compatible chat (NVIDIA, Groq, Gemini, Ollama...) or Anthropic Messages (Claude API).
async function callLLM(c, prompt, signal) {
  if (c.anthropic) {
    const r = await fetch(c.base + "/messages", { method: "POST", signal, headers: { "Content-Type": "application/json", "x-api-key": c.key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: c.model, max_tokens: 600, temperature: 0.3, messages: [{ role: "user", content: prompt }] }) });
    const j = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, j, text: j.content && j.content[0] && j.content[0].text };
  }
  const r = await fetch(c.base + "/chat/completions", { method: "POST", signal, headers: { "Content-Type": "application/json", Authorization: "Bearer " + (c.key || "local") },
    body: JSON.stringify({ model: c.model, temperature: 0.3, max_tokens: 600, messages: [{ role: "user", content: prompt }] }) });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, j, text: j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content };
}
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webmanifest": "application/manifest+json", ".md": "text/plain; charset=utf-8" };
const STATIC = new Set(["index.html", "styles.css", "app.js", "analyzer.js", "career.js", "data.js", "icons.js", "keyword-map.js", "parsers.js", "report.js", "roles.js", "builder.js", "auth.js", "billing.js", "manifest.webmanifest", "PRIVACY.md"]);

const origin = u => { try { return new URL(u).origin; } catch (e) { return ""; } };
function csp() {
  const sbo = origin(process.env.SUPABASE_URL || "");
  const p = ["default-src 'self'", "script-src 'self' https://*.razorpay.com", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:", "img-src 'self' data: https:", "connect-src 'self' " + sbo + " https://*.razorpay.com",
    "frame-src https://*.razorpay.com", "worker-src 'self' blob:", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'"];
  return p.join("; ");
}
function secHeaders(req) {
  const h = { "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin", "X-Frame-Options": "DENY",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(self \"https://api.razorpay.com\")", "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
    [process.env.CSP_REPORT_ONLY === "1" ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy"]: csp() };
  if (req && (req.headers["x-forwarded-proto"] === "https" || req.socket.encrypted)) h["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";
  return h;
}
let CURRENT_REQ = null; // set per request (single-threaded) so json() can attach headers
function json(res, code, obj) { res.writeHead(code, Object.assign({ "Content-Type": "application/json", "Cache-Control": "no-store" }, secHeaders(CURRENT_REQ))); res.end(JSON.stringify(obj)); }
function body(req) { return new Promise((ok, no) => { let b = ""; req.on("data", d => { b += d; if (b.length > 50000) { no(new Error("too large")); req.destroy(); } }); req.on("end", () => ok(b)); }); }

const sb = () => ({ url: (process.env.SUPABASE_URL || "").replace(/\/$/, ""), anon: process.env.SUPABASE_ANON_KEY || "" });
function anonLooksSafe(k) {
  if (/^sb_secret_/.test(k)) return false;                       // new-style secret key
  const m = /^[\w-]+\.([\w-]+)\.[\w-]+$/.exec(k);               // legacy JWT keys: refuse anything that is not role "anon"
  if (m) { try { return JSON.parse(Buffer.from(m[1], "base64url").toString()).role === "anon"; } catch (e) { return false; } }
  return true;
}
let anonWarned = false;
const loginOn = () => {
  const s = sb(); if (!(s.url && s.anon)) return false;
  if (!anonLooksSafe(s.anon)) { if (!anonWarned) { anonWarned = true; console.error("SECURITY: SUPABASE_ANON_KEY is not an anon/publishable key (looks like a secret key). Refusing to serve it. Fix .env."); } return false; }
  return true;
};
const allowedDomains = () => (process.env.ALLOWED_EMAIL_DOMAINS || "").toLowerCase().split(",").map(x => x.trim()).filter(Boolean);       // login becomes mandatory for AI only once Supabase is configured
const tokenCache = new Map();                          // token -> { id, exp }
async function userFrom(req) {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || ""); if (!m) return null;
  const tok = m[1], hit = tokenCache.get(tok);
  if (hit && hit.exp > Date.now()) return hit.id;
  try {
    const r = await fetch(sb().url + "/auth/v1/user", { headers: { Authorization: "Bearer " + tok, apikey: sb().anon } });
    if (!r.ok) return null;
    const u = await r.json(); if (!u || !u.id) return null;
    if (!u.email_confirmed_at && !u.confirmed_at) return null;            // unverified emails cannot farm free scans
    const dom = allowedDomains(), mail = String(u.email || "").toLowerCase();
    if (dom.length && !dom.some(d => mail.endsWith("@" + d))) return null;
    tokenCache.set(tok, { id: u.id, exp: Date.now() + 60000 }); return u.id;
  } catch (e) { return null; }
}
const ip = req => (process.env.TRUST_PROXY === "1" && String(req.headers["x-forwarded-for"] || "").split(",")[0].trim()) || req.socket.remoteAddress;
const buckets = new Map(); // "name:key" -> timestamps within the window
function hit(name, key, max, windowMs) {
  const k = name + ":" + key, now = Date.now(), arr = (buckets.get(k) || []).filter(t => now - t < windowMs);
  arr.push(now); buckets.set(k, arr); return arr.length > max;
}
const limited = who => hit("ai", who, 12, 60000);
setInterval(() => { const now = Date.now(); for (const [k, a] of buckets) if (!a.length || now - a[a.length - 1] > 86400000) buckets.delete(k); for (const [t, v] of tokenCache) if (v.exp < now) tokenCache.delete(t); }, 600000).unref();
// Spending guards: a hard cap on AI calls per user and for the whole site, per UTC day.
const daily = { day: "", total: 0 };
function overDailyCap(uid) {
  const today = new Date().toISOString().slice(0, 10);
  if (daily.day !== today) { daily.day = today; daily.total = 0; }
  const site = parseInt(process.env.DAILY_AI_CAP || "500", 10), per = parseInt(process.env.USER_DAILY_AI_LIMIT || "30", 10);
  if (site > 0 && daily.total >= site) return "site";
  if (per > 0 && uid && hit("day", uid, per, 86400000)) return "user";
  daily.total++; return null;
}
const PROMPTS = {
  bullets: (t, jd) => `Rewrite these resume bullets to be concise, action-verb led and ATS-friendly. Keep every fact true; do NOT invent numbers, tools or employers. Where a metric is missing, leave a [metric] placeholder. Mirror wording from the job description only where it is truthful. Return one bullet per line, no numbering, no preamble.\n\nJob description:\n${jd}\n\nBullets:\n${t}`,
  summary: (t, jd) => `Write a 2-3 sentence professional summary (max 60 words) for a student resume using ONLY the facts below. No invented numbers. Tailor to the job description where truthful. Return the summary text only.\n\nJob description:\n${jd}\n\nResume facts:\n${t}`
};

async function handle(req, res) {
  CURRENT_REQ = req;
  const url = req.url.split("?")[0], isApi = url.startsWith("/api/");
  if (req.method !== "GET" && req.method !== "POST") { res.writeHead(405, { Allow: "GET, POST" }); return res.end(); }
  // Browsers send Origin on cross-site POSTs; refuse any that is not this site (the webhook comes from Razorpay's servers, with no Origin).
  if (req.method === "POST" && req.headers.origin && url !== "/api/razorpay-webhook") {
    const proto = (process.env.TRUST_PROXY === "1" && req.headers["x-forwarded-proto"]) || (req.socket.encrypted ? "https" : "http");
    if (origin(req.headers.origin) !== proto + "://" + req.headers.host) return json(res, 403, { error: "Cross-site request refused.", code: "origin" });
  }
  if (isApi && hit("ip", ip(req), 120, 60000)) return json(res, 429, { error: "Too many requests. Slow down.", code: "rate_limited" });
  if (req.method === "GET" && url === "/api/status") { const c = cfg(); return json(res, 200, { ai: !!(c.key || isLocal(c.base)), model: c.model, modes: Object.keys(PROMPTS), loginRequired: loginOn(), provider: c.anthropic ? "anthropic" : "openai-compatible" }); }
  // Public-by-design values (the Supabase anon key is meant for browsers); still kept in .env, never in the repo.
  if (req.method === "GET" && url === "/api/config") return json(res, 200, loginOn() ? { supabaseUrl: sb().url, supabaseAnonKey: sb().anon } : {});
  if (req.method === "GET" && url === "/healthz") return json(res, 200, { ok: true });
  // ---- account, credits, payments (only when Supabase + Razorpay are configured) ----
  if (url === "/api/me" && req.method === "GET") {
    const uid = loginOn() && await userFrom(req); if (!uid) return json(res, 401, { error: "Please sign in.", code: "login_required" });
    if (!pay.quotaOn()) return json(res, 200, { payments: false });
    try { return json(res, 200, await pay.me(uid)); } catch (e) { return json(res, 502, { error: "Could not load your account.", code: "db" }); }
  }
  if (url === "/api/checkout" && req.method === "POST") {
    const uid = loginOn() && await userFrom(req); if (!uid) return json(res, 401, { error: "Please sign in first.", code: "login_required" });
    if (!pay.paymentsOn()) return json(res, 503, { error: "Payments are not switched on yet.", code: "payments_off" });
    if (hit("checkout", uid, 5, 60000)) return json(res, 429, { error: "Too many payment attempts. Wait a minute.", code: "rate_limited" });
    try { return json(res, 200, await pay.checkout(uid)); } catch (e) { return json(res, 502, { error: "Could not start the payment. Try again.", code: "checkout" }); }
  }
  if (url === "/api/payment/verify" && req.method === "POST") {
    const uid = loginOn() && await userFrom(req); if (!uid) return json(res, 401, { error: "Please sign in first.", code: "login_required" });
    try { await pay.verify(uid, JSON.parse(await body(req))); return json(res, 200, { ok: true }); }
    catch (e) { return json(res, 400, { error: "We could not confirm the payment. If money was deducted, it will be added automatically within a few minutes, or contact support.", code: "verify" }); }
  }
  if (url === "/api/razorpay-webhook" && req.method === "POST") {
    try { await pay.webhook(await body(req), req.headers["x-razorpay-signature"]); return json(res, 200, { ok: true }); }
    catch (e) { return json(res, 400, { error: "rejected" }); }
  }
  if (req.method === "POST" && url === "/api/improve") {
    const c = cfg();
    if (!c.key && !isLocal(c.base)) return json(res, 503, { error: "AI is not configured. Add LLM_API_KEY to .env and restart the server.", code: "not_configured" });
    let who = ip(req), uid = null;
    if (loginOn()) {
      uid = await userFrom(req);
      if (!uid) return json(res, 401, { error: "Please sign in to use AI features.", code: "login_required" });
      who = uid;
    }
    if (limited(who)) return json(res, 429, { error: "Too many AI requests. Wait a minute and try again.", code: "rate_limited" });
    let payload;
    try { payload = JSON.parse(await body(req)); } catch (e) { return json(res, 400, { error: "Invalid request.", code: "bad_request" }); }
    const mode = PROMPTS[payload.mode] ? payload.mode : "bullets";
    const text = String(payload.text || payload.bullets || "").trim().slice(0, 3000);
    if (text.length < 10) return json(res, 400, { error: "Add some content first.", code: "empty" });
    // Charge before calling the provider; refund automatically if the provider fails.
    let kind = null;
    if (uid && pay.quotaOn()) {
      try { kind = await pay.consumeScan(uid); } catch (e) { return json(res, 502, { error: "Could not check your scan balance. Try again.", code: "db" }); }
      if (kind === "none") return json(res, 402, { error: pay.paymentsOn() ? "You have used your free scan. Buy a scan pack to continue." : "You have used your free scans.", code: "payment_required" });
    }
    const refund = () => (kind ? pay.refundScan(uid, kind).catch(() => {}) : null);
    const cap = overDailyCap(uid || who);
    if (cap) { await refund(); return json(res, 429, { error: cap === "site" ? "AI is busy today. Please try again tomorrow." : "You have reached today's AI limit. Try again tomorrow.", code: "daily_cap" }); }
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 30000);
    try {
      const r = await callLLM(c, PROMPTS[mode](text, String(payload.jd || "").slice(0, 3000)), ctl.signal);
      if (!r.ok) {
        await refund();
        // Provider error text is never forwarded to browsers (it can echo parts of keys or internals); details go to the server log only.
        console.error("AI provider error", r.status);
        const hint = r.status === 401 || r.status === 403 ? "The AI service rejected our credentials. Please tell the site owner." : r.status === 404 ? "The AI model is not available. Please tell the site owner." : r.status === 429 ? "The AI service is busy. Wait a minute and retry." : "The AI service had a problem. Try again.";
        return json(res, 502, { error: hint, code: "provider_" + r.status });
      }
      if (!r.text) { await refund(); return json(res, 502, { error: "The provider returned an empty answer.", code: "empty_answer" }); }
      return json(res, 200, { text: r.text.trim(), mode, model: c.model });
    } catch (e) {
      await refund();
      return json(res, 504, { error: e.name === "AbortError" ? "The AI provider took too long (30s). Try again." : "Could not reach the AI provider. Check your internet and LLM_BASE_URL.", code: "network" });
    } finally { clearTimeout(timer); }
  }
  if (isApi) return json(res, 404, { error: "Not found", code: "not_found" });
  const name = url === "/" ? "index.html" : url.slice(1);
  if (req.method === "GET" && (STATIC.has(name) || /^vendor\/[\w.-]+\.(js|txt)$/.test(name))) {
    const stream = fs.createReadStream(path.join(__dirname, name));
    stream.on("error", () => { if (!res.headersSent) res.writeHead(404); res.end(); });
    stream.on("open", () => { res.writeHead(200, Object.assign({ "Content-Type": TYPES[path.extname(name)] || "text/plain", "Cache-Control": name.startsWith("vendor/") ? "public, max-age=86400" : "no-cache" }, secHeaders(req))); stream.pipe(res); });
    return;
  }
  res.writeHead(404, secHeaders(req)); res.end("Not found");
}
const server = http.createServer((req, res) => {
  handle(req, res).catch(e => { console.error("Unhandled error:", e && e.message); if (!res.headersSent) { try { json(res, 500, { error: "Something went wrong. Please try again.", code: "server" }); } catch (x) { res.end(); } } else res.end(); });
});
server.headersTimeout = 15000; server.requestTimeout = 30000; server.keepAliveTimeout = 5000;
process.on("unhandledRejection", e => console.error("Unhandled rejection:", e && e.message));
server.listen(process.env.PORT || 3000, process.env.HOST || "127.0.0.1", () => console.log("ResumeIQ on http://localhost:" + (process.env.PORT || 3000) + ((cfg().key || isLocal(cfg().base)) ? " (AI enabled, model " + cfg().model + ")" : " (AI disabled: no LLM_API_KEY in .env)")));
