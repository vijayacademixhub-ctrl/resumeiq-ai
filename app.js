/* app.js — UI wiring, charts, animations, theme.
   Depends on data.js, keyword-map.js, analyzer.js, parsers.js, report.js, icons.js */

const $ = id => document.getElementById(id);
// Escape text before it goes into innerHTML: resume and job-description text is untrusted input.
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let lastResult = null, lastResume = "", lastJd = "";

/* ---------- Theme ---------- */
const root = document.documentElement;
function setTheme(theme) {
  root.setAttribute("data-theme", theme);
  const span = document.querySelector("#themeToggle .theme-icon");
  if (span) span.innerHTML = lucide(theme === "dark" ? "moon" : "sun");
  document.querySelector('meta[name="theme-color"]').setAttribute("content", theme === "dark" ? "#0B0F19" : "#F8FAFC");
  try { localStorage.setItem("resumeiq-theme", theme); } catch (e) {}
}
(function initTheme() {
  let saved = "dark";
  try { saved = localStorage.getItem("resumeiq-theme") || "dark"; } catch (e) {}
  setTheme(saved);
})();
$("themeToggle").addEventListener("click", () => setTheme(root.getAttribute("data-theme") === "dark" ? "light" : "dark"));

/* ---------- Navbar ---------- */
const navbar = $("navbar"), navLinks = $("navLinks"), navToggle = $("navToggle");
window.addEventListener("scroll", () => navbar.classList.toggle("scrolled", window.scrollY > 10), { passive: true });
navToggle.addEventListener("click", () => {
  const open = navLinks.classList.toggle("open");
  navToggle.setAttribute("aria-expanded", String(open));
  navToggle.innerHTML = lucide(open ? "x" : "menu");
});
navLinks.querySelectorAll("a").forEach(a => a.addEventListener("click", () => {
  navLinks.classList.remove("open");
  navToggle.setAttribute("aria-expanded", "false");
  navToggle.innerHTML = lucide("menu");
}));

/* ---------- Scroll reveal ---------- */
(function reveal() {
  const els = document.querySelectorAll("[data-reveal]");
  if (!("IntersectionObserver" in window)) { els.forEach(e => e.classList.add("in-view")); return; }
  const io = new IntersectionObserver((entries, obs) => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in-view"); obs.unobserve(e.target); } });
  }, { threshold: 0.12 });
  els.forEach(e => io.observe(e));
})();

/* ---------- Character counters ---------- */
function bindCounter(inputId, counterId) {
  const el = $(inputId), counter = $(counterId);
  const update = () => { counter.textContent = `${el.value.length.toLocaleString()} chars`; };
  el.addEventListener("input", update); update();
}
bindCounter("resumeInput", "resumeCount");
bindCounter("jdInput", "jdCount");

/* ---------- Drag & drop (PDF / DOCX / TXT) ---------- */
function setupDropzone(dropId) {
  const dz = $(dropId), targetId = dz.dataset.target;
  const input = dz.querySelector('input[type="file"]');
  const fileBox = dz.querySelector(".dz-file");
  const nameEl = dz.querySelector(".dz-file-name");
  const subEl = dz.querySelector(".dz-file-sub");
  const clearBtn = dz.querySelector(".dz-clear");
  const reset = () => { dz.classList.remove("success", "error", "loading"); fileBox.hidden = true; };

  async function handle(file) {
    if (!file) return;
    const ext = fileExt(file.name).toUpperCase();
    dz.classList.remove("success", "error"); dz.classList.add("loading");
    fileBox.hidden = false;
    nameEl.textContent = file.name;
    subEl.textContent = `${fmtFileSize(file.size)} · ${ext} · Parsing document…`;
    try {
      const { text } = await extractText(file);
      $(targetId).value = text; $(targetId).dispatchEvent(new Event("input"));
      dz.classList.remove("loading", "error"); dz.classList.add("success");
      subEl.textContent = `${fmtFileSize(file.size)} · ${ext} · Document parsed · Ready for analysis`;
    } catch (err) {
      dz.classList.remove("loading", "success"); dz.classList.add("error");
      subEl.textContent = err.message || "Couldn't read file";
      setTimeout(() => { if (dz.classList.contains("error")) reset(); }, 4500);
    }
  }

  dz.addEventListener("click", e => { if (e.target.closest(".dz-clear")) return; input.click(); });
  dz.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } });
  input.addEventListener("change", e => handle(e.target.files[0]));
  ["dragenter", "dragover"].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add("dragover"); }));
  ["dragleave", "drop"].forEach(ev => dz.addEventListener(ev, e => {
    e.preventDefault(); if (ev !== "drop" && dz.contains(e.relatedTarget)) return; dz.classList.remove("dragover");
  }));
  dz.addEventListener("drop", e => { if (e.dataTransfer.files.length) handle(e.dataTransfer.files[0]); });
  clearBtn.addEventListener("click", () => { input.value = ""; $(targetId).value = ""; $(targetId).dispatchEvent(new Event("input")); reset(); });
}
setupDropzone("resumeDrop");
setupDropzone("jdDrop");

/* ---------- Buttons ---------- */
function loadExample() {
  $("resumeInput").value = SAMPLE_RESUME; $("jdInput").value = SAMPLE_JD;
  $("resumeInput").dispatchEvent(new Event("input")); $("jdInput").dispatchEvent(new Event("input"));
  $("errorMsg").hidden = true;
}
$("exampleBtn").addEventListener("click", loadExample);
$("emptyExample").addEventListener("click", loadExample);
$("emptyAnalyze").addEventListener("click", runAnalysis);
$("demoBtn").addEventListener("click", () => {
  loadExample();
  $("analyze").scrollIntoView({ behavior: "smooth", block: "start" });
  setTimeout(runAnalysis, 500);
});
$("stickyAnalyze").addEventListener("click", () => {
  $("analyze").scrollIntoView({ behavior: "smooth", block: "start" });
  if ($("resumeInput").value.trim().length >= 40 && $("jdInput").value.trim().length >= 40) setTimeout(runAnalysis, 450);
  else setTimeout(() => $("resumeInput").focus(), 450);
});
$("clearBtn").addEventListener("click", () => {
  ["resumeInput", "jdInput", "revisedInput"].forEach(id => { if ($(id)) { $(id).value = ""; $(id).dispatchEvent(new Event("input")); } });
  ["resumeDrop", "jdDrop"].forEach(id => { const dz = $(id); dz.classList.remove("success", "error", "loading"); dz.querySelector(".dz-file").hidden = true; });
  $("results").hidden = true; $("emptyState").hidden = false; $("errorMsg").hidden = true;
  window.scrollTo({ top: $("analyze").offsetTop - 70, behavior: "smooth" });
});

/* ---------- PDF report ---------- */
$("printBtn").addEventListener("click", () => {
  if (!lastResult) return;
  try { generateReport(lastResult); }
  catch (e) { window.print(); }
});

/* ---------- Before / After compare ---------- */
$("compareBtn").addEventListener("click", () => {
  const revised = $("revisedInput").value.trim();
  const res = $("compareResult"), meta = $("cmpMeta");
  if (!lastResult) { res.hidden = false; meta.innerHTML = "<span>Run an analysis first, then compare a revised version.</span>"; $("cmpBefore").textContent = $("cmpAfter").textContent = $("cmpDelta").textContent = "—"; return; }
  if (revised.length < 40) { res.hidden = false; meta.innerHTML = "<span>Paste a longer revised resume to compare.</span>"; return; }
  const after = analyze(revised, lastJd);
  const before = lastResult.scores.overall, delta = after.scores.overall - before;
  $("cmpBefore").textContent = before + "%";
  $("cmpAfter").textContent = after.scores.overall + "%";
  $("cmpDelta").textContent = (delta >= 0 ? "+" : "") + delta + "%";
  const issuesResolved = Math.max(0, lastResult.counts.issues - after.counts.issues);
  const keywordGrowth = after.counts.matched - lastResult.counts.matched;
  meta.innerHTML =
    `<span><b>${issuesResolved}</b> issue${issuesResolved === 1 ? "" : "s"} resolved</span>` +
    `<span><b>${keywordGrowth >= 0 ? "+" : ""}${keywordGrowth}</b> more keyword${Math.abs(keywordGrowth) === 1 ? "" : "s"} matched</span>`;
  res.hidden = false;
});

$("analyzeBtn").addEventListener("click", runAnalysis);

/* ---------- Animated counter ---------- */
function countUp(el, target, suffix = "") {
  const start = performance.now(), dur = 900;
  const finalHTML = suffix === "%" ? `${target}<small>%</small>` : `${target}`;
  function frame(now) {
    const p = Math.min((now - start) / dur, 1);
    const val = Math.round((1 - Math.pow(1 - p, 3)) * target);
    el.innerHTML = suffix === "%" ? `${val}<small>%</small>` : `${val}`;
    if (p < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  setTimeout(() => { el.innerHTML = finalHTML; }, dur + 80);
}

/* ---------- Hero score ring ---------- */
function drawHeroRing(score) {
  const svg = $("heroRing"), r = 64, cx = 80, cy = 80, circ = 2 * Math.PI * r;
  svg.innerHTML = `
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--track)" stroke-width="13"/>
    <circle id="hrFill" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="url(#hrGrad)" stroke-width="13"
      stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${circ}"
      style="transition: stroke-dashoffset 1.1s ease"/>
    <defs><linearGradient id="hrGrad" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#4F46E5"/><stop offset="1" stop-color="#10B981"/></linearGradient></defs>`;
  requestAnimationFrame(() => { const f = svg.querySelector("#hrFill"); if (f) f.style.strokeDashoffset = circ * (1 - score / 100); });
}

/* ---------- Resume Health radar ---------- */
function drawRadar(health) {
  const svg = $("radar"), cats = Object.keys(health), N = cats.length, cx = 110, cy = 100, R = 68;
  const pt = (i, frac) => {
    const a = (-90 + i * 360 / N) * Math.PI / 180;
    return [cx + R * frac * Math.cos(a), cy + R * frac * Math.sin(a)];
  };
  const poly = frac => cats.map((_, i) => pt(i, frac).map(n => n.toFixed(1)).join(",")).join(" ");
  let grid = [0.25, 0.5, 0.75, 1].map(f => `<polygon points="${poly(f)}" fill="none" stroke="var(--border)" stroke-width="1"/>`).join("");
  let axes = cats.map((_, i) => { const [x, y] = pt(i, 1); return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--border)" stroke-width="1"/>`; }).join("");
  const dataPoly = cats.map((c, i) => pt(i, health[c] / 100).map(n => n.toFixed(1)).join(",")).join(" ");
  const dots = cats.map((c, i) => { const [x, y] = pt(i, health[c] / 100); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="var(--primary)"/>`; }).join("");
  const labels = cats.map((c, i) => {
    const [x, y] = pt(i, 1.24), anchor = x < cx - 5 ? "end" : x > cx + 5 ? "start" : "middle";
    return `<text x="${x.toFixed(1)}" y="${(y + 3).toFixed(1)}" text-anchor="${anchor}" class="radar-label">${c}</text>`;
  }).join("");
  svg.innerHTML = `${grid}${axes}<polygon points="${dataPoly}" fill="url(#radarGrad)" fill-opacity="0.35" stroke="var(--primary)" stroke-width="2"/>${dots}${labels}
    <defs><linearGradient id="radarGrad" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#4F46E5"/><stop offset="1" stop-color="#7C3AED"/></linearGradient></defs>`;
}

/* ---------- Donut ---------- */
function drawDonut(matched, total) {
  const svg = $("donut"), pct = total ? matched / total : 0;
  const r = 48, cx = 60, cy = 60, circ = 2 * Math.PI * r;
  svg.innerHTML = `
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--danger)" stroke-width="14" opacity="0.32"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--success)" stroke-width="14"
      stroke-linecap="round" stroke-dasharray="${circ * pct} ${circ}" style="transition: stroke-dasharray 1s ease;"/>`;
  $("donutPct").textContent = `${Math.round(pct * 100)}%`;
}

/* ---------- Renders ---------- */
function renderBreakdown(scores) {
  const rows = [
    ["Keyword Match", scores.keywordOverlap, "45%", "Share of the role's key skills found in your resume"],
    ["Content Match", scores.contentMatch, "30%", "How closely your wording matches the job description"],
    ["Resume Completeness", scores.completeness, "25%", "Whether your resume has the expected sections"]
  ];
  $("breakdown").innerHTML = rows.map(([label, val, weight, hint]) => `
    <div class="bd-row">
      <div class="bd-head"><span>${esc(label)} <span class="muted">(${weight})</span></span><b>${val}%</b></div>
      <div class="bd-track"><div class="bd-fill" data-val="${val}"></div></div>
      <div class="muted small" style="margin-top:4px">${esc(hint)}</div>
    </div>`).join("");
  requestAnimationFrame(() => document.querySelectorAll("#breakdown .bd-fill").forEach(el => el.style.width = el.dataset.val + "%"));
}
function renderMissingBars(missing) {
  const top = missing.slice(0, 8);
  if (!top.length) { $("missingBars").innerHTML = `<p class="muted small">No required skills missing — great coverage!</p>`; return; }
  const max = Math.max(...top.map(m => m.count));
  $("missingBars").innerHTML = top.map(m => `
    <div class="gap-row">
      <div class="gap-top"><span class="gap-name" title="${esc(m.skill)}">${esc(m.skill)}</span><span class="badge ${m.priority}">${m.priority}</span></div>
      <div class="bar-track"><div class="bar-fill" data-w="${Math.max(12, (m.count / max) * 100)}"></div><span class="bar-count">${m.count}×</span></div>
      <div class="gap-reason">${esc(m.reason)} ${esc(m.impactText)}</div>
    </div>`).join("");
  requestAnimationFrame(() => document.querySelectorAll("#missingBars .bar-fill").forEach(el => el.style.width = el.dataset.w + "%"));
}
function renderChips(elId, items, cls) {
  const el = $(elId);
  el.innerHTML = items.length ? items.map(s => `<span class="chip ${cls}">${esc(s)}</span>`).join("") : `<span class="empty">None found.</span>`;
}
function renderIssues(issues) {
  if (!issues.length) { $("issues").innerHTML = `<p class="muted small">No significant issues detected — your resume aligns well with this role.</p>`; return; }
  $("issues").innerHTML = issues.map(i => `
    <div class="issue ${i.severity}">
      <div class="issue-head"><span class="issue-name">${esc(i.name)}</span><span class="badge ${i.severity}">${i.severity}</span></div>
      <p class="issue-exp">${esc(i.explanation)}</p>
      <p class="issue-impact"><b>Impact:</b> ${esc(i.impact)}</p>
    </div>`).join("");
}
function renderSuggest(list) {
  if (!list.length) { $("suggestKeywords").innerHTML = `<p class="muted small">No missing skills — nothing to suggest.</p>`; return; }
  $("suggestKeywords").innerHTML = list.map(s => `
    <div class="suggest-row">
      <div class="suggest-skill">${esc(s.skill)} <span class="miss">missing</span></div>
      <div class="suggest-chips">${s.suggestions.map(k => `<span class="chip">${esc(k)}</span>`).join("")}</div>
      ${s.bullet ? `<div class="suggest-bullet"><span class="suggest-bullet-label">Example bullet</span> ${esc(s.bullet)}</div>` : ""}
    </div>`).join("");
}
function renderFixes(fixes) {
  if (!fixes.length) { $("fixes").innerHTML = `<p class="muted small">No major issues detected. Your resume aligns well with this role!</p>`; return; }
  $("fixes").innerHTML = fixes.map(f => `
    <div class="fix ${f.priority}">
      <div class="fix-head"><span class="fix-title">${esc(f.title)}</span><span class="badge ${f.priority}">${f.priority}</span></div>
      <p class="fix-detail">${esc(f.detail)}</p>
      ${f.gain ? `<div class="fix-meta"><span>Match gain <b>+${f.gain}%</b></span><span>Effort <b>${f.effort}</b></span><span>Confidence <b>${f.confidence}</b></span></div>` : ""}
    </div>`).join("");
}
function renderSummary(s) {
  $("summaryText").textContent = s.text;
  $("summaryIssues").innerHTML = s.topIssues.length ? s.topIssues.map(i => `<li>${esc(i)}</li>`).join("") : "";
}

/* ---------- V6 intelligence renders ---------- */
function badgeClass(rating) {
  if (/critical|high/i.test(rating)) return "high";
  if (/medium|moderate|fair|passive|dense/i.test(rating)) return "medium";
  if (/strong|good|complete|low/i.test(rating)) return "low";
  return "medium";
}
function renderIntel(r) {
  const role = r.role;
  $("roleName").textContent = role.name;
  $("roleConf").textContent = role.confidence + "%";
  $("roleIndustry").textContent = role.industry;
  $("roleLevel").textContent = role.level;
  $("roleCategory").textContent = role.category;
  $("roleIndConf").textContent = role.industryConfidence + "%";
  $("gapRoleName").textContent = role.name;
  // readiness
  $("readinessNum").textContent = r.readiness.score + "%";
  $("readinessText").textContent = r.readiness.interpretation;
  requestAnimationFrame(() => { $("readinessFill").style.width = r.readiness.score + "%"; });
  // benchmark
  const b = r.benchmark;
  $("benchmark").innerHTML = `
    <div class="bench-row"><span>Industry-typical skills</span><b>~${b.typical}</b></div>
    <div class="bench-row"><span>Detected in your resume</span><b>${b.detected} of ${b.expected}</b></div>
    <div class="bench-row"><span>Industry readiness</span><b>${b.readiness}%</b></div>`;
}
function renderPersonas(r) {
  $("recruiterText").textContent = r.recruiter;
  $("hiringText").textContent = r.hiringManager;
}
function renderStrengths(list) {
  $("strengths").innerHTML = list.map(s => `<div class="strength"><span class="ic-success" data-icon="check-circle"></span> ${esc(s)}</div>`).join("");
  hydrateIcons($("strengths"));
}
function renderRoleGaps(gaps, roleName) {
  if (!gaps.length) { $("roleGaps").innerHTML = `<p class="muted small">No critical role-specific gaps — your resume covers the core skills for ${esc(roleName)}.</p>`; return; }
  $("roleGaps").innerHTML = gaps.map(m => `
    <div class="rolegap">
      <div class="rolegap-head"><span class="rolegap-name">${esc(m.skill)}</span><span class="badge ${badgeClass(m.criticality)}">${m.criticality}</span></div>
      <div class="rolegap-meta">
        <span>JD frequency <b>${m.count}×</b></span>
        <span>Importance <b>${esc(m.importance)}</b></span>
        <span>Expected impact <b>+${m.expectedGain}%</b></span>
      </div>
    </div>`).join("");
}
function renderActionPlan(plan) {
  const li = arr => arr.map(x => `<li>${esc(x)}</li>`).join("");
  $("planImmediate").innerHTML = li(plan.immediate);
  $("planShort").innerHTML = li(plan.shortTerm);
  $("planLong").innerHTML = li(plan.longTerm);
}
function renderSimulator(steps) {
  const max = Math.max(...steps.map(s => s.score), 100);
  $("simulator").innerHTML = steps.map((s, i) => `
    <div class="sim-row ${i === 0 ? "now" : i === steps.length - 1 ? "goal" : ""}">
      <span class="sim-label">${esc(s.label)}</span>
      <div class="sim-track"><div class="sim-fill" data-w="${s.score / max * 100}"></div></div>
      <span class="sim-score">${s.score}%</span>
    </div>`).join("");
  requestAnimationFrame(() => document.querySelectorAll("#simulator .sim-fill").forEach(el => el.style.width = el.dataset.w + "%"));
}
function renderQuality(list) {
  $("quality").innerHTML = list.map(q => `
    <div class="qual-row">
      <div class="qual-top"><span class="qual-metric">${esc(q.metric)}</span><span class="badge ${badgeClass(q.rating)}">${q.rating}</span></div>
      <p class="qual-note">${esc(q.note)}</p>
    </div>`).join("");
}
function renderRewrites(list) {
  if (!list.length) { $("rewriteCard").hidden = true; return; }
  $("rewriteCard").hidden = false;
  $("rewrites").innerHTML = list.map(rw => `
    <div class="rewrite">
      <div class="rw-line current"><span class="rw-tag">Current</span><p>${esc(rw.current)}</p></div>
      <div class="rw-line improved"><span class="rw-tag">Improved</span><p>${esc(rw.improved)}</p></div>
      <div class="rw-line advanced"><span class="rw-tag">Advanced</span><p>${esc(rw.advanced)}</p></div>
    </div>`).join("");
}

/* ---------- Loading (6 steps + % progress) ---------- */
function runLoading(done) {
  const steps = [...document.querySelectorAll("#loadingSteps li")];
  const labels = steps.map(s => s.textContent.trim());
  steps.forEach(s => s.classList.remove("active", "done"));
  $("emptyState").hidden = true; $("results").hidden = true; $("loading").hidden = false;
  $("loadFill").style.width = "0%"; $("loadPct").textContent = "0%"; $("loadLabel").textContent = labels[0];
  let i = 0;
  const tick = () => {
    if (i < steps.length) {
      steps.forEach((s, idx) => { if (idx < i) { s.classList.add("done"); s.classList.remove("active"); } });
      steps[i].classList.add("active");
      const pct = Math.round(i / steps.length * 100);
      $("loadFill").style.width = pct + "%"; $("loadPct").textContent = pct + "%"; $("loadLabel").textContent = labels[i];
      i++; setTimeout(tick, 300);
    } else {
      steps.forEach(s => { s.classList.add("done"); s.classList.remove("active"); });
      $("loadFill").style.width = "100%"; $("loadPct").textContent = "100%"; $("loadLabel").textContent = "Done";
      setTimeout(() => { $("loading").hidden = true; done(); }, 350);
    }
  };
  tick();
}

/* ---------- Main ---------- */
function runAnalysis() {
  const resume = $("resumeInput").value.trim(), jd = $("jdInput").value.trim(), err = $("errorMsg");
  if (resume.length < 40 || jd.length < 40) {
    err.textContent = "Please add both your resume and the job description (at least a few lines each). Tip: tap “Load Example” to see it in action.";
    err.hidden = false; return;
  }
  err.hidden = true;
  runLoading(() => {
    lastResume = resume; lastJd = jd; lastResult = analyze(resume, jd);
    renderResults(lastResult);
    $("results").hidden = false;
    $("results").scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

function renderResults(r) {
  // Level 1 — dominant match score
  drawHeroRing(r.scores.overall);
  countUp($("heroScore"), r.scores.overall, "%");
  $("ratingLabel").textContent = r.rating.label;
  const rb = $("riskBadge"); rb.textContent = r.rating.risk; rb.className = "risk-badge " + r.rating.riskClass;
  $("reqLine").innerHTML = `You satisfy <b>${r.counts.matched}</b> of <b>${r.counts.jdSkills}</b> key requirements for this role.`;

  // Career intelligence (role, industry, benchmark, readiness)
  renderIntel(r);

  // Executive summary
  renderSummary(r.summary);

  // Supporting stats
  countUp($("statMatched"), r.counts.matched);
  countUp($("statIssues"), r.counts.issues);
  countUp($("statFixes"), r.counts.fixes);

  // Recruiter / hiring-manager / strengths
  renderPersonas(r);
  renderStrengths(r.strengths);

  // Level 2 / 3 — issues, recommendations
  renderIssues(r.issues);
  renderFixes(r.fixes);

  // Action plan + impact simulator
  renderActionPlan(r.actionPlan);
  renderSimulator(r.simulator);

  // Level 4 — charts
  renderBreakdown(r.scores);
  drawDonut(r.counts.matched, r.counts.jdSkills);
  $("legendMatched").textContent = r.counts.matched;
  $("legendMissing").textContent = r.counts.missing;
  drawRadar(r.health);
  renderMissingBars(r.missing);
  renderRoleGaps(r.roleGaps, r.role.name);

  // Level 5 — keyword lists + suggestions
  renderChips("matchedChips", r.matched, "matched");
  renderChips("missingChips", r.missing.map(m => m.skill), "missing");
  renderSuggest(r.suggestedKeywords);

  // Quality + rewriter
  renderQuality(r.quality);
  renderRewrites(r.rewrites);

  $("compareResult").hidden = true; $("revisedInput").value = "";
}
