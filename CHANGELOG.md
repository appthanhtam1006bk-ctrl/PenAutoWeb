================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.57.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.58.0] — Đồng bộ icon SVG: bổ sung 20 emoji còn thiếu vào EMOJI_SVG
================================================================================

FIX · Icon mode/palette hiển thị lệch style (emoji màu) do thiếu trong map
  · `emojisToSvg(panel.render(...))` chỉ đổi emoji → SVG nếu có trong `EMOJI_SVG`.
    **Icon "👆 Cơ bản" (Click thông thường)** cùng 19 icon khác **thiếu map** →
    vẫn là emoji màu, lệch tông so với 🎯/🎬 (đã có SVG).
  · Bổ sung **20 mapping** (SVG đơn sắc, `currentColor`): 👆 ⚖ ⛓ ⛶ 💥 📜 📞 🔂 🔤
    🔵 🕒 🖱 🖼 😴 🟣 ❄ 📑 🔠 🔽 🖨. `EMOJI_SVG`: 89 → **109**; audit icon: **0 thiếu**.
  · +test `tests/designer.icons.test.mjs` (5 test).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **942 → 947 test**.

================================================================================
[3.57.0] — Dọn `compileScenario` trùng + rà trùng lặp toàn `src`
================================================================================

REFACTOR · xoá `blockDefs.compile.compileScenario` (pure, **prod-unused**); test
  deep-clone chuyển sang `designer.core`. REVIEW: rà trùng lặp toàn `src`.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 942/942.

================================================================================
[3.56.0] — Sửa §4d: analyzeVariables.shadowed phát hiện thật
================================================================================

FIX · Tab Biến: `shadowed` luôn rỗng (declared Map last-wins). Nay `scopeSeen` +
  `declare()` → phát hiện `global`+`local` cùng tên; giữ shape `declared`.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 943/943.

================================================================================
END OF CHANGELOG
================================================================================
