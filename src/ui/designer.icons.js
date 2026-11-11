// ============================================================
// PenAutoWeb — Designer icons (SVG đơn sắc, đồng bộ ribbon/Bảng tính)
// viewBox 16×16, stroke/fill currentColor. Dùng cho icon ĐỘNG (palette,
// step, detail, panel chrome). Icon TĨNH nằm inline trong designer.html.
// ============================================================
const S = (inner) => `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const F = (inner) => `<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor">${inner}</svg>`;

// ── Icon theo loại block (action panel + step + detail) ──────
export const BLOCK_ICONS = {
  navigate: S('<circle cx="8" cy="8" r="5.5"/><path d="M2.5 8h11M8 2.5c2 2 2 9 0 11M8 2.5c-2 2-2 9 0 11"/>'),
  click: S('<path d="M5 2.5l7 4-3 .8-.8 3z"/><path d="M8.2 10.3L11 13.5" />'),
  input: S('<rect x="2" y="4" width="12" height="8" rx="1"/><path d="M4.5 8h5M4.5 6v4"/>'),
  select: S('<rect x="2" y="4" width="12" height="8" rx="1"/><path d="M4 6.5h6M4 9.5h4"/><path d="M11 9.5l1.5 1.5L14 9.5"/>'),
  check: S('<rect x="3" y="3" width="10" height="10" rx="1"/><path d="M5.5 8l1.8 1.8L10.5 6.2"/>'),
  hover: S('<path d="M8 2v3M8 11v3M2 8h3M11 8h3"/><circle cx="8" cy="8" r="2"/>'),
  scroll: S('<rect x="6" y="2" width="4" height="12" rx="1"/><path d="M8 5v6M6.8 9.5L8 11l1.2-1.5"/>'),
  wait: S('<circle cx="8" cy="8" r="5.5"/><path d="M8 5v3l2 1.5"/>'),
  extract: S('<path d="M4 2.5h6l2 2v9H4z"/><path d="M6 7h4M6 10h4"/>'),
  upload: S('<path d="M2 11v2.5h12V11"/><path d="M8 9V2.5M5 5.5L8 2.5l3 3"/>'),
  screenshot: S('<rect x="2" y="3.5" width="12" height="9" rx="1"/><circle cx="8" cy="8" r="2.2"/>'),
  set: S('<path d="M3 4h10M3 8h10M3 12h6"/><circle cx="11.5" cy="12" r="1.4"/>'),
  math: S('<text x="2" y="12" font-size="11" font-weight="bold" fill="currentColor" stroke="none">&#177;</text>'),
  table: S('<rect x="2" y="2.5" width="12" height="11" rx="1"/><path d="M2 6h12M2 9.5h12M6 2.5v11M10 2.5v11"/>'),
  if: S('<path d="M8 2v4M8 6H4v8M8 6h4v8"/><circle cx="4" cy="14" r="0"/>'),
  forEach: S('<path d="M3 4h10M3 8h10M3 12h10"/><path d="M11 10l2 2-2 2"/>'),
  while: S('<path d="M12.5 8a4.5 4.5 0 11-1.3-3.2"/><path d="M12.5 3v3h-3"/>'),
  break: S('<circle cx="8" cy="8" r="5.5"/><rect x="5.5" y="5.5" width="5" height="5" rx="0.5" fill="currentColor" stroke="none"/>'),
  continue: S('<circle cx="8" cy="8" r="5.5"/><path d="M6.5 5.5l3.5 2.5-3.5 2.5z" fill="currentColor" stroke="none"/>'),
  call: S('<path d="M4 4h4l2 2v6H4z"/><path d="M10 8h3M11.5 6.5L13 8l-1.5 1.5"/>'),
  return: S('<path d="M9 3.5H5l-2 2 2 2h4"/><path d="M5.5 5.5v7"/>'),
  throw: S('<path d="M8 2.5L14 13H2z"/><path d="M8 6.5v3M8 11.2v.1"/>'),
  try: S('<path d="M8 2.5l5 2v4c0 3-2.4 4.6-5 5.5-2.6-.9-5-2.5-5-5.5v-4z"/><path d="M6 8l1.5 1.5L10.5 6.5"/>'),
  retry: S('<path d="M12.5 8a4.5 4.5 0 11-1.3-3.2"/><path d="M12.5 3v3h-3"/>'),
  dialog: S('<path d="M2.5 3.5h11v7h-6L4.5 13.5V10.5h-2z"/>'),
  log: S('<rect x="3" y="2.5" width="10" height="11" rx="1"/><path d="M5.5 6h5M5.5 8.5h5M5.5 11h3"/>'),
  sleep: S('<path d="M9 3h4l-4 4h4"/><path d="M4 9h3l-3 3h3"/>'),
  script: S('<path d="M5.5 4L2 8l3.5 4M10.5 4L14 8l-3.5 4"/><path d="M9 2.5L7 13.5"/>'),
  // legacy
  switch: S('<path d="M3 5h6a3 3 0 010 6H6"/><path d="M5 3L3 5l2 2M8 9l2 2-2 2"/>'),
  waitFor: S('<circle cx="8" cy="8" r="5.5"/><path d="M8 5v3l2 1.5"/>'),
  waitNav: S('<circle cx="8" cy="8" r="5.5"/><path d="M2.5 8h11M8 2.5c2 2 2 9 0 11M8 2.5c-2 2-2 9 0 11"/>'),
  waitNet: S('<circle cx="8" cy="8" r="5.5"/><path d="M2.5 8h11"/>'),
  waitAny: S('<circle cx="8" cy="8" r="5.5"/><circle cx="8" cy="8" r="2"/>'),
  evalJS: S('<path d="M5 4L2.5 8 5 12M11 4l2.5 4L11 12"/>'),
  __default: S('<rect x="3" y="3" width="10" height="10" rx="1.5"/><path d="M6 8h4M8 6v4"/>')
};

export function blockIcon(type) { return BLOCK_ICONS[type] || BLOCK_ICONS.__default; }

// ── Icon UI dùng chung (markers, panel chrome động) ─────────
export const UI_ICONS = {
  check: S('<path d="M3 8.5l3 3L13 4.5"/>'),
  branch: S('<path d="M4 3v6a3 3 0 003 3h6"/><path d="M11 10l2 2-2 2"/>'),
  end: S('<path d="M3 8h10"/>'),
  dot: F('<circle cx="8" cy="8" r="3.5"/>'),
  plus: S('<path d="M8 3v10M3 8h10"/>'),
  trash: S('<path d="M4 5h8M6.5 5V3.5h3V5M5 5l.6 8h4.8L11 5"/><path d="M7 7.5v3.5M9 7.5v3.5"/>'),
  copy: S('<rect x="6" y="6" width="7.5" height="7.5" rx="1.2"/><path d="M10.5 6V4A1.4 1.4 0 009 2.6H4.4A1.4 1.4 0 003 4v4.6A1.4 1.4 0 004.4 10H6"/>'),
  pencil: S('<path d="M10.5 2.5l3 3L6 13H3v-3z"/>'),
  chart: S('<path d="M3 13V3M3 13h10"/><path d="M6 10V7M9 10V5M12 10V8"/>'),
  info: S('<circle cx="8" cy="8" r="5.5"/><path d="M8 7v4M8 5.2v.1"/>'),
  refresh: S('<path d="M12.5 8a4.5 4.5 0 11-1.3-3.2"/><path d="M12.5 3v3h-3"/>'),
  download: S('<path d="M2 11v2.5h12V11"/><path d="M8 2v7M5 6.5L8 9.5l3-3"/>'),
  chevronRight: S('<path d="M6 3l5 5-5 5"/>'),
  chevronDown: S('<path d="M3 6l5 5 5-5"/>'),
  close: S('<path d="M4 4l8 8M12 4l-8 8"/>'),
  warn: S('<path d="M8 2.5L14 13H2z"/><path d="M8 6.5v3M8 11.2v.1"/>'),
  history: S('<circle cx="8" cy="8" r="5.5"/><path d="M8 4.5V8l2.5 1.5"/>')
};

export function uiIcon(name) { return UI_ICONS[name] || ""; }

// ── Emoji → SVG (interception ở tầng render cho 27 panel) ────
// Dùng trong designer.panels.detail.js: emojisToSvg(panel.render(...)).
export const EMOJI_SVG = {
  '\u2B50': S('<path d="M8 2.2l1.9 3.9 4.1.6-3 2.9.7 4.1L8 11.8 4.3 13.7l.7-4.1-3-2.9 4.1-.6z"/>'),            // ⭐
  '\u{1F3AF}': S('<circle cx="8" cy="8" r="5.5"/><circle cx="8" cy="8" r="2"/><path d="M8 1v2M8 13v2M1 8h2M13 8h2"/>'), // 🎯
  '\u{1F441}': S('<path d="M1.5 8S4 4 8 4s6.5 4 6.5 4S12 12 8 12 1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2"/>'),           // 👁
  '\u{1F5D1}': S('<path d="M4 5h8M6.5 5V3.5h3V5M5 5l.6 8h4.8L11 5"/><path d="M7 7.5v3.5M9 7.5v3.5"/>'),                    // 🗑
  '\u{1F4E5}': S('<path d="M2 11v2.5h12V11"/><path d="M8 2v7M5 6.5L8 9.5l3-3"/>'),                                          // 📥
  '\u{1F4E4}': S('<path d="M2 11v2.5h12V11"/><path d="M8 9.5V2.5M5 5.5L8 2.5l3 3"/>'),                                      // 📤
  '\u{1F4CB}': S('<rect x="3" y="2.5" width="10" height="11" rx="1"/><path d="M5.5 6h5M5.5 8.5h5M5.5 11h3"/>'),            // 📋
  '\u23F3': S('<path d="M4 2.5h8M4 13.5h8M4 2.5c0 3 4 3.5 4 5.5 0-2 4-2.5 4-5.5M4 13.5c0-3 4-3.5 4-5.5 0 2 4 2.5 4 5.5"/>'), // ⏳
  '\u23F1': S('<circle cx="8" cy="8.5" r="5"/><path d="M8 5.5v3l2 1.4M6 2h4"/>'),                                          // ⏱
  '\u{1F4DD}': S('<path d="M4 2.5h6l2 2v9H4z"/><path d="M6 7h5M6 10h5"/>'),                                                   // 📝
  '\u{1F4CA}': S('<path d="M3 13V3M3 13h10"/><path d="M6 10V7M9 10V5M12 10V8"/>'),                                           // 📊
  '\u26A1': S('<path d="M8 1.5L4 9h3l-1 5.5L10 7H7z"/>'),                                                                   // ⚡
  '\u{1F4AC}': S('<path d="M2.5 3.5h11v7h-6L4.5 13.5V10.5h-2z"/>'),                                                          // 💬
  '\u270F': S('<path d="M10.5 2.5l3 3L6 13H3v-3z"/>'),                                                                      // ✏
  '\u2795': S('<path d="M8 3v10M3 8h10"/>'),                                                                                // ➕
  '\u{1F4BE}': S('<path d="M3 2.5h8l2 2v9H3z"/><rect x="5" y="2.5" width="4" height="3"/><rect x="5" y="8" width="6" height="5.5"/>'), // 💾
  '\u{1F512}': S('<rect x="3.5" y="7" width="9" height="6.5" rx="1"/><path d="M5.5 7V5.5a2.5 2.5 0 015 0V7"/>'),             // 🔒
  '\u{1F513}': S('<rect x="3.5" y="7" width="9" height="6.5" rx="1"/><path d="M5.5 7V5.5a2.5 2.5 0 014.6-1.4"/>'),           // 🔓
  '\u{1F4C1}': S('<path d="M2 5h4l1.5 2H14v6H2z"/><path d="M2 5V3.5h4l1.5 2"/>'),                                             // 📁
  '\u2328': S('<rect x="2" y="5" width="12" height="7" rx="1"/><path d="M4 7h.01M6 7h.01M8 7h.01M10 7h.01M5 9.5h6"/>'),        // ⌨
  '\u{1F6E1}': S('<path d="M8 2.5l5 2v4c0 3-2.4 4.6-5 5.5-2.6-.9-5-2.5-5-5.5v-4z"/>'),                                      // 🛡
  '\u{1F517}': S('<path d="M6.5 9.5l3-3"/><path d="M6 11l-1 1a2.5 2.5 0 01-3.5-3.5l2-2a2.5 2.5 0 013.5 0"/><path d="M10 5l1-1a2.5 2.5 0 013.5 3.5l-2 2a2.5 2.5 0 01-3.5 0"/>'), // 🔗
  '\u{1F5C2}': S('<path d="M2 4h5l1 1.5h6V12H2z"/><path d="M2 6.5h12"/>'),                                                   // 🗂
  '\u{1F501}': S('<path d="M3 8a5 5 0 018.5-3.5"/><path d="M13 8a5 5 0 01-8.5 3.5"/><path d="M11.5 2v2.5H9M4.5 14v-2.5H7"/>'), // 🔁
  '\u{1F6A6}': S('<circle cx="8" cy="8" r="5.5"/><circle cx="8" cy="5.5" r="1"/><circle cx="8" cy="8" r="1"/><circle cx="8" cy="10.5" r="1"/>'), // 🚦
  '\u{1F4E1}': S('<path d="M8 8l3-3"/><circle cx="8" cy="8" r="1.4"/><path d="M3.5 12.5a6 6 0 010-9M12.5 3.5a6 6 0 010 9"/>'), // 📡
  '\u{1F9EA}': S('<path d="M6 2h4M7 2v5l-3 5a1.5 1.5 0 001.3 2.2h5.4A1.5 1.5 0 0012 12L9 7V2"/>'),                            // 🧪
  '\u{1F503}': S('<path d="M12.5 8a4.5 4.5 0 11-1.3-3.2"/><path d="M12.5 3v3h-3"/>'),                                        // 🔃
  '\u{1F4E6}': S('<path d="M8 2l4 1.5v5L8 14l-4-5.5v-5z"/><path d="M4 3.5L8 5l4-1.5M8 5v9"/>'),                              // 📦
  '\u{1F3B2}': S('<rect x="3" y="3" width="10" height="10" rx="2"/><circle cx="6" cy="6" r=".9"/><circle cx="10" cy="10" r=".9"/><circle cx="8" cy="8" r=".9"/>'), // 🎲
  '\u{1F6A8}': S('<path d="M5 9.5V5a3 3 0 016 0v4.5L13 12H3z"/><path d="M6.5 12a1.5 1.5 0 003 0"/>'),                        // 🚨
  '\u{1F4A1}': S('<path d="M6 11a3.5 3.5 0 112 0v1.5H6z"/><path d="M6.5 14h3"/>'),                                           // 💡
  '\u{1F3F7}': S('<path d="M8 2.5l5 5-5.5 5.5H3v-4z"/><circle cx="6" cy="10" r=".9"/>'),                                     // 🏷
  '\u{1F4C4}': S('<path d="M4 2.5h5l3 3v8H4z"/><path d="M9 2.5v3h3"/>'),                                                      // 📄
  '\u{1F504}': S('<path d="M3.5 8a4.5 4.5 0 017.5-3.2"/><path d="M12.5 8a4.5 4.5 0 01-7.5 3.2"/>'),                          // 🔄
  '\u{1F9EE}': S('<rect x="3" y="2.5" width="10" height="11" rx="1"/><path d="M3 6h10M6 6v7.5M10 6v7.5M3 10h10"/>'),          // 🧮
  '\u{1F9F9}': S('<path d="M6 12l-2.5-2.5L9 4l4 4-4.5 4.5H6z"/><path d="M3 13.5h10"/>'),                                    // 🧹
  '\u{1F50D}': S('<circle cx="7" cy="7" r="4"/><path d="M10 10l3.5 3.5"/>'),                                                 // 🔍
  '\u{1F3A8}': S('<path d="M8 2.5a5.5 5.5 0 100 11c1 0 1.5-.7 1.5-1.5 0-.6-.4-1-.9-1.2-.3-.1-.6-.4-.6-.8 0-.6.5-.9 1-.9h1A2.5 2.5 0 0013.5 7C13.5 4.4 11 2.5 8 2.5z"/><circle cx="6" cy="6" r=".8"/><circle cx="9.5" cy="5.6" r=".8"/>'), // 🎨
  '\u2702': S('<circle cx="4.5" cy="12" r="1.9"/><circle cx="11.5" cy="12" r="1.9"/><path d="M6 10.5L12.5 4M10 10.5L3.5 4"/>'), // ✂
  '\u{1F532}': S('<rect x="3" y="3" width="10" height="10" rx="1"/>'),                                                       // 🔲
  '\u{1F500}': S('<path d="M3 5h3l4 6h3M3 11h3l1.5-2.2"/><path d="M11.5 3.5L13 5l-1.5 1.5M11.5 9.5L13 11l-1.5 1.5"/>'),       // 🔀
  '\u{1F4C8}': S('<path d="M3 12l4-4 2.5 2.5L14 6"/><path d="M14 6h-3M14 6v3"/>'),                                           // 📈
  '\u{1F4F8}': S('<rect x="2" y="4" width="12" height="8" rx="1"/><circle cx="8" cy="8" r="2.2"/>'),                         // 📸
  '\u{1F4D0}': S('<path d="M3 13L13 3M3 13h10V3"/>'),                                                                        // 📐
  '\u{1F4D6}': S('<path d="M2.5 3.5c2-1 4-1 5.5 0 1.5-1 3.5-1 5.5 0v9c-2-1-4-1-5.5 0-1.5-1-3.5-1-5.5 0z"/><path d="M8 3.5v9"/>'), // 📖
  '\u{1F4CE}': S('<path d="M11 6l-4.5 4.5a2 2 0 01-3-3L8 3a3 3 0 014 4L7.5 11"/>'),                                          // 📎
  '\u{1F4DA}': S('<rect x="2.5" y="3" width="3" height="10"/><rect x="6.5" y="3" width="3" height="10"/><path d="M11 3l2 10"/>'), // 📚
  '\u{1F514}': S('<path d="M4 11V7a4 4 0 018 0v4l1.5 1.5H2.5z"/><path d="M6.5 13a1.5 1.5 0 003 0"/>'),                       // 🔔
  '\u2705': S('<circle cx="8" cy="8" r="5.5"/><path d="M5.5 8l1.8 1.8L10.5 6.5"/>'),                                         // ✅
  '\u2611': S('<rect x="3" y="3" width="10" height="10" rx="1"/><path d="M5.5 8l1.6 1.6L10.5 6"/>'),                          // ☑
  '\u2753': S('<circle cx="8" cy="8" r="5.5"/><path d="M6.2 6.2a1.8 1.8 0 013.3 1c0 1-1.5 1.2-1.5 2.3M8 11.4v.1"/>'),        // ❓
  '\u26D4': S('<circle cx="8" cy="8" r="5.5"/><path d="M4.5 4.5l7 7"/>'),                                                    // ⛔
  '\u{1F39B}': S('<rect x="2" y="3" width="12" height="10" rx="1"/><path d="M6 3v4M10 9v4"/>'),                              // 🎛
  '\u{1F39A}': S('<path d="M3 4v8M8 2v12M13 4v8"/>'),                                                                        // 🎚
  '\u{1F522}': S('<text x="1" y="12" font-size="10" font-weight="bold" fill="currentColor" stroke="none">123</text>'),       // 🔢
  '\u{1F3AC}': S('<path d="M2 4l10-1.5V6M2 4v8h10V6M2 4l10 2"/><path d="M4.5 3.6L6 6M7 3.3L8.5 5.7"/>'),                      // 🎬
  '\u26A0': S('<path d="M8 2.5L14 13H2z"/><path d="M8 6.5v3M8 11.2v.1"/>'),                                                  // ⚠
  '\u24D8': S('<circle cx="8" cy="8" r="5.5"/><path d="M8 7v4M8 5.2v.1"/>'),                                                 // ⓘ
  '\u2699': S('<circle cx="8" cy="8" r="2.2"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M12.6 3.4l-1.4 1.4M4.8 11.2l-1.4 1.4"/>'), // ⚙
  '\u2713': S('<path d="M3 8.5l3 3L13 4.5"/>'),                                                                              // ✓
  '\u2717': S('<path d="M4 4l8 8M12 4l-8 8"/>'),                                                                             // ✗
  '\u2715': S('<path d="M4 4l8 8M12 4l-8 8"/>'),                                                                             // ✕
  '\u{1F9F1}': S('<rect x="3" y="6" width="10" height="6" rx="1"/>'),                                                        // 🧱 (fallback)
  '\u267E': S('<path d="M8 8a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zm5 0a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z"/>'),                    // ♾
  '\u25B6': S('<path d="M5 3l8 5-8 5z" fill="currentColor" stroke="none"/>'),                     // ▶
  '\u25C0': S('<path d="M11 3L3 8l8 5z" fill="currentColor" stroke="none"/>'),                     // ◀
  '\u25B2': S('<path d="M8 3l5 8H3z" fill="currentColor" stroke="none"/>'),                        // ▲
  '\u25BC': S('<path d="M8 13L3 5h10z" fill="currentColor" stroke="none"/>'),                      // ▼
  '\u25CB': S('<circle cx="8" cy="8" r="5.5"/>'),                                                  // ○
  '\u23E9': S('<path d="M2 4l4 4-4 4z"/><path d="M8 4l4 4-4 4z"/>'),                                // ⏩
  '\u23ED': S('<path d="M4 4l5 4-5 4z"/><path d="M10 4v8"/>'),                                      // ⏭
  '\u23F9': S('<rect x="4.5" y="4.5" width="7" height="7" rx="1" fill="currentColor" stroke="none"/>'), // ⏹
  '\u23CE': S('<path d="M12 3v5a3 3 0 01-3 3H5"/><path d="M7 8.5L4 11l3 2.5"/>'),                    // ⏎
  '\u2139': S('<circle cx="8" cy="8" r="5.5"/><path d="M8 7v4M8 5.2v.1"/>'),                       // ℹ
  '\u2B06': S('<path d="M8 13V3M4 7l4-4 4 4"/>'),                                                  // ⬆
  '\u2B07': S('<path d="M8 3v10M4 9l4 4 4-4"/>'),                                                  // ⬇
  '\u2B05': S('<path d="M13 8H3M7 4L3 8l4 4"/>'),                                                  // ⬅
  '\u27A1': S('<path d="M3 8h10M9 4l4 4-4 4"/>'),                                                  // ➡
  '\u270E': S('<path d="M10.5 2.5l3 3L6 13H3v-3z"/>'),                                             // ✎
  '\u21BA': S('<path d="M6.5 4.5L3.5 7.5l3 3"/><path d="M3.5 7.5H9a3.5 3.5 0 010 7H7"/>'),         // ↺
  '\u21BB': S('<path d="M9.5 4.5l3 3-3 3"/><path d="M12.5 7.5H7a3.5 3.5 0 000 7h2"/>'),            // ↻
  '\u{1F510}': S('<rect x="3.5" y="7" width="9" height="6.5" rx="1"/><path d="M5.5 7V5.5a2.5 2.5 0 015 0V7M8 10v1.5"/>'), // 🔐
  '\u{1F511}': S('<circle cx="5.5" cy="10.5" r="2.5"/><path d="M7.5 8.5L13 3M11 5l1.5 1.5M9.5 6.5L11 8"/>'),             // 🔑
  '\u{1F464}': S('<circle cx="8" cy="5.5" r="2.5"/><path d="M3 13a5 5 0 0110 0"/>'),               // 👤
  '\u{1F4C2}': S('<path d="M2 5h4l1.5 2H14v6H2z"/><path d="M2 5V3.5h4l1.5 2"/>'),                   // 📂
  '\u{1F5CB}': S('<path d="M4 1.5h5l3 3v10H4z"/><path d="M9 1.5v3h3"/>'),                           // 🗋
  '\u{1F4ED}': S('<path d="M2 4h12v8H2z"/><path d="M2 8h4l1 1.5h2L10 8h4"/>'),                      // 📭
  '\u{1F310}': S('<circle cx="8" cy="8" r="5.5"/><path d="M2.5 8h11M8 2.5c2 2 2 9 0 11M8 2.5c-2 2-2 9 0 11"/>'), // 🌐
  // ── bổ sung v3.58.0 — icon mode/palette từng thiếu map (đồng bộ SVG) ──
  '\u{1F446}': S('<path d="M8 13V7.5a1.1 1.1 0 012.2 0V9"/><path d="M10.2 9V6.8a1.1 1.1 0 012.2 0v2.8"/><path d="M5.6 9.6V8a1.1 1.1 0 012.2 0"/><path d="M12.4 9.6v1.2a3.4 3.4 0 01-3.4 3.2H8.4a3.5 3.5 0 01-3.5-3.5V8.4"/>'), // 👆
  '\u2696': S('<path d="M8 2v11M4.5 13h7"/><path d="M3 6h10"/><path d="M3 6l-1.5 3.5h3z"/><path d="M13 6l-1.5 3.5h3z"/>'), // ⚖
  '\u26D3': S('<circle cx="5.6" cy="10.4" r="2.3"/><circle cx="10.4" cy="5.6" r="2.3"/>'), // ⛓
  '\u26F6': S('<path d="M2 6V2h4M14 6V2h-4M2 10v4h4M14 10v4h-4"/>'), // ⛶
  '\u{1F4A5}': S('<path d="M8 2l1.3 3.2L12.5 4l-1.8 2.7L14 8l-3.3 1.3L12.5 12 9.3 10.8 8 14l-1.3-3.2L3.5 12l1.8-2.7L2 8l3.3-1.3L3.5 4l3.2 1.2z"/>'), // 💥
  '\u{1F4DC}': S('<path d="M4 3.5h8v9H5.5A1.5 1.5 0 014 11z"/><path d="M6 6h4M6 8.5h4"/>'), // 📜
  '\u{1F4DE}': S('<path d="M4 3.5c-.6 0-1 .4-1 1 0 4.5 3.5 8 8 8 .6 0 1-.4 1-1v-2l-3-1-1.5 1.5a7 7 0 01-2.5-2.5L6.5 6z"/>'), // 📞
  '\u{1F502}': S('<path d="M3 8a5 5 0 018.5-3.5"/><path d="M13 8a5 5 0 01-8.5 3.5"/><path d="M11.5 2v2.5H9M4.5 14v-2.5H7"/><text x="6.5" y="10.5" font-size="6" font-weight="bold" fill="currentColor" stroke="none">1</text>'), // 🔂
  '\u{1F524}': S('<text x="1" y="11.5" font-size="7" font-weight="bold" fill="currentColor" stroke="none">abc</text>'), // 🔤
  '\u{1F535}': F('<circle cx="8" cy="8" r="5.5"/>'), // 🔵
  '\u{1F552}': S('<circle cx="8" cy="8" r="5.5"/><path d="M8 5v3l2.5 1.5"/>'), // 🕒
  '\u{1F5B1}': S('<rect x="5.5" y="2.5" width="5" height="11" rx="2.5"/><path d="M8 2.5v4"/>'), // 🖱
  '\u{1F5BC}': S('<rect x="2.5" y="3" width="11" height="10" rx="1"/><circle cx="6" cy="6.5" r="1"/><path d="M3 12l3-3 2 2 2.5-2.5L13 11"/>'), // 🖼
  '\u{1F634}': S('<path d="M9.5 2.5h4l-4 4h4"/><path d="M3 8h3l-3 3h3"/><path d="M6 12h2.5l-2.5 2.5h2.5"/>'), // 😴
  '\u{1F7E3}': F('<circle cx="8" cy="8" r="5.5"/>'), // 🟣
  '\u2744': S('<path d="M8 2v12M3 5l10 6M13 5L3 11"/><path d="M8 4l1.4-1.4M8 4L6.6 2.6M8 12l1.4 1.4M8 12l-1.4 1.4"/>'), // ❄
  '\u{1F4D1}': S('<path d="M4 2.5h8v11H4z"/><path d="M7 13.5v-4l1.5 1 1.5-1v4"/>'), // 📑
  '\u{1F520}': S('<text x="0.5" y="11.5" font-size="7" font-weight="bold" fill="currentColor" stroke="none">ABC</text>'), // 🔠
  '\u{1F53D}': F('<path d="M8 13L3 5h10z"/>'), // 🔽
  '\u{1F5A8}': S('<path d="M5 6V3h6v3"/><rect x="3" y="6" width="10" height="5" rx="1"/><path d="M5 11v2.5h6V11"/>') // 🖨
};

const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{2300}-\u{23FF}\u{25A0}-\u{25FF}\u{24D8}\u{2139}\u{21BA}\u{21BB}]/gu;

const toSvg = (text) => text.replace(EMOJI_RE, (ch) => EMOJI_SVG[ch] || ch);

// Thay emoji → SVG CHỈ trong text node. Trong tag (kể cả attribute value như
// title=/data-tip=) phải giữ nguyên emoji: SVG chứa dấu nháy kép sẽ cắt cụt
// attribute và làm vỡ HTML (panel "Chụp ảnh" hiển thị text tooltip chồng lấn).
function replaceInTextNodes(s) {
  let out = "";
  let i = 0;
  while (i < s.length) {
    const lt = s.indexOf("<", i);
    if (lt < 0) { out += toSvg(s.slice(i)); break; }
    out += toSvg(s.slice(i, lt));
    // Quét hết tag, tôn trọng nháy đơn/kép bao attribute value (value có thể chứa '>')
    let j = lt + 1;
    let quote = null;
    for (; j < s.length; j++) {
      const c = s[j];
      if (quote) { if (c === quote) quote = null; }
      else if (c === '"' || c === "'") quote = c;
      else if (c === ">") break;
    }
    out += s.slice(lt, j < s.length ? j + 1 : s.length);
    i = j + 1;
  }
  return out;
}

export function emojisToSvg(html) {
  if (html == null) return html;
  let s = String(html).replace(/\uFE0F/g, "");
  // Bảo vệ nội dung <option>…</option> (SVG không render trong <option>)
  // và <textarea>/<style> (chứa text thô, không phải markup).
  const kept = [];
  const hide = (re) => {
    s = s.replace(re, (m) => { kept.push(m); return `\u0000${kept.length - 1}\u0000`; });
  };
  hide(/<option\b[^>]*>[\s\S]*?<\/option>/gi);
  hide(/<textarea\b[^>]*>[\s\S]*?<\/textarea>/gi);
  hide(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi);
  s = replaceInTextNodes(s);
  // eslint-disable-next-line no-control-regex -- NUL placeholder (\u0000) là chủ ý, khôi phục phần đã che
  s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => kept[+i]);
  return s;
}
