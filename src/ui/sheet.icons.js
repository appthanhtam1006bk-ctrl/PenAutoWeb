// ============================================================
// PenAutoWeb — Sheet IDE: icon SVG dùng chung (v3.79.0 · P8)
// Tất cả icon đơn sắc currentColor, viewBox 16×16.
// ============================================================

const svg = (body) =>
    '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" ' +
    'stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    body + "</svg>";

const SICON = {
    palette: svg('<rect x="2" y="2" width="12" height="12" rx="2"/><path d="M2 6h12"/><circle cx="5" cy="9.5" r="1" fill="#c00000" stroke="none"/><circle cx="8" cy="9.5" r="1" fill="#00b050" stroke="none"/><circle cx="11" cy="9.5" r="1" fill="#0070c0" stroke="none"/>'),
    pencil: svg('<path d="M3 12.5l1-3L11 2.5l2.5 2.5L6.5 12z"/><path d="M9.5 4.5l2 2"/>'),
    grid: svg('<rect x="2.5" y="2.5" width="11" height="11" rx="1"/><path d="M2.5 6.5h11M2.5 10h11M6 2.5v11M10 2.5v11"/>'),
    eraser: svg('<path d="M6 13h7M3 10l6-6 4 4-4 4H5z"/><path d="M7 6l4 4"/>'),
    gear: svg('<circle cx="8" cy="8" r="2.2"/><path d="M8 1.8v2M8 12.2v2M1.8 8h2M12.2 8h2M3.6 3.6l1.4 1.4M11 11l1.4 1.4M12.4 3.6L11 5M5 11l-1.4 1.4"/>'),
    search: svg('<circle cx="7" cy="7" r="4"/><path d="M10 10l3.5 3.5"/>'),
    bookmark: svg('<path d="M4 2.5h8v11l-4-2.5-4 2.5z"/>'),
    clock: svg('<circle cx="8" cy="8" r="6"/><path d="M8 4v4l3 2"/>'),
    broom: svg('<path d="M9 2l5 4-2 2-5-4z"/><path d="M7 5l-4 5 3 3 5-4"/><path d="M4 10l3 3"/>'),
    scissors: svg('<circle cx="4.5" cy="12" r="1.9"/><circle cx="11.5" cy="12" r="1.9"/><path d="M6 10.5L12.5 4M10 10.5L3.5 4"/>'),
    refresh: svg('<path d="M13.5 8a5.5 5.5 0 11-1.6-3.9"/><path d="M13.5 2v3h-3"/>'),
    eye: svg('<path d="M2 8c2-3 4-4.5 6-4.5S12 5 14 8c-2 3-4 4.5-6 4.5S4 11 2 8z"/><circle cx="8" cy="8" r="2"/>'),
    bolt: svg('<path d="M9 1L3 9h4l-1 6 6-8H8l1-6z"/>'),
    hash: svg('<path d="M6 2L5 14M11 2L10 14M2.5 6h11M2 10h11"/>'),
    insert: svg('<rect x="2.5" y="2.5" width="11" height="11" rx="1.5"/><path d="M8 5.5v5M5.5 8h5"/>'),
    delete: svg('<path d="M4 5h8M6.5 5V3.5h3V5M5 5l.6 8h4.8L11 5"/>'),
    close: svg('<path d="M4 4l8 8M12 4l-8 8"/>'),
    arrowDown: svg('<path d="M8 3v10M4.5 9.5L8 13l3.5-3.5"/>'),
    arrowUp: svg('<path d="M8 13V3M4.5 6.5L8 3l3.5 3.5"/>'),
    arrowLeft: svg('<path d="M13 8H3M6.5 4.5L3 8l3.5 3.5"/>'),
    arrowRight: svg('<path d="M3 8h10M9.5 4.5L13 8l-3.5 3.5"/>'),
    paintbrush: svg('<path d="M13.5 2.5l-7 7"/><path d="M6.5 9.5c-1.5 0-2.5 1-2.5 2.5 0 .8-.7 1.5-1.5 1.5 1 1 2.2 1 3 .2.6-.6 1-1.4 1-2.2z"/>'),
    sparkline: svg('<path d="M1.5 12.5l3.5-5 3 2.5 3.5-6 3 3.5"/><circle cx="5" cy="7.5" r=".9" fill="currentColor" stroke="none"/><circle cx="11.5" cy="4" r=".9" fill="currentColor" stroke="none"/>')
};

/** Lấy SVG theo tên ("" nếu không có). */
function sIcon(name) {
    return SICON[name] || "";
}

// ============================================================
// ⭐ v3.105 — Icon set cho Conditional Formatting (Excel 2021)
// Khác với icon giao diện (đơn sắc currentColor), nhóm này MÃU HOÁ:
// màu là dữ liệu (đỏ = thấp, vàng = giữa, xanh = cao) như Excel.
// Hình vẽ bằng path, không dùng emoji/ky tự.
// ============================================================
const CF_LOW = "#e16056";      // Excel: đỏ nhạt
const CF_MID = "#f7c331";      // Excel: vàng
const CF_HIGH = "#63be7b";     // Excel: xanh lá
const CF_NEUTRAL = "#808080";

function cfSvg(body, size = 14) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 16 16" aria-hidden="true">${body}</svg>`;
}

// Màu theo bậc (0 = thấp nhất) trên `count` bậc
function cfTierColor(tier, count) {
    if (count <= 1) return CF_HIGH;
    const ratio = tier / (count - 1);
    if (count === 2) return ratio < 0.5 ? CF_LOW : CF_HIGH;
    if (ratio < 0.34) return CF_LOW;
    if (ratio > 0.66) return CF_HIGH;
    return CF_MID;
}

const ARROW_D = "M8 2.2 L12.2 7 H9.4 V13.6 H6.6 V7 H3.8 Z";

function arrowGlyph(tier, count) {
    // bậc thấp -> mũi tên quay xuống, giữa -> sang phải, cao -> lên trên
    const angles = {
        3: [180, 90, 0],
        4: [180, 135, 90, 0],
        5: [180, 135, 90, 45, 0]
    };
    const a = (angles[count] || angles[3])[tier] ?? 0;
    return cfSvg(
        `<g transform="rotate(${a} 8 8)"><path d="${ARROW_D}" fill="${cfTierColor(tier, count)}" ` +
        `stroke="rgba(0,0,0,.35)" stroke-width=".7"/></g>`
    );
}

function circleGlyph(tier, count) {
    const col = cfTierColor(tier, count);
    return cfSvg(`<circle cx="8" cy="8" r="5.6" fill="${col}" stroke="rgba(0,0,0,.35)" stroke-width=".8"/>`);
}

function grayCircleGlyph(tier, count) {
    const shades = ["#9a9a9a", "#6f6f6f", "#3f3f3f", "#222222", "#000000"];
    const k = Math.min(shades.length - 1, Math.round((tier / Math.max(1, count - 1)) * (shades.length - 1)));
    return cfSvg(`<circle cx="8" cy="8" r="5.6" fill="${shades[k]}" stroke="rgba(0,0,0,.3)" stroke-width=".8"/>`);
}

function diamondGlyph(tier, count) {
    return cfSvg(`<path d="M8 1.8 L14.2 8 L8 14.2 L1.8 8 Z" fill="${cfTierColor(tier, count)}" stroke="rgba(0,0,0,.35)" stroke-width=".8"/>`);
}

function flagGlyph(tier, count) {
    return cfSvg(
        `<path d="M4 2.4 V13.8" stroke="#4a4a4a" stroke-width="1.4" stroke-linecap="round"/>` +
        `<path d="M4.8 2.8 L12.4 2.8 L9.6 5.8 L12.4 8.8 L4.8 8.8 Z" fill="${cfTierColor(tier, count)}" stroke="rgba(0,0,0,.3)" stroke-width=".7"/>`
    );
}

function symbolGlyph(tier, count) {
    const last = count - 1;
    const col = cfTierColor(tier, count);
    if (tier === last) return cfSvg(`<path d="M3 8.6 L6.3 12 L13 4.4" fill="none" stroke="${col}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`);
    if (tier === 0) return cfSvg(`<path d="M4 4 L12 12 M12 4 L4 12" fill="none" stroke="${col}" stroke-width="2.4" stroke-linecap="round"/>`);
    return cfSvg(`<path d="M8 2.6 V9.4" stroke="${col}" stroke-width="2.4" stroke-linecap="round"/><circle cx="8" cy="12.6" r="1.4" fill="${col}"/>`);
}

function starGlyph(tier, count) {
    const filled = tier >= Math.ceil((count - 1) / 2);
    return cfSvg(`<path d="M8 1.8 L10 6 L14.4 6.6 L11.2 9.8 L12 14.2 L8 12 L4 14.2 L4.8 9.8 L1.6 6.6 L6 6 Z" fill="${filled ? CF_HIGH : "none"}" stroke="${filled ? "rgba(0,0,0,.35)" : CF_NEUTRAL}" stroke-width="1"/>`);
}

function quarterGlyph(tier, count) {
    // 4 ô phần tư, tô tăng dần theo bậc
    const parts = [
        "M8 8 L8 1.6 A6.4 6.4 0 0 1 14.4 8 Z",   // góc tư trên-phải
        "M8 8 L14.4 8 A6.4 6.4 0 0 1 8 14.4 Z",  // dưới-phải
        "M8 8 L8 14.4 A6.4 6.4 0 0 1 1.6 8 Z",   // dưới-trái
        "M8 8 L1.6 8 A6.4 6.4 0 0 1 8 1.6 Z"     // trên-trái
    ];
    const n = Math.round(((tier + 1) / count) * parts.length);
    let body = '<circle cx="8" cy="8" r="6.4" fill="none" stroke="#8c8c8c" stroke-width="1"/>';
    for (let i = 0; i < n; i++) body += `<path d="${parts[i]}" fill="${CF_HIGH}" stroke="rgba(0,0,0,.25)" stroke-width=".6"/>`;
    return cfSvg(body);
}

function redBlackGlyph(tier) {
    // Excel "4 Red to Black": vuông đậm dần từ đỏ tới đen
    const shades = ["#ff0000", "#c00000", "#7f0000", "#000000"];
    return cfSvg(`<rect x="2.6" y="2.6" width="10.8" height="10.8" rx="1.6" fill="${shades[Math.min(3, tier)]}"/>`);
}

// Họ hình của từng bộ icon OOXML (ST_IconSetType)
const CF_ICON_FAMILY = {
    "3Arrows": arrowGlyph, "4Arrows": arrowGlyph, "5Arrows": arrowGlyph,
    "3ArrowsGray": grayCircleGlyph, "4ArrowsGray": grayCircleGlyph, "5ArrowsGray": grayCircleGlyph,
    "3Flags": flagGlyph,
    "3TrafficLights1": circleGlyph, "3TrafficLights2": circleGlyph,
    "4TrafficLights": circleGlyph, "5TrafficLights": circleGlyph,
    "3Signs": diamondGlyph,
    "3Symbols": symbolGlyph, "3Symbols2": symbolGlyph,
    "4RedToBlack": redBlackGlyph,
    "5Rating": starGlyph, "3Stars": starGlyph, "5Quarters": quarterGlyph
};

/** SVG cho một ô icon set ("" nếu bộ/tầng không hợp lệ). */
function cfIconSvg(setName, tier) {
    const count = /^(3|4|5)/.test(String(setName || "")) ? Number(setName[0]) : 3;
    const fn = CF_ICON_FAMILY[setName] || circleGlyph;
    const t = Math.max(0, Math.min(count - 1, Number(tier) || 0));
    return fn(t, count);
}

/** Danh sách icon (để xem trước trong hộp thoại). */
function cfIconSetPreview(setName) {
    const count = /^(3|4|5)/.test(String(setName || "")) ? Number(setName[0]) : 3;
    let out = "";
    for (let i = 0; i < count; i++) out += cfIconSvg(setName, i);
    return out;
}

export { SICON, sIcon, cfIconSvg, cfIconSetPreview, CF_ICON_FAMILY };
