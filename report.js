/* report.js — generates a styled ResumeIQ_Report.pdf with jsPDF (loaded via CDN).
   Falls back (caller handles) if jsPDF is unavailable. */

function generateReport(r) {
  if (!window.jspdf || !window.jspdf.jsPDF) throw new Error("PDF generator not loaded");
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: "pt", format: "a4" });

  const PW = doc.internal.pageSize.getWidth();
  const PH = doc.internal.pageSize.getHeight();
  const M = 44;                      // margin
  const CW = PW - M * 2;             // content width
  let y = M;

  const C = {
    primary: [79, 70, 229], grad: [124, 58, 237], text: [17, 24, 39], muted: [107, 114, 128],
    success: [16, 185, 129], warning: [245, 158, 11], danger: [239, 68, 68], track: [229, 231, 235]
  };
  const sev = s => s === "high" ? C.danger : s === "medium" ? C.warning : C.success;

  function ensure(space) { if (y + space > PH - M) { doc.addPage(); y = M; } }
  function text(str, x, size, color, style) {
    doc.setFont("helvetica", style || "normal"); doc.setFontSize(size); doc.setTextColor(...(color || C.text));
    doc.text(str, x, y);
  }
  function wrapped(str, x, size, color, lh) {
    doc.setFont("helvetica", "normal"); doc.setFontSize(size); doc.setTextColor(...(color || C.text));
    const lines = doc.splitTextToSize(str, CW - (x - M));
    lines.forEach(line => { ensure(lh); doc.text(line, x, y); y += lh; });
  }
  function sectionTitle(str) {
    ensure(34); y += 8;
    doc.setFillColor(...C.primary); doc.roundedRect(M, y - 9, 4, 13, 1, 1, "F");
    text(str, M + 12, 13, C.text, "bold"); y += 18;
    doc.setDrawColor(...C.track); doc.line(M, y - 4, PW - M, y - 4); y += 6;
  }
  function bar(label, val) {
    ensure(26);
    text(label, M, 9.5, C.muted); text(val + "%", PW - M - 24, 9.5, C.text, "bold"); y += 6;
    doc.setFillColor(...C.track); doc.roundedRect(M, y, CW, 6, 3, 3, "F");
    doc.setFillColor(...C.primary); doc.roundedRect(M, y, CW * val / 100, 6, 3, 3, "F");
    y += 16;
  }

  // ---- Header ----
  doc.setFillColor(...C.primary); doc.roundedRect(M, y, 30, 30, 7, 7, "F");
  doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(13);
  doc.text("IQ", M + 15, y + 19, { align: "center" });
  doc.setTextColor(...C.text); doc.setFontSize(19); doc.text("ResumeIQ", M + 40, y + 14);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...C.muted);
  doc.text("Resume Analysis Report", M + 40, y + 26);
  const date = new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
  doc.text(date, PW - M, y + 14, { align: "right" });
  y += 48;
  doc.setDrawColor(...C.track); doc.line(M, y, PW - M, y); y += 24;

  // ---- Score hero ----
  doc.setFont("helvetica", "bold"); doc.setFontSize(46); doc.setTextColor(...C.primary);
  doc.text(`${r.scores.overall}%`, M, y + 8);
  doc.setFontSize(12); doc.setTextColor(...C.text); doc.text("Overall Match Score", M + 120, y - 6);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(...C.muted);
  doc.text(`${r.counts.matched} of ${r.counts.jdSkills} key skills matched`, M + 120, y + 10);
  doc.text(`${r.counts.issues} issues found  ·  ${r.counts.fixes} suggestions`, M + 120, y + 24);
  y += 40;

  // ---- Executive summary ----
  sectionTitle("Executive Summary");
  wrapped(r.summary.text, M, 10.5, C.text, 15);
  y += 6;

  // ---- Score breakdown ----
  sectionTitle("How Your Score Was Calculated");
  wrapped("Match Score = 45% Keyword Match + 30% Content Match + 25% Resume Completeness", M, 9.5, C.muted, 14);
  y += 4;
  bar("Keyword Match (45%)", r.scores.keywordOverlap);
  bar("Content Match (30%)", r.scores.contentMatch);
  bar("Resume Completeness (25%)", r.scores.completeness);

  // ---- Issues ----
  sectionTitle(`Issues Found (${r.issues.length})`);
  r.issues.forEach(i => {
    ensure(40);
    const col = sev(i.severity);
    doc.setFillColor(...col); doc.circle(M + 3, y - 3, 3, "F");
    text(i.name, M + 12, 11, C.text, "bold");
    doc.setFont("helvetica", "bold"); doc.setFontSize(8); doc.setTextColor(...col);
    doc.text(i.severity.toUpperCase(), PW - M, y, { align: "right" });
    y += 14;
    wrapped(i.impact, M + 12, 9.5, C.muted, 13);
    y += 6;
  });

  // ---- Missing skills ----
  if (r.missing.length) {
    sectionTitle("Missing Skills & Keywords");
    wrapped(r.missing.map(m => `${m.skill} (${m.count}x)`).join("   •   "), M, 10, C.danger, 15);
    y += 4;
  }

  // ---- Suggested keywords ----
  if (r.suggestedKeywords.length) {
    sectionTitle("Suggested Keywords to Add");
    r.suggestedKeywords.forEach(s => {
      ensure(28);
      text(s.skill, M, 10.5, C.text, "bold"); y += 13;
      wrapped(s.suggestions.join(", "), M + 12, 9.5, C.muted, 13);
      y += 4;
    });
  }

  // ---- Fixes ----
  sectionTitle("Recommended Fixes");
  r.fixes.forEach((f, n) => {
    ensure(34);
    text(`${n + 1}. ${f.title}`, M, 10.5, C.text, "bold");
    doc.setFont("helvetica", "bold"); doc.setFontSize(8); doc.setTextColor(...sev(f.priority));
    doc.text(f.priority.toUpperCase(), PW - M, y, { align: "right" }); y += 13;
    wrapped(f.detail, M + 12, 9.5, C.muted, 13);
    y += 6;
  });

  // ---- Footer on every page ----
  const pages = doc.internal.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...C.track); doc.line(M, PH - 30, PW - M, PH - 30);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...C.muted);
    doc.text("Generated by ResumeIQ · Analyzed locally in your browser", M, PH - 18);
    doc.text(`Page ${p} of ${pages}`, PW - M, PH - 18, { align: "right" });
  }

  doc.save("ResumeIQ_Report.pdf");
}
