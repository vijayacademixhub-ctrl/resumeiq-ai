// Run: node tests/payments.test.js  - spins up fake Supabase + Razorpay + LLM servers and the real server.js.
const http = require("http"), { spawn } = require("child_process"), assert = require("assert"), crypto = require("crypto"), path = require("path");
const hmac = (s, d) => crypto.createHmac("sha256", s).update(d).digest("hex");
const state = { profiles: {}, payments: {}, orders: {}, llm: 0, llmFail: false };
const prof = id => (state.profiles[id] = state.profiles[id] || { credits: 0, free_scans_used: 0 });
function serve(port, fn) { return new Promise(ok => { const s = http.createServer((q, r) => { let b = ""; q.on("data", d => b += d); q.on("end", () => fn(q, r, b)); }).listen(port, () => ok(s)); }); }
const send = (r, c, o) => { r.writeHead(c, { "Content-Type": "application/json" }); r.end(JSON.stringify(o)); };
const SECRET = "test_secret", WH = "wh_secret";

(async () => {
  const fake = await serve(4701, (q, r, b) => {
    const u = q.url;
    if (u === "/auth/v1/user") return q.headers.authorization === "Bearer tokA" ? send(r, 200, { id: "userA", email: "a@jainuniversity.ac.in", email_confirmed_at: "2026-01-01" }) : q.headers.authorization === "Bearer tokB" ? send(r, 200, { id: "userB", email: "b@jainuniversity.ac.in", email_confirmed_at: "2026-01-01" }) : send(r, 401, {});
    if (u.startsWith("/rest/v1/rpc/consume_scan")) { const a = JSON.parse(b), p = prof(a.p_user); if (p.free_scans_used < a.p_free_limit) { p.free_scans_used++; return send(r, 200, "free"); } if (p.credits > 0) { p.credits--; return send(r, 200, "paid"); } return send(r, 200, "none"); }
    if (u.startsWith("/rest/v1/rpc/refund_scan")) { const a = JSON.parse(b), p = prof(a.p_user); a.p_kind === "free" ? p.free_scans_used-- : p.credits++; return send(r, 200, null); }
    if (u.startsWith("/rest/v1/rpc/add_credits")) { const a = JSON.parse(b); if (state.payments[a.p_payment]) return send(r, 200, false); state.payments[a.p_payment] = 1; prof(a.p_user).credits += a.p_credits; return send(r, 200, true); }
    if (u.startsWith("/rest/v1/profiles")) { const id = decodeURIComponent(u.split("eq.")[1].split("&")[0]); return send(r, 200, [prof(id)]); }
    if (u === "/v1/orders" && q.method === "POST") { const o = JSON.parse(b), id = "order_" + Object.keys(state.orders).length; state.orders[id] = Object.assign({ id, status: "created", amount_paid: 0 }, o); return send(r, 200, state.orders[id]); }
    if (u.startsWith("/v1/orders/")) { const o = state.orders[u.split("/").pop()]; return o ? send(r, 200, o) : send(r, 404, { error: { description: "nf" } }); }
    if (u === "/v1/messages" || u === "/chat/completions") { state.llm++; if (state.llmFail) return send(r, 500, { error: { message: "boom" } }); return send(r, 200, u === "/v1/messages" ? { content: [{ text: "claude bullet" }] } : { choices: [{ message: { content: "ok bullet" } }] }); }
    send(r, 404, {});
  });
  const env = Object.assign({}, process.env, { PORT: "4702", LLM_API_KEY: "k", LLM_BASE_URL: "http://localhost:4701", SUPABASE_URL: "http://localhost:4701", SUPABASE_ANON_KEY: "anon", SUPABASE_SERVICE_KEY: "svc",
    FREE_SCANS: "1", PACK_SCANS: "5", PACK_PRICE_INR: "49", RAZORPAY_KEY_ID: "rzp_test_x", RAZORPAY_KEY_SECRET: SECRET, RAZORPAY_WEBHOOK_SECRET: WH, RAZORPAY_API_BASE: "http://localhost:4701" });
  const srv = spawn("node", [path.join(__dirname, "..", "server.js")], { env, stdio: "ignore" });
  await new Promise(r => setTimeout(r, 900));
  const call = async (p, tok, body, extra) => { const r = await fetch("http://localhost:4702" + p, { method: body === undefined ? "GET" : "POST", headers: Object.assign({ "Content-Type": "application/json" }, tok ? { Authorization: "Bearer " + tok } : {}, extra || {}), body: typeof body === "string" ? body : body ? JSON.stringify(body) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
  const AI = { text: "Built Excel reports for managers weekly" };
  try {
    assert.strictEqual((await call("/api/improve", null, AI)).s, 401, "needs login");
    assert.strictEqual((await call("/api/improve", "tokA", AI)).s, 200, "first scan free");
    let r = await call("/api/improve", "tokA", AI); assert.strictEqual(r.s, 402); assert.strictEqual(r.j.code, "payment_required");
    // provider failure refunds the scan
    state.llmFail = true; r = await call("/api/improve", "tokB", AI); assert.strictEqual(r.s, 502); state.llmFail = false;
    assert.strictEqual(prof("userB").free_scans_used, 0, "failed call must not use the free scan");
    // checkout -> pay -> verify
    const co = await call("/api/checkout", "tokA", {}); assert.strictEqual(co.s, 200); assert.strictEqual(co.j.amount, 4900);
    assert.strictEqual(co.j.keyId, "rzp_test_x"); assert(!JSON.stringify(co.j).includes(SECRET), "secret must not leak");
    const order = state.orders[co.j.orderId]; order.status = "paid"; order.amount_paid = order.amount;
    const bad = await call("/api/payment/verify", "tokA", { razorpay_order_id: order.id, razorpay_payment_id: "pay_1", razorpay_signature: "nope" }); assert.strictEqual(bad.s, 400);
    const other = await call("/api/payment/verify", "tokB", { razorpay_order_id: order.id, razorpay_payment_id: "pay_1", razorpay_signature: hmac(SECRET, order.id + "|pay_1") }); assert.strictEqual(other.s, 400, "another user cannot claim the order");
    const sig = hmac(SECRET, order.id + "|pay_1");
    assert.strictEqual((await call("/api/payment/verify", "tokA", { razorpay_order_id: order.id, razorpay_payment_id: "pay_1", razorpay_signature: sig })).s, 200);
    assert.strictEqual(prof("userA").credits, 5);
    // verify again + webhook for the same payment must not double-credit
    await call("/api/payment/verify", "tokA", { razorpay_order_id: order.id, razorpay_payment_id: "pay_1", razorpay_signature: sig });
    const raw = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_1", order_id: order.id } } } });
    assert.strictEqual((await call("/api/razorpay-webhook", null, raw, { "x-razorpay-signature": hmac(WH, raw) })).s, 200);
    assert.strictEqual((await call("/api/razorpay-webhook", null, raw, { "x-razorpay-signature": "bad" })).s, 400);
    assert.strictEqual(prof("userA").credits, 5, "no double credit");
    // paid scan consumes a credit
    assert.strictEqual((await call("/api/improve", "tokA", AI)).s, 200); assert.strictEqual(prof("userA").credits, 4);
    const me = await call("/api/me", "tokA"); assert.strictEqual(me.j.credits, 4); assert.strictEqual(me.j.pack.priceInr, 49); assert.strictEqual(me.j.test, true);
    console.log("payments tests passed");
  } finally { srv.kill(); fake.close(); }
  // Claude (Anthropic) wire format
  const env2 = Object.assign({}, env, { PORT: "4703", LLM_PROVIDER: "anthropic", LLM_BASE_URL: "http://localhost:4701/v1", SUPABASE_URL: "", SUPABASE_ANON_KEY: "", SUPABASE_SERVICE_KEY: "" });
  const fake2 = await serve(4701, (q, r) => (q.url === "/v1/messages" && q.headers["x-api-key"] === "k" && q.headers["anthropic-version"] ? send(r, 200, { content: [{ text: "claude bullet" }] }) : send(r, 404, {})));
  const srv2 = spawn("node", [path.join(__dirname, "..", "server.js")], { env: env2, stdio: "ignore" });
  await new Promise(r => setTimeout(r, 900));
  try { const r = await fetch("http://localhost:4703/api/improve", { method: "POST", body: JSON.stringify(AI) }); const j = await r.json(); assert.strictEqual(j.text, "claude bullet"); console.log("claude provider test passed"); }
  finally { srv2.kill(); fake2.close(); }
})().catch(e => { console.error("FAILED:", e.message); process.exit(1); });
