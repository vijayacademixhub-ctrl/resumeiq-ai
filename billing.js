/* billing.js - shows remaining scans and opens Razorpay Checkout. Inactive unless payments/quota are on. */
(function () {
  const $ = id => document.getElementById(id);
  let info = null;
  function toast(msg, bad) {
    const t = document.createElement("div"); t.className = "toast" + (bad ? " bad" : ""); t.setAttribute("role", "status"); t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 5000);
  }
  async function api(path, opts) {
    const r = await fetch(path, Object.assign({ headers: Object.assign({ "Content-Type": "application/json" }, window.authHeader ? window.authHeader() : {}) }, opts));
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "Request failed"); return j;
  }
  async function refresh() {
    const el = $("billingBox"); if (!el) return;
    if (!window.authState || !window.authState().signedIn) { el.hidden = true; return; }
    try { info = await api("/api/me"); } catch (e) { el.hidden = true; return; }
    if (info.freeLeft === undefined) { el.hidden = true; return; }
    el.hidden = false;
    const left = info.freeLeft + info.credits;
    el.innerHTML = `<span class="small muted" title="Free scans plus paid scans">${left} AI scan${left === 1 ? "" : "s"} left</span>` +
      (info.payments && info.pack ? `<button type="button" class="btn btn-primary btn-sm" id="buyBtn">Buy ${info.pack.scans} scans - Rs ${info.pack.priceInr}${info.test ? " (test)" : ""}</button>` : "");
    const b = $("buyBtn"); if (b) b.addEventListener("click", buy);
  }
  function loadCheckout() {
    return new Promise((ok, no) => { if (window.Razorpay) return ok(); const s = document.createElement("script"); s.src = "https://checkout.razorpay.com/v1/checkout.js"; s.onload = ok; s.onerror = () => no(new Error("Could not load the payment window. Check your internet connection.")); document.head.appendChild(s); });
  }
  async function buy() {
    try {
      const o = await api("/api/checkout", { method: "POST", body: "{}" });
      await loadCheckout();
      new window.Razorpay({ key: o.keyId, amount: o.amount, currency: o.currency, name: o.name, description: o.description, order_id: o.orderId,
        handler: async resp => { try { await api("/api/payment/verify", { method: "POST", body: JSON.stringify(resp) }); toast("Payment received. Your scans have been added."); } catch (e) { toast(e.message, true); } refresh(); },
        theme: { color: "#4F46E5" } }).open();
    } catch (e) { toast(e.message, true); }
  }
  window.billingRefresh = refresh; window.billingBuy = buy;
  window.addEventListener("resumeiq-auth", refresh);
  setTimeout(refresh, 1200);
})();
