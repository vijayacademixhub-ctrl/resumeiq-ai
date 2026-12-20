/* builder.js — ATS-friendly resume builder (single-column, plain headings, standard fonts).
   Produces plain text that feeds the existing analyzer, and a print-ready preview. */
(function () {
  const $ = id => document.getElementById(id);
  const KEY = "resumeiq-builder-v1";
  const EMPTY = { name: "", email: "", phone: "", location: "", links: "", summary: "", skills: "",
    education: [{ school: "", degree: "", dates: "", detail: "" }],
    experience: [{ role: "", org: "", dates: "", bullets: "" }],
    projects: [{ name: "", tech: "", bullets: "" }],
    certs: "" };
  let data = JSON.parse(JSON.stringify(EMPTY));
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) data = Object.assign(data, s); } catch (e) {}

  const esc = s => String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const lines = s => String(s || "").split("\n").map(x => x.replace(/^[\s•\-*]+/, "").trim()).filter(Boolean);
  const GROUPS = {
    education: [["school", "Institution"], ["degree", "Degree / Programme"], ["dates", "Dates"], ["detail", "CGPA / Highlights"]],
    experience: [["role", "Role / Title"], ["org", "Organisation"], ["dates", "Dates"], ["bullets", "Achievements (one per line)", true]],
    projects: [["name", "Project name"], ["tech", "Tools / Technologies"], ["bullets", "What you did and the result (one per line)", true]]
  };
  const SIMPLE = [["name", "Full name"], ["email", "Email"], ["phone", "Phone"], ["location", "City, State"], ["links", "LinkedIn / GitHub / Portfolio"]];

  function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {} }

  function buildForm() {
    let h = '<div class="bf-grid">' + SIMPLE.map(([k, l]) =>
      `<label class="bf-f"><span>${l}</span><input data-k="${k}" value="${esc(data[k])}" autocomplete="off"></label>`).join("") + "</div>";
    h += `<label class="bf-f"><span>Professional summary (2–3 lines, tailored to the role) <button type="button" class="bf-aibtn" data-ai="summary" hidden>✨ Write with AI</button></span><textarea data-k="summary" rows="3">${esc(data.summary)}</textarea></label><div class="bf-ai-out" data-out="summary" hidden></div>`;
    h += `<label class="bf-f"><span>Skills (comma separated)</span><textarea data-k="skills" rows="2">${esc(data.skills)}</textarea></label>`;
    for (const g of Object.keys(GROUPS)) {
      h += `<h4 class="bf-h">${g[0].toUpperCase() + g.slice(1)}</h4>`;
      data[g].forEach((item, i) => {
        h += `<div class="bf-item"><div class="bf-grid">` + GROUPS[g].map(([k, l, big]) =>
          big ? `<label class="bf-f bf-wide"><span>${l} <button type="button" class="bf-aibtn" data-ai="bullets" data-g="${g}" data-i="${i}" hidden>✨ Improve with AI</button></span><textarea data-k="${k}" data-g="${g}" data-i="${i}" rows="3">${esc(item[k])}</textarea></label><div class="bf-ai-out bf-wide" data-out="${g}:${i}" hidden></div>`
              : `<label class="bf-f"><span>${l}</span><input data-g="${g}" data-i="${i}" data-k="${k}" value="${esc(item[k])}"></label>`).join("") +
          `</div><button type="button" class="btn btn-ghost btn-sm" data-rm="${g}:${i}">Remove</button></div>`;
      });
      h += `<button type="button" class="btn btn-ghost btn-sm" data-add="${g}">+ Add ${g === "education" ? "education" : g === "experience" ? "experience" : "project"}</button>`;
    }
    h += `<label class="bf-f"><span>Certifications (one per line)</span><textarea data-k="certs" rows="2">${esc(data.certs)}</textarea></label>`;
    $("bForm").innerHTML = h;
    if (aiOn) $("bForm").querySelectorAll(".bf-aibtn").forEach(x => x.hidden = false);
  }
  let aiOn = false;
  function toast(msg, bad) {
    const t = document.createElement("div"); t.className = "toast" + (bad ? " bad" : ""); t.setAttribute("role", "status"); t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 4200);
  }

  function toText() {
    const o = [], d = data;
    o.push(d.name);
    o.push([d.email, d.phone, d.location, d.links].filter(Boolean).join(" | "));
    if (d.summary.trim()) o.push("", "SUMMARY", d.summary.trim());
    if (d.skills.trim()) o.push("", "SKILLS", d.skills.trim());
    const ex = d.experience.filter(e => e.role || e.org || e.bullets);
    if (ex.length) { o.push("", "EXPERIENCE"); ex.forEach(e => { o.push([e.role, e.org, e.dates].filter(Boolean).join(" | ")); lines(e.bullets).forEach(b => o.push("- " + b)); }); }
    const pr = d.projects.filter(p => p.name || p.bullets);
    if (pr.length) { o.push("", "PROJECTS"); pr.forEach(p => { o.push([p.name, p.tech].filter(Boolean).join(" | ")); lines(p.bullets).forEach(b => o.push("- " + b)); }); }
    const ed = d.education.filter(e => e.school || e.degree);
    if (ed.length) { o.push("", "EDUCATION"); ed.forEach(e => o.push([e.degree, e.school, e.dates, e.detail].filter(Boolean).join(" | "))); }
    if (d.certs.trim()) { o.push("", "CERTIFICATIONS"); lines(d.certs).forEach(c => o.push("- " + c)); }
    return o.join("\n");
  }

  function toHtml() {
    const d = data, sec = (t, body) => body ? `<section><h2>${t}</h2>${body}</section>` : "";
    const ul = s => lines(s).length ? "<ul>" + lines(s).map(b => `<li>${esc(b)}</li>`).join("") + "</ul>" : "";
    const head = `<h1>${esc(d.name) || "Your Name"}</h1><p class="rc">${[d.email, d.phone, d.location, d.links].filter(Boolean).map(esc).join(" | ")}</p>`;
    const ex = d.experience.filter(e => e.role || e.org || e.bullets).map(e =>
      `<div class="ri"><p><b>${esc(e.role)}</b>${e.org ? ", " + esc(e.org) : ""}<span>${esc(e.dates)}</span></p>${ul(e.bullets)}</div>`).join("");
    const pr = d.projects.filter(p => p.name || p.bullets).map(p =>
      `<div class="ri"><p><b>${esc(p.name)}</b>${p.tech ? " — " + esc(p.tech) : ""}</p>${ul(p.bullets)}</div>`).join("");
    const ed = d.education.filter(e => e.school || e.degree).map(e =>
      `<div class="ri"><p><b>${esc(e.degree)}</b>${e.school ? ", " + esc(e.school) : ""}<span>${esc(e.dates)}</span></p>${e.detail ? `<p>${esc(e.detail)}</p>` : ""}</div>`).join("");
    return head + sec("Summary", d.summary.trim() ? `<p>${esc(d.summary.trim())}</p>` : "") +
      sec("Skills", d.skills.trim() ? `<p>${esc(d.skills.trim())}</p>` : "") +
      sec("Experience", ex) + sec("Projects", pr) + sec("Education", ed) + sec("Certifications", ul(d.certs));
  }

  // Builder-specific ATS hygiene checks (the analyzer scores content; these check formatting-level risks).
  function hygiene() {
    const d = data, out = [];
    const chk = (ok, msg) => out.push({ ok, msg });
    chk(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email.trim()), "Valid email address present");
    chk(d.phone.replace(/\D/g, "").length >= 10, "Phone number with at least 10 digits");
    chk(d.summary.trim().split(/\s+/).filter(Boolean).length >= 20, "Summary of roughly 20+ words");
    chk(d.skills.split(",").filter(s => s.trim()).length >= 6, "At least 6 skills listed");
    const bl = d.experience.flatMap(e => lines(e.bullets)).concat(d.projects.flatMap(p => lines(p.bullets)));
    chk(bl.length >= 4, "At least 4 achievement bullets across experience and projects");
    chk(bl.length > 0 && bl.filter(b => /\d/.test(b)).length / bl.length >= 0.4, "40%+ of bullets contain a number or metric");
    chk(bl.every(b => b.split(/\s+/).length <= 30), "No bullet longer than 30 words");
    chk(d.education.some(e => e.school && e.degree), "Education with institution and degree");
    return out;
  }

  function refresh(rebuildForm) {
    save();
    $("bPreview").innerHTML = toHtml();
    $("bPreview").className = "resume-paper tpl-" + (data.tpl || "classic");
    $("bTemplate").value = data.tpl || "classic";
    // A4 content height at 96dpi minus 2x18mm margins ~ 1047px; estimate pages from preview height at print width.
    const pages = Math.max(1, Math.ceil($("bPreview").scrollHeight / 1000));
    $("bPages").textContent = pages === 1 ? "Fits on 1 page" : "About " + pages + " pages - trim to 1 page for freshers";
    $("bPages").style.color = pages === 1 ? "var(--success)" : "var(--warning)";
    const jd = $("bJd").value.trim(), txt = toText();
    let h = "";
    if (jd.length >= 40 && txt.length >= 40) {
      const r = analyze(txt, jd);
      h += `<div class="bs-score"><b>${r.scores.overall}%</b><span>${esc(r.rating.label)} · ${r.matched.length}/${r.summary.totalCount} JD skills matched</span></div>`;
      if (r.missing.length) h += `<p class="small muted">Missing from your resume: ${r.missing.slice(0, 8).map(m => `<b>${esc(m.skill)}</b>`).join(", ")}. Add only what is genuinely true.</p>`;
    } else h += `<p class="small muted">Paste a job description below to see your match score live.</p>`;
    const hy = hygiene(), done = hy.filter(c => c.ok).length;
    h += `<div class="bs-bar" role="progressbar" aria-valuenow="${done}" aria-valuemin="0" aria-valuemax="${hy.length}" aria-label="Resume readiness"><i style="width:${done / hy.length * 100}%"></i></div><p class="small muted">Resume readiness: ${done} of ${hy.length} checks passed</p>`;
    h += '<ul class="bs-list">' + hy.map(c => `<li class="${c.ok ? "ok" : "no"}">${c.ok ? "✓" : "✗"} ${c.msg}</li>`).join("") + "</ul>";
    $("bScore").innerHTML = h;
    if (rebuildForm) buildForm();
  }

  $("bForm").addEventListener("input", e => {
    const t = e.target, k = t.dataset.k; if (!k) return;
    if (t.dataset.g) data[t.dataset.g][+t.dataset.i][k] = t.value; else data[k] = t.value;
    refresh(false);
  });
  $("bForm").addEventListener("click", e => {
    const add = e.target.dataset.add, rm = e.target.dataset.rm;
    if (add) { data[add].push(JSON.parse(JSON.stringify(EMPTY[add][0]))); refresh(true); }
    if (rm) { const [g, i] = rm.split(":"); data[g].splice(+i, 1); if (!data[g].length) data[g].push(JSON.parse(JSON.stringify(EMPTY[g][0]))); refresh(true); }
  });
  $("bTemplate").addEventListener("change", e => { data.tpl = e.target.value; refresh(false); });
  $("bJd").addEventListener("input", () => refresh(false));
  $("bSample").addEventListener("click", () => {
    data = { name: "Aarav Sharma", email: "aarav.sharma@example.com", phone: "+91 98765 43210", location: "Bengaluru, Karnataka", links: "linkedin.com/in/aarav-sharma",
      summary: "MBA Business Analytics candidate with a B.E. in Computer Science and hands-on experience in Excel, SQL and Power BI dashboards. Seeking a data analyst role to turn operational data into decisions.",
      skills: "Excel, SQL, Power BI, Python, Data Analysis, Data Visualization, Statistics, Communication",
      education: [{ school: "Jain University (CMS Business School)", degree: "MBA, Business Analytics", dates: "2024 – 2026", detail: "CGPA 8.2" }],
      experience: [{ role: "Data Analyst Intern", org: "Sample Manufacturing Pvt Ltd", dates: "May 2025 – Jul 2025", bullets: "Built Excel and SQL reports that cut weekly reporting time by 40%\nAnalysed sales data for 12 product lines and flagged 3 underperforming segments" }],
      projects: [{ name: "Sales and Employee Performance Analytics", tech: "Excel, SQL, Power BI", bullets: "Surveyed 120 employees and analysed performance against sales output\nDesigned a dashboard used by 4 managers to track monthly targets" }],
      certs: "Google Data Analytics Certificate" };
    $("bJd").value = SAMPLE_JD; refresh(true);
  });
  $("bReset").addEventListener("click", () => { if (confirm("Clear everything in the builder? This cannot be undone.")) { data = JSON.parse(JSON.stringify(EMPTY)); refresh(true); } });
  $("bPrint").addEventListener("click", () => { document.body.classList.add("print-resume"); window.print(); setTimeout(() => document.body.classList.remove("print-resume"), 500); });
  $("bAnalyze").addEventListener("click", () => {
    $("resumeInput").value = toText(); $("jdInput").value = $("bJd").value;
    ["resumeInput", "jdInput"].forEach(id => $(id).dispatchEvent(new Event("input")));
    $("analyze").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  $("bTxt").addEventListener("click", () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([toText()], { type: "text/plain" }));
    a.download = (data.name || "resume").replace(/\s+/g, "_") + ".txt"; a.click(); URL.revokeObjectURL(a.href);
  });
  // Optional AI assist: buttons appear only when server.js reports a configured provider.
  fetch("/api/status").then(r => r.ok ? r.json() : null).then(s => {
    if (s && s.ai) { aiOn = true; $("bForm").querySelectorAll(".bf-aibtn").forEach(x => x.hidden = false); }
  }).catch(() => {});
  $("bForm").addEventListener("click", async e => {
    const btn = e.target.closest(".bf-aibtn"); if (!btn) return;
    if (window.requireLogin && window.requireLogin()) return; // redirects to Google sign-in when login is enabled
    const mode = btn.dataset.ai, g = btn.dataset.g, i = btn.dataset.i;
    let text;
    if (mode === "summary") {
      text = ["Skills: " + data.skills].concat(data.education.map(x => [x.degree, x.school].join(" ")), data.experience.map(x => x.role + " " + x.org + ": " + x.bullets), data.projects.map(x => x.name + ": " + x.bullets)).join("\n");
    } else text = data[g][+i].bullets;
    if (!text || text.replace(/\W/g, "").length < 10) { toast("Add a little content first, then try again.", true); return; }
    const out = $("bForm").querySelector(`[data-out="${mode === "summary" ? "summary" : g + ":" + i}"]`), label = btn.textContent;
    btn.disabled = true; btn.textContent = "Working...";
    try {
      const r = await fetch("/api/improve", { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, window.authHeader ? window.authHeader() : {}), body: JSON.stringify({ mode, text, jd: $("bJd").value }) });
      const j = await r.json();
      if (window.billingRefresh) window.billingRefresh();
      if (!r.ok) throw new Error(j.error || "AI request failed"); // payment_required shows the message; the Buy button is in the top bar
      out.hidden = false;
      out.innerHTML = `<p class="small muted">AI suggestion - check every fact before using it.</p><pre>${esc(j.text)}</pre><div class="builder-actions"><button type="button" class="btn btn-primary btn-sm" data-use>Use this</button><button type="button" class="btn btn-ghost btn-sm" data-dismiss>Dismiss</button></div>`;
      out.dataset.text = j.text;
    } catch (err) { toast(err.message, true); }
    btn.disabled = false; btn.textContent = label;
  });
  $("bForm").addEventListener("click", e => {
    const out = e.target.closest(".bf-ai-out"); if (!out) return;
    if (e.target.dataset.dismiss !== undefined) { out.hidden = true; return; }
    if (e.target.dataset.use === undefined) return;
    const key = out.dataset.out, txt = out.dataset.text;
    if (key === "summary") data.summary = txt; else { const [g, i] = key.split(":"); data[g][+i].bullets = txt; }
    refresh(true); toast("Applied. Review it, then edit freely.");
  });
  // Mobile: switch between editing and previewing.
  document.querySelectorAll("[data-tab]").forEach(t => t.addEventListener("click", () => {
    $("builderGrid").dataset.view = t.dataset.tab;
    document.querySelectorAll("[data-tab]").forEach(x => x.setAttribute("aria-pressed", String(x === t)));
  }));
  buildForm(); refresh(false);
})();
