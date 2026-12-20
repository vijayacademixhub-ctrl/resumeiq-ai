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
const cfg = () => ({
  key: process.env.LLM_API_KEY || "",
  base: (process.env.LLM_BASE_URL || "https://integrate.api.nvidia.com/v1").replace(/\/$/, ""),
  model: process.env.LLM_MODEL || "meta/llama-3.1-70b-instruct"
});
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webmanifest": "application/manifest+json", ".md": "text/plain; charset=utf-8" };
const STATIC = new Set(["index.html", "styles.css", "app.js", "analyzer.js", "career.js", "data.js", "icons.js", "keyword-map.js", "parsers.js", "report.js", "roles.js", "builder.js", "auth.js", "manifest.webmanifest", "PRIVACY.md"]);

function json(res, code, obj) { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(obj)); }
function body(req) { return new Promise((ok, no) => { let b = ""; req.on("data", d => { b += d; if (b.length > 50000) { no(new Error("too large")); req.destroy(); } }); req.on("end", () => ok(b)); }); }

const sb = () => ({ url: (process.env.SUPABASE_URL || "").replace(/\/$/, ""), anon: process.env.SUPABASE_ANON_KEY || "" });
const loginOn = () => !!(sb().url && sb().anon);       // login becomes mandatory for AI only once Supabase is configured
const tokenCache = new Map();                          // token -> { id, exp }
async function userFrom(req) {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || ""); if (!m) return null;
  const tok = m[1], hit = tokenCache.get(tok);
  if (hit && hit.exp > Date.now()) return hit.id;
  try {
    const r = await fetch(sb().url + "/auth/v1/user", { headers: { Authorization: "Bearer " + tok, apikey: sb().anon } });
    if (!r.ok) return null;
    const u = await r.json(); if (!u || !u.id) return null;
    tokenCache.set(tok, { id: u.id, exp: Date.now() + 60000 }); return u.id;
  } catch (e) { return null; }
}
const hits = new Map(); // ip -> [timestamps]; tiny per-minute limiter so a shared laptop/LAN cannot burn the free quota
function limited(ip) {
  const now = Date.now(), arr = (hits.get(ip) || []).filter(t => now - t < 60000);
  arr.push(now); hits.set(ip, arr); return arr.length > 12;
}
const PROMPTS = {
  bullets: (t, jd) => `Rewrite these resume bullets to be concise, action-verb led and ATS-friendly. Keep every fact true; do NOT invent numbers, tools or employers. Where a metric is missing, leave a [metric] placeholder. Mirror wording from the job description only where it is truthful. Return one bullet per line, no numbering, no preamble.\n\nJob description:\n${jd}\n\nBullets:\n${t}`,
  summary: (t, jd) => `Write a 2-3 sentence professional summary (max 60 words) for a student resume using ONLY the facts below. No invented numbers. Tailor to the job description where truthful. Return the summary text only.\n\nJob description:\n${jd}\n\nResume facts:\n${t}`
};

http.createServer(async (req, res) => {
  const url = req.url.split("?")[0];
  if (req.method === "GET" && url === "/api/status") { const c = cfg(); return json(res, 200, { ai: !!(c.key || isLocal(c.base)), model: c.model, modes: Object.keys(PROMPTS), loginRequired: loginOn() }); }
  // Public-by-design values (the Supabase anon key is meant for browsers); still kept in .env, never in the repo.
  if (req.method === "GET" && url === "/api/config") return json(res, 200, loginOn() ? { supabaseUrl: sb().url, supabaseAnonKey: sb().anon } : {});
  if (req.method === "POST" && url === "/api/improve") {
    const c = cfg();
    if (!c.key && !isLocal(c.base)) return json(res, 503, { error: "AI is not configured. Add LLM_API_KEY to .env and restart the server.", code: "not_configured" });
    let who = req.socket.remoteAddress;
    if (loginOn()) {
      const uid = await userFrom(req);
      if (!uid) return json(res, 401, { error: "Please sign in to use AI features.", code: "login_required" });
      who = uid;
    }
    if (limited(who)) return json(res, 429, { error: "Too many AI requests. Wait a minute and try again.", code: "rate_limited" });
    let payload;
    try { payload = JSON.parse(await body(req)); } catch (e) { return json(res, 400, { error: "Invalid request.", code: "bad_request" }); }
    const mode = PROMPTS[payload.mode] ? payload.mode : "bullets";
    const text = String(payload.text || payload.bullets || "").trim().slice(0, 3000);
    if (text.length < 10) return json(res, 400, { error: "Add some content first.", code: "empty" });
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 30000);
    try {
      const r = await fetch(c.base + "/chat/completions", {
        method: "POST", signal: ctl.signal, headers: { "Content-Type": "application/json", Authorization: "Bearer " + (c.key || "local") },
        body: JSON.stringify({ model: c.model, temperature: 0.3, max_tokens: 600, messages: [{ role: "user", content: PROMPTS[mode](text, String(payload.jd || "").slice(0, 3000)) }] })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        const hint = r.status === 401 || r.status === 403 ? "The provider rejected the API key. Check LLM_API_KEY in .env." : r.status === 404 ? "Model not found. Change LLM_MODEL in .env." : r.status === 429 ? "Provider rate limit reached. Wait and retry." : ((j.error && j.error.message) || j.detail || "Provider error " + r.status);
        return json(res, 502, { error: hint, code: "provider_" + r.status });
      }
      const out = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
      if (!out) return json(res, 502, { error: "The provider returned an empty answer.", code: "empty_answer" });
      return json(res, 200, { text: out.trim(), mode, model: c.model });
    } catch (e) {
      return json(res, 504, { error: e.name === "AbortError" ? "The AI provider took too long (30s). Try again." : "Could not reach the AI provider. Check your internet and LLM_BASE_URL.", code: "network" });
    } finally { clearTimeout(timer); }
  }
  const name = url === "/" ? "index.html" : url.slice(1);
  if (req.method === "GET" && (STATIC.has(name) || /^vendor\/[\w.-]+\.(js|txt)$/.test(name))) {
    res.writeHead(200, { "Content-Type": TYPES[path.extname(name)] || "text/plain", "X-Content-Type-Options": "nosniff" });
    return fs.createReadStream(path.join(__dirname, name)).pipe(res);
  }
  res.writeHead(404); res.end("Not found");
}).listen(process.env.PORT || 3000, process.env.HOST || "127.0.0.1", () => console.log("ResumeIQ on http://localhost:" + (process.env.PORT || 3000) + ((cfg().key || isLocal(cfg().base)) ? " (AI enabled, model " + cfg().model + ")" : " (AI disabled: no LLM_API_KEY in .env)")));
