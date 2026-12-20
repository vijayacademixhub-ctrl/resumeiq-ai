// Run: node tests/analyzer.test.js  (no dependencies)
const fs = require("fs"), vm = require("vm"), path = require("path"), assert = require("assert");
const root = path.join(__dirname, "..");
const code = ["data", "roles", "keyword-map", "career", "analyzer"].map(f => fs.readFileSync(path.join(root, f + ".js"), "utf8")).join("\n;\n");
const ctx = vm.createContext({ console });
vm.runInContext(code + "\n;this.__x = { SKILLS, ROLE_LIBRARY, analyze };", ctx);
const { SKILLS, ROLE_LIBRARY, analyze } = ctx.__x;

// 1. Every role's core skills must exist in the taxonomy.
const bad = [];
for (const [r, v] of Object.entries(ROLE_LIBRARY)) for (const c of v.core) if (!SKILLS[c]) bad.push(r + ": " + c);
assert.deepStrictEqual(bad, [], "role core skills missing from SKILLS");

// 2. MBA-style JD and resume produce matches on the new skills.
const jd = "Management Trainee, Business Analytics. MIS reporting, KPI tracking, pivot tables, VLOOKUP, hypothesis testing, survey design with SPSS, Excel and Power BI.";
const cv = "MBA student. Built MIS reports and KPI dashboards in Excel using pivot tables and VLOOKUP. Ran survey design and regression analysis in SPSS.";
const r = analyze(cv, jd);
for (const s of ["MIS Reporting", "Pivot Tables", "VLOOKUP", "SPSS", "Survey Design"]) assert(r.matched.includes(s), "expected match: " + s);
assert(r.missing.some(m => m.skill === "Hypothesis Testing"), "hypothesis testing should be missing");

// 3. Scores stay in range; an empty-overlap resume scores lower than a matching one.
const low = analyze("Chef with ten years of kitchen experience. Skills: cooking.", jd);
assert(r.scores.overall > low.scores.overall && r.scores.overall <= 100 && low.scores.overall >= 0);
console.log("all tests passed; role detected:", r.role.name, "score:", r.scores.overall);
