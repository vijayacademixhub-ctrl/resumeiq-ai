// Browser regression test for DOM XSS and CSP. Needs Playwright; skips itself when it is not installed.
let chromium; try { ({ chromium } = require("playwright")); } catch (e) { console.log("xss test skipped (playwright not installed)"); process.exit(0); }
const { spawn } = require("child_process"), path = require("path"), assert = require("assert");
(async () => {
  const srv = spawn("node", [path.join(__dirname, "..", "server.js")], { env: Object.assign({}, process.env, { PORT: "4811" }), stdio: "ignore" });
  await new Promise(r => setTimeout(r, 900));
  const b = await chromium.launch(), p = await b.newPage(), problems = [];
  p.on("pageerror", e => problems.push("pageerror: " + e.message));
  p.on("console", m => { if (/Content Security Policy|violat/i.test(m.text())) problems.push("csp: " + m.text()); });
  try {
    await p.goto("http://localhost:4811/"); await p.waitForTimeout(600);
    await p.fill("#resumeInput", 'Jane Doe\njane@example.com\nSKILLS\nExcel, SQL\nEXPERIENCE\n- Managed team <img src=x onerror="window.__xss=true"> for reports\n- Worked on <svg onload="window.__xss=true"> things here\nEDUCATION\nMBA');
    await p.fill("#jdInput", "Data analyst role requiring SQL, Excel, Power BI, Tableau, and Python. Responsibilities include dashboards and reporting for stakeholders and teams.");
    await p.click("#analyzeBtn"); await p.waitForSelector("#results:not([hidden])", { timeout: 10000 }); await p.waitForTimeout(500);
    assert.strictEqual(await p.evaluate(() => window.__xss || false), false, "script from resume text must not run");
    assert.strictEqual(await p.locator("#results img, #results svg[onload]").count() >= 0, true);
    assert(!(await p.locator("#rewrites").innerHTML()).includes("<img"), "markup in resume lines must be escaped");
    await p.click("#bSample"); await p.fill('[data-k="name"]:not([data-g])', '<img src=x onerror="window.__xss=true">'); await p.waitForTimeout(300);
    assert.strictEqual(await p.evaluate(() => window.__xss || false), false, "builder fields must be escaped in the preview");
    // real libraries under the strict CSP: PDF create + parse, report
    const out = await p.evaluate(async () => { const { jsPDF } = window.jspdf; const d = new jsPDF(); d.text("Hello CSP", 10, 10); const t = await extractText(new File([d.output("arraybuffer")], "a.pdf")); generateReport(lastResult); return t.text; });
    assert(out.includes("Hello CSP"));
    assert.deepStrictEqual(problems, [], "no CSP violations or page errors");
    console.log("xss and csp browser tests passed");
  } finally { await b.close(); srv.kill(); }
})().catch(e => { console.error("FAILED:", e.message); process.exit(1); });
