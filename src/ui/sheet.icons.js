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
    paintbrush: svg('<path d="M13.5 2.5l-7 7"/><path d="M6.5 9.5c-1.5 0-2.5 1-2.5 2.5 0 .8-.7 1.5-1.5 1.5 1 1 2.2 1 3 .2.6-.6 1-1.4 1-2.2z"/>')
};

/** Lấy SVG theo tên ("" nếu không có). */
function sIcon(name) {
    return SICON[name] || "";
}

export { SICON, sIcon };
