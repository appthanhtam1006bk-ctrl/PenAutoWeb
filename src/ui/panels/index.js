// ============================================================
// PenAutoWeb — Panels Registry Entry
// ⭐ v3.13: wait master + xóa switch khỏi palette
// ⭐ v3.14: click + set + math master (3 mode + 4 mode + 4 mode)
// ⭐ v3.15.0: Nâng cấp 9 action Control + Exception lên master:
//             forEach · while · break · continue · call
//             return · throw · try · retry
//             → SIMPLE_ACTIONS: 18 → 9
//             → MASTER_TYPES: 8 → 17
// ⭐ v3.16.0: Nâng cấp 9 action cuối cùng lên master:
//             navigate (3 mode) · select (4 mode) · check (2 mode)
//             hover (3 mode) · scroll (3 mode) · upload (3 mode)
//             screenshot (5 mode) · sleep (3 mode) · log (3 mode)
//             → SIMPLE_ACTIONS: 9 → 0
//             → MASTER_TYPES: 17 → 26
//             Toàn bộ palette giờ 100% master panel.
// ⭐ v3.17.0: Thêm dialog master (5 mode):
//             notify (non-blocking) · alert · confirm
//             prompt · custom (blocking)
//             → MASTER_TYPES: 26 → 27
//             Nhóm mới: Interaction (Tương tác)
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { makeFormPanel } from "./_formPanel.js";
import { BLOCK_DEFS } from "../blockDefs.js";

// ============================================================
// MASTER PANELS — v3.14 (8 cũ)
// ============================================================
import "./table.js";
import "./input.js";
import "./extract.js";
import "./if.js";
import "./wait.js";
import "./click.js";
import "./set.js";
import "./math.js";

// ============================================================
// MASTER PANELS — v3.15.0 (9 mới)
// ============================================================
import "./forEach.js";
import "./while.js";
import "./break.js";
import "./continue.js";
import "./call.js";
import "./return.js";
import "./throw.js";
import "./try.js";
import "./retry.js";

// ============================================================
// MASTER PANELS — v3.16.0 (9 cuối cùng)
// ============================================================
import "./navigate.js";
import "./select.js";
import "./check.js";
import "./hover.js";
import "./scroll.js";
import "./upload.js";
import "./screenshot.js";
import "./sleep.js";
import "./log.js";

// ============================================================
// MASTER PANELS — ⭐ v3.17.0 (1 mới)
// ============================================================
import "./dialog.js";

// ============================================================
// MASTER PANELS — ⭐ v3.112.0 (1 mới)
// ============================================================
import "./script.js";

// ─── Master panels tương lai (uncomment khi triển khai) ────
// import "./clipboard.js";
// import "./hotkey.js";
// import "./http.js";
// import "./file.js";
// import "./window.js";
// import "./notify.js";
// import "./transform.js";
// import "./capture.js";
// import "./datetime.js";

// ============================================================
// MASTER TYPES REGISTRY (28 masters)
// ============================================================
const MASTER_TYPES = [
  // ─── v3.14 (8) ────────────────────────────────────────────
  "table",
  "input",
  "extract",
  "if",
  "wait",
  "click",
  "set",
  "math",

  // ─── v3.15.0 (9) — Control + Exception ────────────────────
  "forEach",
  "while",
  "break",
  "continue",
  "call",
  "return",
  "throw",
  "try",
  "retry",

  // ─── ⭐ v3.16.0 (9) — batch cuối ──────────────────────────
  "navigate",
  "select",
  "check",
  "hover",
  "scroll",
  "upload",
  "screenshot",
  "sleep",
  "log",

  // ─── ⭐ v3.17.0 (1) — Interaction ─────────────────────────
  "dialog",

  // ─── ⭐ v3.112.0 (1) — Script (JS/TS/App) ─────────────────
  "script"
];

// ============================================================
// SIMPLE ACTIONS (0 — toàn bộ đã lên master)
// ⚠️ Giữ mảng rỗng để forward-compat nếu tương lai có action
//     mới muốn dùng makeFormPanel trước khi lên master.
// ⚠️ KHÔNG chứa type đã có trong MASTER_TYPES.
// ⚠️ KHÔNG chứa legacy types (switch, waitFor, waitNav, waitNet, waitAny).
// ============================================================
const SIMPLE_ACTIONS = [];

// ============================================================
// LEGACY TYPES (không register panel — VM vẫn chạy qua alias)
// ============================================================
const LEGACY_TYPES = ["switch", "waitFor", "waitNav", "waitNet", "waitAny"];

// ============================================================
// VERIFY — 1. Type trong SIMPLE_ACTIONS phải tồn tại trong BLOCK_DEFS
// ============================================================
const missingSimple = [];
for (const type of SIMPLE_ACTIONS) {
  if (!BLOCK_DEFS[type]) missingSimple.push(type);
}
if (missingSimple.length > 0) {
  console.error(
    `[PAW][panels/index] ${missingSimple.length} SIMPLE_ACTIONS không có trong BLOCK_DEFS:\n` +
    `  → ${missingSimple.join(", ")}`
  );
}

// ============================================================
// VERIFY — 2. Type trong MASTER_TYPES phải tồn tại trong BLOCK_DEFS
// ============================================================
const missingMaster = [];
for (const type of MASTER_TYPES) {
  if (!BLOCK_DEFS[type]) missingMaster.push(type);
}
if (missingMaster.length > 0) {
  console.error(
    `[PAW][panels/index] ${missingMaster.length} MASTER_TYPES không có trong BLOCK_DEFS:\n` +
    `  → ${missingMaster.join(", ")}`
  );
}

// ============================================================
// VERIFY — 3. Không duplicate giữa simple và master
// ============================================================
const duplicates = SIMPLE_ACTIONS.filter(t => MASTER_TYPES.includes(t));
if (duplicates.length > 0) {
  console.error(
    `[PAW][panels/index] Action vừa là simple vừa là master:\n` +
    `  → ${duplicates.join(", ")}`
  );
}

// ============================================================
// VERIFY — 4. Không có legacy type lọt vào SIMPLE_ACTIONS
// ============================================================
const leakedLegacy = SIMPLE_ACTIONS.filter(t => LEGACY_TYPES.includes(t));
if (leakedLegacy.length > 0) {
  console.error(
    `[PAW][panels/index] Phát hiện legacy type trong SIMPLE_ACTIONS:\n` +
    `  → ${leakedLegacy.join(", ")}`
  );
}

// ============================================================
// VERIFY — 5. Không có legacy type lọt vào MASTER_TYPES
// ============================================================
const leakedMasterLegacy = MASTER_TYPES.filter(t => LEGACY_TYPES.includes(t));
if (leakedMasterLegacy.length > 0) {
  console.error(
    `[PAW][panels/index] Phát hiện legacy type trong MASTER_TYPES:\n` +
    `  → ${leakedMasterLegacy.join(", ")}`
  );
}

// ============================================================
// VERIFY — 6. Mọi master type phải có panel đã register
// (kiểm tra sau khi import các panel file ở trên chạy side-effect)
// ============================================================
import { hasPanel } from "../panelRegistry.js";

const mastersWithoutPanel = MASTER_TYPES.filter(t => !hasPanel(t));
if (mastersWithoutPanel.length > 0) {
  console.error(
    `[PAW][panels/index] ${mastersWithoutPanel.length} MASTER_TYPES chưa có panel register:\n` +
    `  → ${mastersWithoutPanel.join(", ")}\n` +
    `  Kiểm tra các file import ở đầu index.js.`
  );
}

// ============================================================
// AUTO-REGISTER SIMPLE ACTIONS
// (v3.17.0: SIMPLE_ACTIONS rỗng → vòng lặp không chạy.
//  Giữ block này để forward-compat nếu tương lai thêm simple action mới.)
// ============================================================
for (const type of SIMPLE_ACTIONS) {
  if (!BLOCK_DEFS[type]) continue;
  if (MASTER_TYPES.includes(type)) continue;
  if (LEGACY_TYPES.includes(type)) continue;
  if (hasPanel(type)) continue; // Tránh ghi đè nếu panel đã register

  try {
    registerPanel(type, makeFormPanel(type));
  } catch (err) {
    console.error(`[PAW][panels/index] Không register được "${type}":`, err);
  }
}

// ============================================================
// EXPORTS
// ============================================================
export const PANEL_META = {
  master: [...MASTER_TYPES],
  simple: [...SIMPLE_ACTIONS],
  legacy: [...LEGACY_TYPES],
  total: MASTER_TYPES.length + SIMPLE_ACTIONS.length,
  counts: {
    master: MASTER_TYPES.length,
    simple: SIMPLE_ACTIONS.length,
    legacy: LEGACY_TYPES.length
  }
};