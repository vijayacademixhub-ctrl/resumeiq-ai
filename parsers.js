/* parsers.js — extract plain text from PDF / DOCX / TXT files.
   Uses pdf.js (PDF) and mammoth.js (DOCX) loaded from CDN in index.html.
   Each function rejects with a friendly message if the library or file is unusable,
   so the UI can fall back to "paste your text instead". */

const ACCEPTED_EXT = ["txt", "pdf", "docx"];

function fileExt(name) { return (name.split(".").pop() || "").toLowerCase(); }

function fmtFileSize(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1024 / 1024).toFixed(1) + " MB";
}

function readTxt(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error("Couldn't read the file"));
    r.readAsText(file);
  });
}

async function readPdf(file) {
  if (typeof pdfjsLib === "undefined") throw new Error("PDF support needs an internet connection — paste the text instead");
  const buf = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buf, isEvalSupported: false }).promise;
  let out = "";
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    out += content.items.map(i => i.str).join(" ") + "\n";
  }
  if (!out.trim()) throw new Error("This looks like a scanned PDF (no selectable text) — paste the text instead");
  return out;
}

async function readDocx(file) {
  if (typeof mammoth === "undefined") throw new Error("DOCX support needs an internet connection — paste the text instead");
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  if (!result.value.trim()) throw new Error("Couldn't extract text from this DOCX — paste the text instead");
  return result.value;
}

// Returns { text } or throws Error with a user-friendly message.
async function extractText(file) {
  const ext = fileExt(file.name);
  if (!ACCEPTED_EXT.includes(ext)) throw new Error("Unsupported file. Use PDF, DOCX or TXT");
  if (file.size > 8 * 1024 * 1024) throw new Error("File too large (max 8 MB)");
  if (ext === "txt") return { text: await readTxt(file) };
  if (ext === "pdf") return { text: await readPdf(file) };
  if (ext === "docx") return { text: await readDocx(file) };
}
