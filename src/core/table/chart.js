// ============================================================
// PenAutoWeb — Core chart model + SVG renderer (v3.92.0)
// Thuần dữ liệu, không phụ thuộc DOM — dùng cho Sheet IDE Insert ▸ Charts.
// ============================================================

export const CHART_TYPES = ["column", "bar", "line", "pie"];

export const CHART_COLORS = [
    "#4472C4", "#ED7D31", "#A5A5A5", "#FFC000",
    "#5B9BD5", "#70AD47", "#264478", "#9E480E"
];

function isNum(v) {
    return typeof v === "number" && Number.isFinite(v);
}

function colName(c) {
    let s = "";
    let n = c + 1;
    while (n > 0) {
        const r = (n - 1) % 26;
        s = String.fromCharCode(65 + r) + s;
        n = Math.floor((n - 1) / 26);
    }
    return s;
}

function esc(v) {
    return String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;")
        .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/**
 * Xây model biểu đồ từ ma trận giá trị đã tính (2D).
 * Hàng đầu là header nếu các ô sau cột 1 là chuỗi và bên dưới có số.
 * Cột đầu là nhãn nếu tất cả các ô dữ liệu ở cột đó là chuỗi khác rỗng.
 */
export function buildChartModel(matrix, opts = {}) {
    const type = CHART_TYPES.includes(opts.type) ? opts.type : "column";
    const rows = Array.isArray(matrix) ? matrix.length : 0;
    const cols = rows && Array.isArray(matrix[0]) ? matrix[0].length : 0;
    if (!rows || !cols) throw new Error("Vùng dữ liệu rỗng");

    const headerRow = cols > 1 && rows > 1
        && matrix[0].slice(1).some(v => typeof v === "string" && v.trim() !== "")
        && matrix.slice(1).some(row => row.slice(1).some(isNum));

    const startRow = headerRow ? 1 : 0;
    const firstColText = rows - startRow >= 1 && cols > 1
        && matrix.slice(startRow).every(row => !isNum(row[0])
            && String(row[0] ?? "").trim() !== "");
    const startCol = firstColText ? 1 : 0;

    const categories = [];
    for (let r = startRow; r < rows; r++) {
        const label = startCol === 1 ? String(matrix[r][0] ?? "").trim() : String(r + 1);
        categories.push(label || String(r + 1));
    }

    const series = [];
    for (let c = startCol; c < cols; c++) {
        const values = [];
        let hasNum = false;
        for (let r = startRow; r < rows; r++) {
            const v = matrix[r][c];
            values.push(isNum(v) ? v : null);
            if (isNum(v)) hasNum = true;
        }
        if (!hasNum) continue;
        const header = headerRow ? matrix[0][c] : null;
        const name = header != null && String(header).trim() !== ""
            ? String(header).trim()
            : `Cột ${colName(c)}`;
        series.push({ name, values });
    }
    if (!series.length) throw new Error("Không có dữ liệu số trong vùng chọn");

    const guessed = headerRow && series.length === 1
        ? series[0].name
        : "Biểu đồ";

    return {
        type,
        title: opts.title || guessed,
        categories,
        series: type === "pie" ? series.slice(0, 1) : series.slice(0, 4)
    };
}

function niceStep(raw) {
    const p = Math.pow(10, Math.floor(Math.log10(raw || 1)));
    const n = raw / p;
    const f = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
    return f * p;
}

function fmtNum(v) {
    const a = Math.abs(v);
    if (a >= 1e9) return (v / 1e9).toFixed(1).replace(/\.0$/, "") + "B";
    if (a >= 1e6) return (v / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
    if (a >= 1e3) return (v / 1e3).toFixed(1).replace(/\.0$/, "") + "K";
    return String(Math.round(v * 10) / 10);
}

function valuesScale(model) {
    const vals = [];
    for (const s of model.series) for (const v of s.values) if (isNum(v)) vals.push(v);
    let min = Math.min(0, ...vals);
    let max = Math.max(0, ...vals);
    if (min === max) max = min + 1;
    const step = niceStep((max - min) / 4);
    min = Math.floor(min / step) * step;
    max = Math.ceil(max / step) * step;
    const ticks = [];
    for (let v = min; v <= max + step / 2; v += step) ticks.push(v);
    return { min, max, ticks };
}

function legendSvg(model, x, y) {
    let out = "";
    model.series.forEach((s, i) => {
        const yy = y + i * 14;
        out += `<rect x="${x}" y="${yy - 8}" width="9" height="9" fill="${CHART_COLORS[i % CHART_COLORS.length]}"/>`;
        out += `<text x="${x + 13}" y="${yy}" font-size="9" fill="#595959">${esc(s.name).slice(0, 22)}</text>`;
    });
    return out;
}

function cartesianSvg(model, width, height) {
    const left = 42;
    const right = 12;
    const top = 30;
    const bottom = 24;
    const plotW = Math.max(20, width - left - right);
    const plotH = Math.max(20, height - top - bottom);
    const scale = valuesScale(model);
    const y = (v) => top + plotH * ((scale.max - v) / (scale.max - scale.min));
    const n = model.categories.length || 1;
    const groupW = plotW / n;
    let grid = "";
    for (const t of scale.ticks) {
        const yy = y(t);
        grid += `<line x1="${left}" y1="${yy.toFixed(1)}" x2="${left + plotW}" y2="${yy.toFixed(1)}" stroke="#e1dfdd" stroke-width="1"/>`;
        grid += `<text x="${left - 6}" y="${(yy + 3).toFixed(1)}" font-size="9" text-anchor="end" fill="#7f7f7f">${fmtNum(t)}</text>`;
    }
    let cats = "";
    model.categories.forEach((c, i) => {
        if (n > 12 && i % 2) return;
        const cx = left + groupW * i + groupW / 2;
        cats += `<text x="${cx.toFixed(1)}" y="${top + plotH + 14}" font-size="9" text-anchor="middle" fill="#595959">${esc(c).slice(0, 14)}</text>`;
    });
    return {
        left, top, plotW, plotH, groupW, scale, y, grid, cats, right, bottom
    };
}

function columnSvg(model, width, height) {
    const g = cartesianSvg(model, width, height);
    const count = model.series.length;
    let bars = "";
    model.categories.forEach((_, i) => {
        let total = Math.min(g.groupW * 0.72, count * 28);
        const barW = Math.max(2, total / count);
        let x = g.left + g.groupW * i + (g.groupW - total) / 2;
        model.series.forEach((s, j) => {
            const v = s.values[i];
            if (isNum(v)) {
                const y0 = g.y(0);
                const y1 = g.y(v);
                const h = Math.abs(y1 - y0);
                const yy = Math.min(y0, y1);
                bars += `<rect x="${x.toFixed(1)}" y="${yy.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" fill="${CHART_COLORS[j % CHART_COLORS.length]}"><title>${esc(s.name)}: ${fmtNum(v)}</title></rect>`;
            }
            x += barW;
        });
    });
    return `${g.grid}${bars}${g.cats}
        <line x1="${g.left}" y1="${g.top + g.plotH}" x2="${g.left + g.plotW}" y2="${g.top + g.plotH}" stroke="#bfbfbf"/>`;
}

function barSvg(model, width, height) {
    const g = cartesianSvg(model, width, height);
    const count = model.series.length;
    const span = (g.scale.max - g.scale.min) || 1;
    const xScale = (v) => g.left + g.plotW * ((v - g.scale.min) / span);
    let bars = "";
    model.categories.forEach((_, i) => {
        const total = Math.min(g.plotH / (model.categories.length || 1) * 0.72, count * 18);
        const barH = Math.max(2, total / count);
        let y = g.top + (g.plotH / (model.categories.length || 1)) * i
            + ((g.plotH / (model.categories.length || 1)) - total) / 2;
        model.series.forEach((s, j) => {
            const v = s.values[i];
            if (isNum(v)) {
                const x0 = xScale(0);
                const x1 = xScale(v);
                bars += `<rect x="${Math.min(x0, x1).toFixed(1)}" y="${y.toFixed(1)}" width="${Math.abs(x1 - x0).toFixed(1)}" height="${barH.toFixed(1)}" fill="${CHART_COLORS[j % CHART_COLORS.length]}"><title>${esc(s.name)}: ${fmtNum(v)}</title></rect>`;
            }
            y += barH;
        });
    });
    return `${g.grid}${bars}${g.cats}
        <line x1="${g.left}" y1="${g.top}" x2="${g.left}" y2="${g.top + g.plotH}" stroke="#bfbfbf"/>`;
}

function lineSvg(model, width, height) {
    const g = cartesianSvg(model, width, height);
    let lines = "";
    model.series.forEach((s, j) => {
        const color = CHART_COLORS[j % CHART_COLORS.length];
        let d = "";
        let drawing = false;
        s.values.forEach((v, i) => {
            if (!isNum(v)) { drawing = false; return; }
            const x = g.left + g.groupW * i + g.groupW / 2;
            const y = g.y(v);
            d += `${drawing ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)} `;
            drawing = true;
        });
        if (d) lines += `<path d="${d.trim()}" fill="none" stroke="${color}" stroke-width="2"/>`;
        s.values.forEach((v, i) => {
            if (!isNum(v)) return;
            const x = g.left + g.groupW * i + g.groupW / 2;
            const y = g.y(v);
            lines += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.4" fill="${color}"><title>${esc(s.name)}: ${fmtNum(v)}</title></circle>`;
        });
    });
    return `${g.grid}${lines}${g.cats}
        <line x1="${g.left}" y1="${g.top + g.plotH}" x2="${g.left + g.plotW}" y2="${g.top + g.plotH}" stroke="#bfbfbf"/>`;
}

function pieSvg(model, width, height) {
    const s = model.series[0];
    const vals = s.values.map(v => (isNum(v) && v > 0 ? v : 0));
    const total = vals.reduce((a, b) => a + b, 0);
    const cx = width * 0.34;
    const cy = height / 2 + 6;
    const r = Math.max(20, Math.min(width * 0.26, height * 0.33));
    if (!total) return `<text x="${width / 2}" y="${height / 2}" text-anchor="middle" font-size="11" fill="#7f7f7f">Không có dữ liệu dương</text>`;
    let angle = -Math.PI / 2;
    let paths = "";
    vals.forEach((v, i) => {
        if (!v) return;
        const a = (v / total) * Math.PI * 2;
        const x1 = cx + r * Math.cos(angle);
        const y1 = cy + r * Math.sin(angle);
        const x2 = cx + r * Math.cos(angle + a);
        const y2 = cy + r * Math.sin(angle + a);
        const large = a > Math.PI ? 1 : 0;
        paths += `<path d="M${cx.toFixed(1)} ${cy.toFixed(1)} L${x1.toFixed(1)} ${y1.toFixed(1)} A${r.toFixed(1)} ${r.toFixed(1)} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z" fill="${CHART_COLORS[i % CHART_COLORS.length]}"><title>${esc(model.categories[i] || "")}: ${fmtNum(v)}</title></path>`;
        angle += a;
    });
    let legend = "";
    model.categories.slice(0, 8).forEach((c, i) => {
        const yy = 42 + i * 15;
        legend += `<rect x="${width * 0.66}" y="${yy - 8}" width="9" height="9" fill="${CHART_COLORS[i % CHART_COLORS.length]}"/>`;
        const pct = total ? Math.round((vals[i] / total) * 100) : 0;
        legend += `<text x="${width * 0.66 + 13}" y="${yy}" font-size="9" fill="#595959">${esc(c).slice(0, 16)} ${pct}%</text>`;
    });
    return `${paths}${legend}`;
}

/** Sinh SVG cho model biểu đồ. */
export function buildChartSvg(model, width = 360, height = 220) {
    const w = Math.max(120, Number(width) || 360);
    const h = Math.max(80, Number(height) || 220);
    const body = model.type === "bar" ? barSvg(model, w, h)
        : model.type === "line" ? lineSvg(model, w, h)
            : model.type === "pie" ? pieSvg(model, w, h)
                : columnSvg(model, w, h);
    const legendY = 20;
    const legend = model.type === "pie" || model.series.length < 2
        ? ""
        : legendSvg(model, w - 90, legendY);
    return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(model.title)}">
        <rect x="0" y="0" width="${w}" height="${h}" fill="#ffffff"/>
        <text x="10" y="18" font-size="11" font-weight="600" fill="#404040">${esc(model.title).slice(0, 48)}</text>
        ${legend}
        ${body}
    </svg>`;
}
