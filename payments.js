/* payments.js - scan credits and Razorpay (test or live, decided by the keys in .env).
   Credits live in Supabase (service-role key, server only). Nothing here runs unless
   RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, SUPABASE_SERVICE_KEY and PACK_PRICE_INR are all set. */
const crypto = require("crypto");

const num = (v, d) => { const n = parseInt(v, 10); return Number.isFinite(n) && n >= 0 ? n : d; };
const E = () => process.env;
const settings = () => ({
  freeScans: num(E().FREE_SCANS, 1),
  packScans: num(E().PACK_SCANS, 5),
  packPriceInr: num(E().PACK_PRICE_INR, 0),
  keyId: E().RAZORPAY_KEY_ID || "", keySecret: E().RAZORPAY_KEY_SECRET || "", webhookSecret: E().RAZORPAY_WEBHOOK_SECRET || "",
  sbUrl: (E().SUPABASE_URL || "").replace(/\/$/, ""), sbService: E().SUPABASE_SERVICE_KEY || ""
});
const paymentsOn = () => { const s = settings(); return !!(s.keyId && s.keySecret && s.sbService && s.sbUrl && s.packPriceInr > 0 && s.packScans > 0); };
// Credits can be enforced (free scans) even before payments are on, as long as the service key exists.
const quotaOn = () => { const s = settings(); return !!(s.sbService && s.sbUrl); };

const hmac = (secret, data) => crypto.createHmac("sha256", secret).update(data).digest("hex");
function safeEq(a, b) { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); }

async function rpc(name, args) {
  const s = settings();
  const r = await fetch(s.sbUrl + "/rest/v1/rpc/" + name, { method: "POST", headers: { "Content-Type": "application/json", apikey: s.sbService, Authorization: "Bearer " + s.sbService }, body: JSON.stringify(args) });
  if (!r.ok) throw new Error("db " + name + " " + r.status);
  return r.json();
}
async function profile(uid) {
  const s = settings();
  const r = await fetch(s.sbUrl + "/rest/v1/profiles?id=eq." + encodeURIComponent(uid) + "&select=credits,free_scans_used", { headers: { apikey: s.sbService, Authorization: "Bearer " + s.sbService } });
  const rows = r.ok ? await r.json() : [];
  return rows[0] || { credits: 0, free_scans_used: 0 };
}
const consumeScan = uid => rpc("consume_scan", { p_user: uid, p_free_limit: settings().freeScans }); // 'free' | 'paid' | 'none'
const refundScan = (uid, kind) => rpc("refund_scan", { p_user: uid, p_kind: kind });

async function rzp(method, path, payload) {
  const s = settings();
  const r = await fetch((process.env.RAZORPAY_API_BASE || "https://api.razorpay.com") + path, { method, headers: { "Content-Type": "application/json", Authorization: "Basic " + Buffer.from(s.keyId + ":" + s.keySecret).toString("base64") }, body: payload ? JSON.stringify(payload) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j.error && j.error.description) || "razorpay " + r.status);
  return j;
}

// Public view for the browser: what a pack costs and what the signed-in user has left.
async function me(uid) {
  const s = settings(), p = await profile(uid);
  return { freeLeft: Math.max(0, s.freeScans - (p.free_scans_used || 0)), credits: p.credits || 0, payments: paymentsOn(),
    pack: paymentsOn() ? { scans: s.packScans, priceInr: s.packPriceInr } : null, test: /^rzp_test_/.test(s.keyId) };
}
async function checkout(uid) {
  const s = settings();
  const order = await rzp("POST", "/v1/orders", { amount: s.packPriceInr * 100, currency: "INR", receipt: "rq_" + Date.now().toString(36), notes: { uid, scans: String(s.packScans) } });
  return { orderId: order.id, amount: order.amount, currency: order.currency, keyId: s.keyId, name: "ResumeIQ", description: s.packScans + " AI scans" };
}
// Credits are granted from the order fetched from Razorpay (not from anything the browser sends).
async function grant(orderId, paymentId, expectUid) {
  const order = await rzp("GET", "/v1/orders/" + encodeURIComponent(orderId));
  const uid = order.notes && order.notes.uid, scans = parseInt(order.notes && order.notes.scans, 10);
  if (!uid || !scans) throw new Error("order has no owner");
  if (expectUid && uid !== expectUid) throw new Error("order belongs to another account");
  if (order.status !== "paid" || order.amount_paid !== order.amount) throw new Error("order not fully paid");
  return rpc("add_credits", { p_user: uid, p_credits: scans, p_payment: paymentId, p_order: orderId, p_amount: order.amount }); // idempotent
}
async function verify(uid, b) {
  const s = settings();
  if (!b.razorpay_order_id || !b.razorpay_payment_id || !b.razorpay_signature) throw new Error("missing fields");
  if (!safeEq(hmac(s.keySecret, b.razorpay_order_id + "|" + b.razorpay_payment_id), b.razorpay_signature)) throw new Error("bad signature");
  return grant(b.razorpay_order_id, b.razorpay_payment_id, uid);
}
async function webhook(raw, signature) {
  const s = settings();
  if (!s.webhookSecret || !safeEq(hmac(s.webhookSecret, raw), signature || "")) throw new Error("bad webhook signature");
  const ev = JSON.parse(raw);
  if (ev.event !== "payment.captured" && ev.event !== "order.paid") return false;
  const pay = ev.payload && ev.payload.payment && ev.payload.payment.entity;
  if (!pay) return false;
  return grant(pay.order_id, pay.id, null);
}

module.exports = { settings, paymentsOn, quotaOn, consumeScan, refundScan, me, checkout, verify, webhook, hmac };
