// ============================================================
// PenAutoWeb — Block Definitions cho Designer
// ⭐ v3.14.1: FIX BUG — click + input share selector giữa các mode
// ⭐ v3.15.0: Nâng cấp 9 action Control + Exception lên master
// ⭐ v3.15.0-fix1: FIX BUG — thiếu entry `if` trong BLOCK_DEFS
// ⭐ v3.16.0: Nâng cấp 9 action cuối cùng lên master:
//             navigate (3 mode) · select (4 mode) · check (2 mode)
//             hover (3 mode) · scroll (3 mode) · upload (3 mode)
//             screenshot (5 mode) · sleep (3 mode) · log (3 mode)
//             → SIMPLE_ACTIONS: 9 → 0
//             → MASTER_TYPES: 17 → 26
// ⭐ v3.17.0: MASTER dialog (5 mode) — Tương tác người dùng
//             → MASTER_TYPES: 26 → 27
//             + BLOCK_GROUPS.Interaction (nhóm mới)
// ⭐ v3.18.0 — MASTER UPGRADE (VERSION STAMP ONLY)
//   · Đồng bộ header version với shared/constants.js v3.18.0
//   · KHÔNG thay đổi logic/API — file là "nguồn sự thật" cho
//     toàn bộ constants + defaults + migration helpers; giữ
//     nguyên 100% để tương thích scenario cũ.
//   · Toàn bộ master panel/VM/schema v3.18.0 phụ thuộc vào các
//     export của file này → KHÔNG được phá vỡ contract.
// ============================================================

// ⭐ v3.20.1 (P5 refactor master): bodies tách sang blockDefs.{helpers,
//   defaults,migrate,compile}.js — file này chỉ re-export (importer không đổi).
export * from "./blockDefs.helpers.js";
export * from "./blockDefs.defaults.js";
export * from "./blockDefs.migrate.js";
export * from "./blockDefs.compile.js";
