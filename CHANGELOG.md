================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.78.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.79.0] — Excel 2021 P8: Icon SVG dùng chung — hết emoji trong Sheet IDE
================================================================================

FEATURE · `src/ui/sheet.icons.js`
  · Bộ icon SVG đơn sắc `currentColor` (16×16): palette · pencil · grid ·
    eraser · gear · search · bookmark · clock · broom · scissors · refresh ·
    eye · bolt · hash · close · paintbrush; `sIcon(name)`.
  · Thay toàn bộ emoji còn lại:
    - Border palette: 🎨/✏️/▦/🧽/⚙️ → SVG.
    - Dialog titles: 🔍 (Validation) · 🎨 (CF) · 🔖 (Named range) ·
      🧹 (Remove dupes) · ✂ (Text to Columns) → SVG.
    - Filters: 🔢 → hash SVG; nút xóa cấp → close SVG.
    - Fill menu: 🎨/🔢/⚡ → SVG.
    - Format Painter button: 🖌 → paintbrush SVG.
    - Unhide marker menus: 👁 → eye SVG.
    - Runtime actions: “🔄 Reload/Thử lại” → text.
    - Undo panel: 🕘/✕ → clock/close SVG.
    - Bỏ emoji trong comment (✏️/⚠️/✕/✓).
  · Kiểm tra tự động: **0 emoji** trong mọi `src/ui/sheet*.{js,html,css}`.
OTHER
  · `tests/sheet.icons.test.mjs` (4 test: icon set, quét emoji, dialog SVG,
    modules dùng SICON).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1072 → 1076 test**. Đã kiểm tra trực quan dialog có icon SVG.

================================================================================
[3.78.0] — Excel 2021 P2b: Group launcher + ARIA ribbon
================================================================================

FEATURE · Group launcher (mũi tên góc nhóm kiểu Excel)
  · Home: Clipboard → Dán đặc biệt; Font/Alignment/Number/Cells → Format Cells;
    Styles → Conditional Formatting; Editing → Find & Replace.
  · Formulas · Function Library → Insert Function.
  · Launcher SVG `currentColor`, đặt góc dưới-phải (`.rg-launcher`), có
    `aria-label`, focus-visible outline.
FEATURE · Accessibility
  · Ribbon: `role=tablist`, mỗi tab `role=tab`, panel `role=tabpanel`,
    `aria-selected`, `tabindex` (roving tabindex).
  · Điều hướng tab bằng **ArrowLeft/Right/Home/End** (focus + click).
  · Status bar `role=status` + `aria-live=polite`; `aria-selected` đồng bộ
    trong `sheet.ribbon.js` khi đổi tab.
OTHER
  · `tests/sheet.launchers.test.mjs` (7 test).
  · Ghi chú: Split pane cần refactor render 2 vùng cuộn → chưa làm trong bước này.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1065 → 1072 test**. Đã kiểm tra trực quan 7 launcher trên tab Home.

================================================================================
[3.77.0] — Excel 2021 P5c: Nhóm sheet + Select All Sheets
================================================================================

FEATURE · Nhóm sheet
  · `state.sheetGroup` + module `src/ui/sheet.groups.js`: `toggleGroup` (Ctrl+click),
    `extendGroupTo` (Shift+click), `selectAllSheets`, `clearGroup`, `getGroupSheets`.
  · Tab thuộc nhóm có class `grouped` (nền xám + gạch chân xanh); status bar hiện
    **“[Nhóm n]”**.
  · Click thường: chuyển sheet + bỏ nhóm; nhóm luôn chứa sheet đang mở; sheet ẩn
    hoặc đã xoá tự bị loại khỏi nhóm.
FEATURE · Thao tác theo nhóm
  · **Định dạng** (font/màu/căn/number/border qua `applyFormat`) áp dụng cho mọi
    sheet trong nhóm tại cùng vùng chọn; 1 entry undo.
  · **Format Cells** (Ctrl+1) cũng áp dụng cho cả nhóm.
  · Context menu tab: **Chọn tất cả sheet** · **Bỏ nhóm sheet** (disable khi
    nhóm ≤ 1).
OTHER
  · `tests/sheet.groups.test.mjs` (9 test: cấu trúc + runtime toggle/extend/all).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1056 → 1065 test**. Đã kiểm tra trực quan 3 tab nhóm + status.

================================================================================
END OF CHANGELOG
================================================================================
