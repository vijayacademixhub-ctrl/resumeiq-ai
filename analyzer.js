/* analyzer.js — pure, dependency-free analysis engine.
   analyze(resumeText, jdText) -> result object consumed by app.js
   Depends on data.js (SKILLS, STOPWORDS) and keyword-map.js (suggestKeywords). */

const ALIAS_LOOKUP = (() => {
  const entries = [];
  for (const [canonical, aliases] of Object.entries(SKILLS)) {
    for (const alias of aliases) entries.push([alias, canonical]);
  }
  entries.sort((a, b) => b[0].length - a[0].length);
  return entries;
})();

function normalize(text) {
  return (" " + text.toLowerCase() + " ")
    .replace(/[^a-z0-9+#./ ]+/g, " ")
    .replace(/\.(?=\s)/g, " ")   // trailing period (e.g. "SEO.") is punctuation, not part of the skill
    .replace(/\s+/g, " ");
}
function escapeRegex(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

function countAlias(normText, alias) {
  const re = new RegExp("(^|[^a-z0-9+#.])" + escapeRegex(alias) + "(?![a-z0-9+#.])", "g");
  let count = 0;
  while (re.exec(normText) !== null) count++;
  return count;
}
function findSkills(text) {
  const norm = normalize(text);
  const found = new Map();
  for (const [alias, canonical] of ALIAS_LOOKUP) {
    const c = countAlias(norm, alias);
    if (c > 0) found.set(canonical, (found.get(canonical) || 0) + c);
  }
  return found;
}
function tokenize(text) {
  return (text.toLowerCase().match(/[a-z0-9+#.]+/g) || [])
    .map(t => t.replace(/^\.+|\.+$/g, ""))
    .filter(t => t.length > 1 && !STOPWORDS.has(t));
}
function cosineSim(aTokens, bTokens) {
  const tf = list => { const m = new Map(); list.forEach(w => m.set(w, (m.get(w) || 0) + 1)); return m; };
  const A = tf(aTokens), B = tf(bTokens);
  let dot = 0, nA = 0, nB = 0;
  A.forEach((v, k) => { nA += v * v; if (B.has(k)) dot += v * B.get(k); });
  B.forEach(v => { nB += v * v; });
  if (!nA || !nB) return 0;
  return dot / (Math.sqrt(nA) * Math.sqrt(nB));
}

/* ----- Dynamic keyword discovery (Issue 17) -----
   Catches capitalized tool/skill names in the JD that aren't in the taxonomy,
   so newer or niche skills still surface. Taxonomy remains the primary signal. */
const TERM_BLOCKLIST = new Set("job title required preferred skills responsibilities qualifications experience we the you our your role about summary overview description location remote benefits company team apply must should ideal candidate strong good plus what who how why this that".split(" "));

function extractDynamicTerms(text) {
  const counts = new Map();
  // Capitalized single or multi-word phrases (tool/skill-like), up to 3 words.
  const re = /\b([A-Z][a-zA-Z0-9+.#]+(?:\s+[A-Z][a-zA-Z0-9+.#]+){0,2})\b/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const phrase = m[1].trim();
    const low = phrase.toLowerCase();
    if (phrase.length < 3) continue;
    if (low.split(" ").every(w => TERM_BLOCKLIST.has(w))) continue;
    counts.set(phrase, (counts.get(phrase) || 0) + 1);
  }
  return counts;
}

function detectSections(text) {
  const t = text.toLowerCase();
  return {
    contact: /[\w.+-]+@[\w-]+\.[\w.-]+/.test(t) || /\b\d{10}\b|\+\d[\d ()-]{8,}/.test(text),
    summary: /\b(summary|objective|profile|about me)\b/.test(t),
    skills: /\b(skills|technical skills|core competencies)\b/.test(t),
    experience: /\b(experience|employment|work history|professional experience)\b/.test(t),
    education: /\b(education|bachelor|master|b\.?tech|b\.?sc|degree|university|college)\b/.test(t),
    projects: /\b(project|projects)\b/.test(t)
  };
}
const SECTION_WEIGHTS = { contact: 0.1, summary: 0.15, skills: 0.2, experience: 0.3, education: 0.15, projects: 0.1 };
const SECTION_LABELS = { contact: "Contact details", summary: "Professional summary", skills: "Skills section", experience: "Work experience", education: "Education section", projects: "Projects section" };

function priorityFor(count) { return count >= 2 ? "high" : count === 1 ? "medium" : "low"; }
function clampPct(x) { return Math.max(0, Math.min(100, Math.round(x))); }

function missingMeta(count) {
  return {
    reason: `Appears ${count} time${count === 1 ? "" : "s"} in the job description.`,
    impactText: count >= 2 ? "Strong recruiter expectation." : "Listed as a requirement."
  };
}

// Qualitative rating + recruiter-risk band from the overall score.
function ratingFor(score) {
  if (score >= 80) return { label: "Excellent Match", risk: "LOW", riskClass: "low" };
  if (score >= 65) return { label: "Strong Match", risk: "LOW", riskClass: "low" };
  if (score >= 50) return { label: "Fair Match", risk: "MEDIUM", riskClass: "medium" };
  if (score >= 35) return { label: "Needs Work", risk: "HIGH", riskClass: "high" };
  return { label: "Poor Match", risk: "HIGH", riskClass: "high" };
}

function analyze(resumeText, jdText) {
  const resumeSkills = findSkills(resumeText);
  const jdSkills = findSkills(jdText);
  const resumeNorm = normalize(resumeText);

  const matched = [];
  const missing = [];
  jdSkills.forEach((count, skill) => {
    if (resumeSkills.has(skill)) matched.push(skill);
    else missing.push({ skill, count, priority: priorityFor(count), source: "taxonomy", ...missingMeta(count) });
  });

  // Dynamic discovery: capitalized JD terms (count>=2) not already captured and not in resume.
  const known = new Set([...jdSkills.keys()].flatMap(s => SKILLS[s] || []).concat([...jdSkills.keys()].map(s => s.toLowerCase())));
  const dynamic = extractDynamicTerms(jdText);
  const dynamicMissing = [];
  dynamic.forEach((count, phrase) => {
    const low = phrase.toLowerCase();
    if (count < 2) return;
    if (known.has(low)) return;
    if (resumeNorm.includes(" " + low + " ")) return;
    if (missing.some(m => m.skill.toLowerCase() === low) || matched.some(s => s.toLowerCase() === low)) return;
    dynamicMissing.push({ skill: phrase, count, priority: priorityFor(count), source: "dynamic", ...missingMeta(count) });
  });
  dynamicMissing.sort((a, b) => b.count - a.count);
  dynamicMissing.slice(0, 4).forEach(d => missing.push(d));
  missing.sort((a, b) => b.count - a.count);

  // --- Score components ---
  const totalJd = jdSkills.size;
  const keywordOverlap = totalJd ? (matched.length / totalJd) * 100 : 0;
  const contentMatch = cosineSim(tokenize(resumeText), tokenize(jdText)) * 100;
  const sections = detectSections(resumeText);
  let completeness = 0;
  for (const [name, present] of Object.entries(sections)) if (present) completeness += SECTION_WEIGHTS[name] * 100;

  let overall;
  if (totalJd === 0) overall = 0.6 * contentMatch + 0.4 * completeness;
  else overall = 0.45 * keywordOverlap + 0.30 * contentMatch + 0.25 * completeness;

  const numberHits = (resumeText.match(/\b\d+(\.\d+)?%?\b|\$\s?\d/g) || []).length;
  const hasCerts = /\b(certified|certification|certificate|licen[cs]e|credential|pmp|scrum master|aws certified|google certified)\b/i.test(resumeText);

  // Resume Health (radar): 0-100 per category.
  const health = {
    Skills: clampPct(keywordOverlap),
    Experience: sections.experience ? (numberHits >= 3 ? 95 : numberHits >= 1 ? 75 : 60) : 30,
    Projects: sections.projects ? 85 : 30,
    Education: sections.education ? 90 : 40,
    Certifications: hasCerts ? 85 : 35
  };
  const rating = ratingFor(clampPct(overall));

  // --- Universal career intelligence (V6): role, industry, benchmark, readiness… ---
  const intel = buildIntelligence({
    resumeText, jdText, resumeSkillSet: new Set(resumeSkills.keys()), jdSkills,
    matched, missing, sections,
    scores: { overall: clampPct(overall), keywordOverlap: clampPct(keywordOverlap), contentMatch: clampPct(contentMatch), completeness: clampPct(completeness) },
    numberHits
  });
  const role = intel.role;

  // --- Structured Issues (Issue 2) ---
  const issues = [];
  missing.filter(m => m.priority === "high").slice(0, 5).forEach(m => {
    issues.push({
      name: `Missing ${m.skill}`,
      severity: "high",
      explanation: `${m.skill} is a key requirement for this role.`,
      impact: `"${m.skill}" appears ${m.count} times in the job description but was not found in your resume.`
    });
  });
  if (numberHits < 3) {
    issues.push({
      name: "No quantified achievements",
      severity: "high",
      explanation: "Your resume rarely uses numbers to show impact.",
      impact: "Recruiters and ATS scoring favor measurable results (%, $, counts). Weak evidence of business impact."
    });
  }
  ["projects", "summary", "skills", "experience", "education"].forEach(sec => {
    if (!sections[sec]) {
      issues.push({
        name: `Missing ${SECTION_LABELS[sec]}`,
        severity: sec === "experience" || sec === "skills" ? "high" : "medium",
        explanation: `No clear ${SECTION_LABELS[sec].toLowerCase()} was detected.`,
        impact: "Reduces ATS completeness score and can cause parsing errors."
      });
    }
  });
  if (totalJd > 0 && keywordOverlap < 60) {
    issues.push({
      name: "Low keyword coverage",
      severity: keywordOverlap < 40 ? "high" : "medium",
      explanation: `You match only ${clampPct(keywordOverlap)}% of the role's key skills.`,
      impact: "ATS systems may rank your resume below better-matched candidates."
    });
  }
  missing.filter(m => m.priority === "medium").slice(0, 3).forEach(m => {
    issues.push({
      name: `Missing ${m.skill}`,
      severity: "medium",
      explanation: `${m.skill} is mentioned in the job description.`,
      impact: `Adding "${m.skill}" (where genuine) would improve alignment.`
    });
  });

  // --- Fixes (actionable, role-aware) ---
  const fixes = [];
  missing.filter(m => m.priority === "high").slice(0, 3).forEach(m => fixes.push({
    title: `Add "${m.skill}" to your resume`,
    detail: `${m.skill} appears ${m.count} times in the target job description and is commonly expected for ${role.name} roles. Adding ${m.skill}-related projects, certifications, or work experience could meaningfully improve your competitiveness for ${role.industry} positions.`,
    priority: "high", gain: m.expectedGain, effort: m.effort, confidence: m.confidence
  }));
  if (numberHits < 3) fixes.push({
    title: "Quantify your achievements",
    detail: "Add metrics like “reduced reporting time by 40%” or “managed a team of 5” to make your impact concrete.",
    priority: "high"
  });
  if (!sections.summary) fixes.push({
    title: "Add a tailored professional summary",
    detail: "A 2–3 line summary mirroring the role's language helps recruiters and ATS systems see your fit immediately.",
    priority: "medium"
  });
  ["skills", "experience", "education", "projects"].forEach(sec => {
    if (!sections[sec]) fixes.push({
      title: `Add a clear ${sec.charAt(0).toUpperCase() + sec.slice(1)} section`,
      detail: `No distinct ${sec} section was detected. A labeled ${sec} section improves ATS parsing and readability.`,
      priority: "medium"
    });
  });
  missing.filter(m => m.priority === "medium").slice(0, 3).forEach(m => fixes.push({
    title: `Consider adding "${m.skill}"`,
    detail: `${m.skill} is mentioned in the job description and supports ${role.name} positions. Include it if you have relevant exposure.`,
    priority: "medium", gain: m.expectedGain, effort: m.effort, confidence: m.confidence
  }));
  if (keywordOverlap < 60 && totalJd > 0) fixes.push({
    title: "Mirror more of the job description's language",
    detail: `You're matching about ${clampPct(keywordOverlap)}% of the role's key skills. Reuse the exact terms from the posting (where true) to lift keyword coverage.`,
    priority: "low"
  });

  // --- Suggested keywords + example bullets (Module 17) ---
  const suggestedKeywords = intel.rankedMissing.slice(0, 5).map(m => ({ skill: m.skill, suggestions: suggestKeywords(m.skill), bullet: bulletFor(m.skill) }));

  // --- Executive summary (Issue 8) ---
  const topIssueNames = issues.slice(0, 3).map(i => i.name);
  const summary = {
    score: clampPct(overall),
    matchedCount: matched.length,
    totalCount: totalJd,
    topIssues: topIssueNames,
    text: `Your ResumeIQ Match Score is ${clampPct(overall)}%. You match ${matched.length} of ${totalJd} key skills detected in this job description.` +
          (topIssueNames.length ? ` The highest-priority issues are: ${topIssueNames.join(", ")}. Resolving these could meaningfully increase your compatibility for this role.` :
          " Your resume aligns strongly with this role — focus on polish and quantified impact.")
  };

  return {
    scores: {
      overall: clampPct(overall),
      keywordOverlap: clampPct(keywordOverlap),
      contentMatch: clampPct(contentMatch),
      completeness: clampPct(completeness)
    },
    matched,
    missing,
    sections,
    issues,
    fixes: fixes.slice(0, 7),
    suggestedKeywords,
    summary,
    rating,
    health,
    // V6 universal career intelligence
    role: intel.role,
    benchmark: intel.benchmark,
    readiness: intel.readiness,
    roleGaps: intel.roleGaps,
    rankedMissing: intel.rankedMissing,
    strengths: intel.strengths,
    quality: intel.quality,
    recruiter: intel.recruiter,
    hiringManager: intel.hiringManager,
    actionPlan: intel.actionPlan,
    simulator: intel.simulator,
    rewrites: intel.rewrites,
    counts: {
      matched: matched.length,
      missing: missing.length,
      issues: issues.length,
      fixes: Math.min(fixes.length, 7),
      jdSkills: totalJd
    }
  };
}
