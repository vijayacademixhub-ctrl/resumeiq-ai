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
const STATIC = new Set(["index.html", "styles.css", "app.js", "analyzer.js", "career.js", "data.js", "icons.js", "keyword-map.js", "parsers.js", "report.js", "roles.js", "builder.js", "manifest.webmanifest", "PRIVACY.md"]);

function json(res, code, obj) { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(obj)); }
function body(req) { return new Promise((ok, no) => { let b = ""; req.on("data", d => { b += d; if (b.length > 50000) { no(new Error("too large")); req.destroy(); } }); req.on("end", () => ok(b)); }); }

http.createServer(async (req, res) => {
  const url = req.url.split("?")[0];
  if (req.method === "GET" && url === "/api/status") return json(res, 200, { ai: !!(cfg().key || isLocal(cfg().base)), model: cfg().model });
  if (req.method === "POST" && url === "/api/improve") {
    const c = cfg();
    if (!c.key && !isLocal(c.base)) return json(res, 503, { error: "AI is not configured. Add LLM_API_KEY to .env and restart." });
    try {
      const { bullets, jd } = JSON.parse(await body(req));
      const prompt = `Rewrite these resume bullets to be concise, action-verb led and ATS-friendly. Keep every fact true; do NOT invent numbers or tools. Where a metric is missing, leave a [metric] placeholder. Tailor wording to the job description only where it is truthful. Return one bullet per line, no numbering.\n\nJob description:\n${String(jd || "").slice(0, 3000)}\n\nBullets:\n${String(bullets || "").slice(0, 3000)}`;
      const r = await fetch(c.base + "/chat/completions", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + (c.key || "local") },
        body: JSON.stringify({ model: c.model, temperature: 0.3, max_tokens: 700, messages: [{ role: "user", content: prompt }] })
      });
      const j = await r.json();
      if (!r.ok) return json(res, 502, { error: (j.error && j.error.message) || j.detail || "Provider error " + r.status });
      return json(res, 200, { text: j.choices[0].message.content.trim() });
    } catch (e) { return json(res, 400, { error: e.message }); }
  }
  const name = url === "/" ? "index.html" : url.slice(1);
  if (req.method === "GET" && (STATIC.has(name) || /^vendor\/[\w.-]+\.(js|txt)$/.test(name))) {
    res.writeHead(200, { "Content-Type": TYPES[path.extname(name)] || "text/plain" });
    return fs.createReadStream(path.join(__dirname, name)).pipe(res);
  }
  res.writeHead(404); res.end("Not found");
}).listen(process.env.PORT || 3000, () => console.log("ResumeIQ on http://localhost:" + (process.env.PORT || 3000) + ((cfg().key || isLocal(cfg().base)) ? " (AI enabled)" : " (AI disabled: no LLM_API_KEY in .env)")));
