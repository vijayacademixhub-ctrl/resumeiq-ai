/* career.js — universal career-intelligence layer (V6 Modules 1–19).
   Pure & dependency-free. buildIntelligence(ctx) augments the base analysis with
   role/industry detection, benchmarking, readiness, recruiter & hiring-manager
   feedback, strengths, quality, action plan, impact simulator and bullet rewrites.
   Generative text is deterministic/templated (no LLM) but interpolates the user's
   real role, skills and numbers so it reads personalized. */

function _clamp(x) { return Math.max(0, Math.min(100, Math.round(x))); }

/* ---- Role detection (Module 1) ---- */
function detectRole(jdText, jdSkills) {
  const jl = " " + jdText.toLowerCase() + " ";
  let best = null, bestScore = 0;
  for (const [name, r] of Object.entries(ROLE_LIBRARY)) {
    let score = 0, aliasHit = false;
    for (const a of r.aliases) if (jl.includes(a)) { score += 6; aliasHit = true; }
    let coreHits = 0;
    for (const s of r.core) if (jdSkills.has(s)) { score += 1.2; coreHits++; }
    if (score > bestScore) { bestScore = score; best = Object.assign({ name, aliasHit, coreHits }, r); }
  }
  if (!best || bestScore < 2) {
    return { name: "General Professional", industry: "General", category: "Professional",
      aliases: [], core: [], typical: 12, confidence: 45, aliasHit: false, coreHits: 0 };
  }
  const coreRatio = best.core.length ? best.coreHits / best.core.length : 0;
  best.confidence = Math.max(40, Math.min(96, (best.aliasHit ? 56 : 32) + Math.round(coreRatio * 40)));
  return best;
}

/* ---- Experience level ---- */
function detectLevel(jdText, resumeText) {
  const t = jdText.toLowerCase();
  if (ENTRY_RX.test(t)) return "Entry Level";
  if (SENIOR_RX.test(t)) return "Senior Level";
  const m = t.match(/(\d+)\+?\s*years?/);
  if (m) { const y = +m[1]; return y >= 6 ? "Senior Level" : y >= 3 ? "Mid Level" : "Entry Level"; }
  const rm = resumeText.toLowerCase().match(/(\d+)\+?\s*years?/);
  if (rm) { const y = +rm[1]; return y >= 6 ? "Senior Level" : y >= 3 ? "Mid Level" : "Entry Level"; }
  return "Mid Level";
}

/* ---- Industry classification (Module 2) ---- */
function classifyIndustry(jdText, role) {
  const t = jdText.toLowerCase();
  let best = null, bestScore = 0, total = 0;
  for (const [ind, kws] of Object.entries(INDUSTRY_KEYWORDS)) {
    let s = 0; kws.forEach(k => { if (t.includes(k)) s++; });
    total += s; if (s > bestScore) { bestScore = s; best = ind; }
  }
  const confidence = total ? Math.max(45, Math.min(95, Math.round((bestScore / total) * 60) + 45)) : 55;
  return { name: role.industry !== "General" ? role.industry : (best || "General"), broad: best || "General", confidence };
}

/* ---- Benchmark (Module 4) ---- */
function buildBenchmark(role, resumeSkillSet) {
  const have = role.core.filter(s => resumeSkillSet.has(s)).length;
  const denom = role.core.length || 1;
  return { role: role.name, typical: role.typical, detected: have, expected: role.core.length,
    readiness: _clamp(have / denom * 100) };
}

/* ---- Career readiness (Module 5) ---- */
function buildReadiness(role, resumeSkillSet, completeness) {
  const cov = role.core.length ? role.core.filter(s => resumeSkillSet.has(s)).length / role.core.length : 0;
  const score = _clamp(0.7 * cov * 100 + 0.3 * completeness);
  const missingCore = role.core.filter(s => !resumeSkillSet.has(s));
  let interpretation;
  if (score >= 80) interpretation = `Your profile aligns strongly with ${role.name} roles — you cover most skills the ${role.industry} industry expects.`;
  else if (score >= 60) interpretation = `Your profile is a solid fit for ${role.name} roles but lacks some commonly-expected skills${missingCore.length ? `, such as ${missingCore.slice(0, 3).join(", ")}` : ""}.`;
  else interpretation = `Your profile needs strengthening for ${role.name} roles. Build core skills${missingCore.length ? ` like ${missingCore.slice(0, 3).join(", ")}` : ""} to meet ${role.industry} expectations.`;
  return { score, interpretation };
}

/* ---- Missing-skill weighting (Modules 6, 12) ---- */
function enrichMissing(missing, role, totalJd) {
  const base = totalJd ? 0.45 * 100 / totalJd : 2;
  const mult = { Critical: 1.6, High: 1.25, Medium: 1.0, Low: 0.6 };
  missing.forEach(m => {
    const inRole = role.core.includes(m.skill);
    m.criticality = inRole && m.count >= 2 ? "Critical" : (inRole || m.count >= 2) ? "High" : m.count === 1 ? "Medium" : "Low";
    m.expectedGain = Math.max(1, Math.round(base * mult[m.criticality]));
    m.effort = inRole ? "Medium" : "Low";
    m.confidence = m.count >= 2 ? "High" : m.count === 1 ? "Medium" : "Low";
    m.importance = inRole ? `Core skill for ${role.name}` : "Supporting / nice-to-have";
  });
  const order = { Critical: 0, High: 1, Medium: 2, Low: 3 };
  return missing.slice().sort((a, b) => order[a.criticality] - order[b.criticality] || b.count - a.count);
}

/* ---- Strengths (Module 15) ---- */
function buildStrengths(matched, sections, numberHits, role, resumeSkillSet) {
  const out = [];
  role.core.filter(s => resumeSkillSet.has(s)).slice(0, 3).forEach(s => out.push(`Strong ${s} capability`));
  if (sections.projects) out.push("Demonstrated hands-on project experience");
  if (numberHits >= 3) out.push("Quantified, results-oriented achievements");
  if (sections.education) out.push("Solid educational foundation");
  if (matched.length >= 8) out.push("Broad, role-relevant skill coverage");
  if (!out.length) out.push("Clear, ATS-parseable resume structure");
  return out.slice(0, 5);
}

/* ---- Resume quality (Module 16) ---- */
function buildQuality(resumeText, sections, numberHits, matched) {
  const words = (resumeText.match(/\b[\w']+\b/g) || []).length;
  const sentences = Math.max(1, resumeText.split(/[.!?\n]/).filter(s => s.trim().length > 3).length);
  const avgLen = words / sentences;
  const present = Object.values(sections).filter(Boolean).length;
  const hasVerbs = /\b(led|built|designed|developed|managed|improved|implemented|created|analy[sz]ed|delivered|launched|optimi[sz]ed)\b/i.test(resumeText);
  return [
    { metric: "Completeness", rating: present >= 5 ? "Strong" : present >= 3 ? "Moderate" : "Weak", note: `${present} of 6 expected sections detected.` },
    { metric: "Achievement Quality", rating: numberHits >= 5 ? "Strong" : numberHits >= 2 ? "Moderate" : "Weak", note: numberHits >= 2 ? "Some achievements include measurable outcomes." : "Most achievements lack measurable outcomes — add %, $, time saved or scale." },
    { metric: "Keyword Density", rating: matched.length >= 10 ? "Strong" : matched.length >= 5 ? "Moderate" : "Low", note: `${matched.length} role-relevant keywords detected.` },
    { metric: "Readability", rating: avgLen < 22 ? "Good" : avgLen < 30 ? "Moderate" : "Dense", note: `~${Math.round(avgLen)} words per sentence on average.` },
    { metric: "Professional Tone", rating: hasVerbs ? "Strong" : "Passive", note: hasVerbs ? "Strong action verbs present." : "Open bullets with action verbs (led, built, improved)." },
    { metric: "Quantified Impact", rating: numberHits >= 5 ? "Strong" : numberHits >= 2 ? "Moderate" : "Weak", note: `${numberHits} quantified data points found.` }
  ];
}

/* ---- Recruiter & hiring-manager feedback (Modules 13, 14) ---- */
function buildPersonas(role, matched, missing, sections, numberHits, resumeSkillSet) {
  const strong = role.core.filter(s => resumeSkillSet.has(s)).slice(0, 2);
  const strongTxt = strong.length ? strong.join(" and ") : (matched.slice(0, 2).join(" and ") || "relevant");
  const gap = missing.slice(0, 2).map(m => m.skill).join(" and ");
  const recruiter = `The candidate demonstrates solid ${strongTxt} capability for ${role.name} roles.` +
    (gap ? ` However, missing ${gap} may reduce competitiveness for ${role.industry} positions that expect end-to-end coverage.` : ` The profile is well-aligned with the role's core requirements.`);
  const hm = `From a hiring manager's view, this profile shows ${sections.projects ? "hands-on project experience" : "relevant skills"}` +
    (numberHits < 3 ? ", but needs clearer evidence of measurable business impact — quantify outcomes with metrics, scale, or revenue/cost effects." : " with reasonable depth.") +
    (gap ? ` Stronger demonstration of ${gap} would strengthen the case.` : "");
  return { recruiter, hiringManager: hm };
}

/* ---- Action plan (Module 18) ---- */
function buildActionPlan(rankedMissing, role, sections, numberHits) {
  const crit = rankedMissing.filter(m => m.criticality === "Critical" || m.criticality === "High");
  const med = rankedMissing.filter(m => m.criticality === "Medium");
  const immediate = [];
  crit.slice(0, 3).forEach(m => immediate.push(`Add "${m.skill}" to your resume (where genuine) — est. +${m.expectedGain}% match`));
  if (numberHits < 3) immediate.push("Quantify 3–5 achievements with metrics (%, $, time saved)");
  if (sections.projects) immediate.push("Sharpen project descriptions with tools used and outcomes");
  const shortTerm = [];
  med.slice(0, 3).forEach(m => shortTerm.push(`Learn ${m.skill} and build a small project demonstrating it`));
  if (shortTerm.length < 2) shortTerm.push(`Deepen one core ${role.name} skill through a guided course`);
  const longTerm = [
    `Earn a recognized ${role.name} certification`,
    `Build an advanced ${role.industry} portfolio project`,
    role.core.length ? `Develop senior-level depth in ${role.core[0]}` : "Develop senior-level depth in your strongest skill"
  ];
  return { immediate: immediate.slice(0, 4), shortTerm: shortTerm.slice(0, 3), longTerm };
}

/* ---- Impact simulator (Module 19) ---- */
function buildSimulator(scores, matchedCount, totalJd, rankedMissing) {
  const project = k => _clamp(0.45 * Math.min(100, (matchedCount + k) / Math.max(1, totalJd) * 100) + 0.30 * scores.contentMatch + 0.25 * scores.completeness);
  const steps = [{ label: "Current resume", score: scores.overall }];
  const top = rankedMissing.slice(0, 3);
  if (top[0]) steps.push({ label: `After adding ${top[0].skill}`, score: project(1) });
  if (top[1]) steps.push({ label: `After ${top[0].skill} + ${top[1].skill}`, score: project(2) });
  if (top[2]) steps.push({ label: "After top 3 recommendations", score: project(3) });
  const criticalCount = rankedMissing.filter(m => m.criticality === "Critical" || m.criticality === "High").length;
  if (criticalCount > 0) steps.push({ label: "After all critical gaps closed", score: project(criticalCount) });
  return steps;
}

/* ---- Suggested-keyword bullets (Module 17) ---- */
const BULLET_TEMPLATES = {
  "Tableau": "Designed interactive Tableau dashboards to automate KPI tracking and support data-driven decisions.",
  "Power BI": "Built Power BI dashboards that streamlined reporting and improved stakeholder visibility into key metrics.",
  "SQL": "Wrote optimized SQL queries to extract and transform large datasets, reducing manual reporting time.",
  "Python": "Automated data workflows in Python, cutting manual processing effort and improving accuracy.",
  "Terraform": "Implemented Infrastructure as Code using Terraform to automate cloud resource provisioning and configuration.",
  "Kubernetes": "Deployed and scaled containerized workloads on Kubernetes, improving reliability and resource efficiency.",
  "ETL": "Built ETL pipelines to consolidate data from multiple sources into a single reporting layer.",
  "Statistics": "Applied statistical analysis to identify trends and validate business hypotheses.",
  "Financial Modeling": "Developed financial models to forecast performance and support investment decisions.",
  "Stakeholder Management": "Partnered with cross-functional stakeholders to gather requirements and align on priorities."
};
function bulletFor(skill) {
  return BULLET_TEMPLATES[skill] || `Applied ${skill} to deliver measurable improvements in efficiency, quality or business outcomes.`;
}

/* ---- Resume rewriter (Modules 10, 11) ---- */
const _ACTION_RX = /^(led|built|designed|developed|managed|improved|implemented|created|analy[sz]ed|delivered|launched|optimi[sz]ed|spearheaded|engineered|automated|reduced|increased|drove|owned|coordinated|executed|performed)\b/i;
function rewriteBullets(resumeText, role) {
  const lines = resumeText.split(/\n+/).map(l => l.trim()).filter(Boolean);
  const weak = lines
    .filter(l => /^[-•*]/.test(l) || /^(worked|created|did|helped|responsible|made|used|assisted)\b/i.test(l))
    .map(l => l.replace(/^[-•*]\s*/, "").replace(/[.;]+$/, "").trim())
    .map(l => l.replace(/^(worked on|responsible for|helped (with|to)|assisted (with|in)|in charge of|used to|used)\s+/i, "").trim())
    .filter(l => { const w = l.split(/\s+/).length; return w >= 3 && w <= 16 && !/\d/.test(l); });
  const verbs = ["Spearheaded", "Engineered", "Delivered", "Optimized", "Led", "Designed"];
  const topSkills = role.core.slice(0, 2).join(" and ") || "relevant tools";
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  return weak.slice(0, 3).map((l, i) => {
    const firstWord = l.split(/\s+/)[0];
    const startsAction = _ACTION_RX.test(l) || /ed$/i.test(firstWord);
    const lower = l.charAt(0).toLowerCase() + l.slice(1);
    return {
      current: cap(l) + ".",
      improved: startsAction
        ? `${cap(l)}, improving efficiency and accuracy with measurable results (e.g., +X% improvement).`
        : `${verbs[i % verbs.length]} ${lower} to improve efficiency and accuracy, achieving measurable results (e.g., +X% improvement).`,
      advanced: startsAction
        ? `${cap(l)} — leveraging ${topSkills} to drive data-informed decisions and quantifiable business impact.`
        : `${verbs[(i + 2) % verbs.length]} ${lower} leveraging ${topSkills}, driving data-informed decisions and quantifiable business impact across the team.`
    };
  });
}

/* ---- Orchestrator ---- */
function buildIntelligence(ctx) {
  const { resumeText, jdText, resumeSkillSet, jdSkills, matched, missing, sections, scores, numberHits } = ctx;
  const totalJd = jdSkills.size;
  const role = detectRole(jdText, jdSkills);
  role.level = detectLevel(jdText, resumeText);
  const industry = classifyIndustry(jdText, role);
  const benchmark = buildBenchmark(role, resumeSkillSet);
  const readiness = buildReadiness(role, resumeSkillSet, scores.completeness);
  const rankedMissing = enrichMissing(missing, role, totalJd);
  const roleGaps = rankedMissing.filter(m => role.core.includes(m.skill)).slice(0, 6);
  const strengths = buildStrengths(matched, sections, numberHits, role, resumeSkillSet);
  const quality = buildQuality(resumeText, sections, numberHits, matched);
  const personas = buildPersonas(role, rankedMissing, rankedMissing, sections, numberHits, resumeSkillSet);
  const actionPlan = buildActionPlan(rankedMissing, role, sections, numberHits);
  const simulator = buildSimulator(scores, matched.length, totalJd, rankedMissing);
  const rewrites = rewriteBullets(resumeText, role);

  return {
    role: { name: role.name, industry: industry.name, broadIndustry: industry.broad,
      category: role.category, level: role.level, confidence: role.confidence, industryConfidence: industry.confidence },
    benchmark, readiness, rankedMissing, roleGaps, strengths, quality,
    recruiter: personas.recruiter, hiringManager: personas.hiringManager,
    actionPlan, simulator, rewrites
  };
}
