// Run: node tests/security.test.js - attacks the real server.js with fake Supabase/LLM backends.
const http = require("http"), { spawn } = require("child_process"), assert = require("assert"), path = require("path"), fs = require("fs");
const send = (r, c, o) => { r.writeHead(c, { "Content-Type": "application/json" }); r.end(JSON.stringify(o)); };
const serve = (port, fn) => new Promise(ok => { const s = http.createServer((q, r) => { let b = ""; q.on("data", d => b += d); q.on("end", () => fn(q, r, b)); }).listen(port, () => ok(s)); });
const b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = role => b64({ alg: "HS256" }) + "." + b64({ role }) + ".sig";
let llmMode = "ok";
const start = (port, extra) => { const p = spawn("node", [path.join(__dirname, "..", "server.js")], { env: Object.assign({}, process.env, { PORT: String(port), LLM_API_KEY: "sk-SECRETKEYVALUE1234", LLM_BASE_URL: "http://localhost:4801" }, extra), stdio: "ignore" }); return p; };
const wait = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const fake = await serve(4801, (q, r) => {
    if (q.url === "/auth/v1/user") {
      const t = q.headers.authorization;
      if (t === "Bearer ok") return send(r, 200, { id: "u1", email: "s@jainuniversity.ac.in", email_confirmed_at: "x" });
      if (t === "Bearer unverified") return send(r, 200, { id: "u2", email: "x@jainuniversity.ac.in" });
      if (t === "Bearer outsider") return send(r, 200, { id: "u3", email: "x@gmail.com", email_confirmed_at: "x" });
      return send(r, 401, {});
    }
    if (q.url === "/chat/completions") return llmMode === "leak" ? send(r, 401, { error: { message: "Incorrect API key provided: sk-SECRETKEYVALUE1234" } }) : send(r, 200, { choices: [{ message: { content: "fine" } }] });
    send(r, 404, {});
  });
  const procs = [];
  try {
    // ---- 1. public server (no login) ----
    const s1 = start(4802, { SUPABASE_URL: "", SUPABASE_ANON_KEY: "" }); procs.push(s1); await wait(900);
    const g = async (p, o) => fetch("http://localhost:4802" + p, o);
    for (const p of ["/.env", "/server.js", "/payments.js", "/package.json", "/docs/supabase.sql", "/tests/security.test.js", "/.git/config", "/vendor/../.env", "/%2e%2e/.env", "/..%2fserver.js", "/vendor/SHA256SUMS"])
      assert.strictEqual((await g(p)).status, 404, "must not serve " + p);
    const home = await g("/");
    assert.strictEqual(home.status, 200);
    const csp = home.headers.get("content-security-policy") || "";
    assert(csp.includes("default-src 'self'") && csp.includes("object-src 'none'") && csp.includes("frame-ancestors 'none'") && !csp.includes("unsafe-eval") && !/script-src[^;]*unsafe-inline/.test(csp), "strict CSP");
    assert.strictEqual(home.headers.get("x-content-type-options"), "nosniff");
    assert.strictEqual(home.headers.get("x-frame-options"), "DENY");
    const api = await g("/api/status"); assert.strictEqual(api.headers.get("cache-control"), "no-store");
    assert(!(await api.text()).includes("SECRETKEY"), "status leaks nothing");
    assert.strictEqual((await g("/api/config")).status, 200); assert.deepStrictEqual(await (await g("/api/config")).json(), {});
    assert.strictEqual((await g("/api/nope")).status, 404);
    assert.strictEqual((await g("/", { method: "DELETE" })).status, 405);
    const evil = await g("/api/improve", { method: "POST", headers: { Origin: "https://evil.example", "Content-Type": "application/json" }, body: JSON.stringify({ text: "Built reports for managers" }) });
    assert.strictEqual(evil.status, 403, "cross-site POST refused");
    assert.strictEqual((await g("/api/razorpay-webhook", { method: "POST", body: "{}", headers: { "x-razorpay-signature": "x" } })).status, 400, "webhook needs a valid signature");
    llmMode = "leak";
    const leak = await g("/api/improve", { method: "POST", body: JSON.stringify({ text: "Built reports for managers" }) });
    const leakText = await leak.text(); assert.strictEqual(leak.status, 502); assert(!leakText.includes("SECRETKEY") && !leakText.includes("sk-"), "provider error text must not reach the browser");
    llmMode = "ok";
    let last; for (let i = 0; i < 125; i++) last = (await g("/api/status")).status; assert.strictEqual(last, 429, "per-IP rate limit");
    s1.kill(); console.log("security: public server checks passed");

    // ---- 2. login server ----
    const s2 = start(4803, { SUPABASE_URL: "http://localhost:4801", SUPABASE_ANON_KEY: jwt("anon"), ALLOWED_EMAIL_DOMAINS: "jainuniversity.ac.in", USER_DAILY_AI_LIMIT: "2" }); procs.push(s2); await wait(900);
    const ai = tok => fetch("http://localhost:4803/api/improve", { method: "POST", headers: { Authorization: "Bearer " + tok }, body: JSON.stringify({ text: "Built reports for managers" }) });
    assert.strictEqual((await ai("ok")).status, 200);
    assert.strictEqual((await ai("unverified")).status, 401, "unverified email refused");
    assert.strictEqual((await ai("outsider")).status, 401, "domain allow-list enforced");
    assert.strictEqual((await ai("forged")).status, 401);
    assert.strictEqual((await ai("ok")).status, 200); assert.strictEqual((await ai("ok")).status, 429, "per-user daily limit");
    s2.kill();

    // ---- 3. service key mistakenly used as the anon key must never be served ----
    const s3 = start(4804, { SUPABASE_URL: "http://localhost:4801", SUPABASE_ANON_KEY: jwt("service_role") }); procs.push(s3); await wait(900);
    assert.deepStrictEqual(await (await fetch("http://localhost:4804/api/config")).json(), {}, "service_role key must not be exposed");
    s3.kill();
    const s4 = start(4805, { SUPABASE_URL: "http://localhost:4801", SUPABASE_ANON_KEY: "sb_secret_abc123" }); procs.push(s4); await wait(900);
    assert.deepStrictEqual(await (await fetch("http://localhost:4805/api/config")).json(), {}); s4.kill();
    console.log("security: login and key-safety checks passed");

    // ---- 4. static repo checks ----
    const root = path.join(__dirname, "..");
    const gi = fs.readFileSync(path.join(root, ".gitignore"), "utf8"); assert(/^\.env$/m.test(gi), ".env is git-ignored");
    const browserFiles = ["index.html", "app.js", "auth.js", "billing.js", "builder.js", "parsers.js", "report.js"].map(f => fs.readFileSync(path.join(root, f), "utf8")).join("\n");
    for (const bad of ["SERVICE_KEY", "KEY_SECRET", "LLM_API_KEY", "WEBHOOK_SECRET"]) assert(!browserFiles.includes(bad), "browser code must not mention " + bad);
    assert(!/<script>[^<]/.test(fs.readFileSync(path.join(root, "index.html"), "utf8")), "no inline scripts (CSP)");
    const sums = fs.readFileSync(path.join(root, "vendor", "SHA256SUMS"), "utf8").trim().split("\n"), crypto = require("crypto");
    for (const line of sums) { const [h, f] = line.split(/\s+/); assert.strictEqual(crypto.createHash("sha256").update(fs.readFileSync(path.join(root, "vendor", f))).digest("hex"), h, "vendor file changed: " + f); }
    // no real-looking secret may be committed anywhere (vendor libraries and this test are excluded)
    const files = require("child_process").execSync("git ls-files", { cwd: root }).toString().split("\n").filter(f => f && !f.startsWith("vendor/") && !f.startsWith("tests/") && !/\.(png|jpg|ico)$/.test(f));
    assert(!files.includes(".env"), ".env must not be tracked");
    const rx = /(nvapi-[A-Za-z0-9_-]{20,}|sk-ant-[A-Za-z0-9_-]{20,}|sk-[A-Za-z0-9]{32,}|gsk_[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{30,}|rzp_(live|test)_[A-Za-z0-9]{10,}|sb_secret_[A-Za-z0-9_-]{10,}|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.)/;
    for (const f of files) assert(!rx.test(fs.readFileSync(path.join(root, f), "utf8")), "possible secret committed in " + f);
    console.log("security: repo checks passed");
  } finally { procs.forEach(p => p.kill()); fake.close(); }
})().catch(e => { console.error("FAILED:", e.message); process.exit(1); });
