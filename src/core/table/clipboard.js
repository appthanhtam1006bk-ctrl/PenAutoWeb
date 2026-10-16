// Parse/serialize clipboard: ưu tiên HTML (giữ cột), fallback TSV.

export function parseTSV(text) {
  if (!text) return [];
  // Chuẩn hoá CRLF, bỏ dòng cuối rỗng
  const lines = String(text).replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  if (lines.length && lines[lines.length - 1] === "") lines.pop();
  return lines.map(line => line.split("\t").map(cell => coerce(cell)));
}

export function parseHTML(html) {
  if (!html) return [];
  try {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const table = doc.querySelector("table");
    if (!table) return [];
    const rows = [];
    const trs = table.querySelectorAll("tr");
    let maxCols = 0;
    const grid = [];
    for (const tr of trs) {
      const line = [];
      for (const td of tr.querySelectorAll("th, td")) {
        const span = Math.max(1, parseInt(td.getAttribute("colspan") || "1", 10) || 1);
        const text = (td.textContent || "").trim();
        const val = coerce(text);
        line.push(val);
        for (let i = 1; i < span; i++) line.push("");
      }
      if (line.length > maxCols) maxCols = line.length;
      grid.push(line);
    }
    // Pad
    for (const line of grid) while (line.length < maxCols) line.push("");
    return grid;
  } catch {
    return [];
  }
}

export function parseClipboard({ html, text }) {
  if (html) {
    const g = parseHTML(html);
    if (g.length) return g;
  }
  return parseTSV(text);
}

export function toTSV(grid) {
  return (grid || []).map(row =>
    row.map(v => v == null ? "" : String(v)).join("\t")
  ).join("\n");
}

export function toHTML(grid) {
  const rows = (grid || []).map(row =>
    "<tr>" + row.map(v => `<td>${escapeHtml(v == null ? "" : String(v))}</td>`).join("") + "</tr>"
  ).join("");
  return `<table>${rows}</table>`;
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
}

// Coerce: tự nhận number/bool, giữ string còn lại
function coerce(s) {
  if (typeof s !== "string") return s;
  const t = s.trim();
  if (t === "") return "";
  if (t === "true") return true;
  if (t === "false") return false;
  if (/^-?\d+$/.test(t) && t.length < 16) {
    const n = parseInt(t, 10);
    if (String(n) === t) return n;
  }
  if (/^-?\d+\.\d+$/.test(t)) {
    const n = parseFloat(t);
    if (String(n) === t) return n;
  }
  return s;
}