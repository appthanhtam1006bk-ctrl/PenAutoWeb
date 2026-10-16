================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.58.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.59.0] — Fix Bảng tính: icon "viền ô" + statusbar theo theme
================================================================================

FIX · Sheet IDE (theme Tối)
  · **Icon "viền ô"** (`#btnBorders`) bị ép `color: var(--accent-blue)` → ở dark
    theme = `#60a5fa` (xanh), lệch tông so với các icon SVG khác. Đã bỏ ép màu +
    hover riêng → icon dùng màu mặc định `.rg-btn` (`var(--text-2)`), đồng bộ SVG.
  · **Thanh status** (`.statusbar`) hardcode `background: linear-gradient(#f3f2f1…)`
    → dark theme vẫn **sáng/trắng**. Nay dùng `var(--bg-panel)` → theo theme.
  · +test `tests/sheet.theme.test.mjs` (2 test, hồi quy CSS).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **947 → 949 test**.

================================================================================
[3.58.0] — Đồng bộ icon SVG: bổ sung 20 emoji thiếu vào EMOJI_SVG
================================================================================

FIX · Icon "👆 Cơ bản" (Click) + 19 icon khác thiếu map `EMOJI_SVG` → emoji màu,
  lệch style. Bổ sung **20 mapping** (SVG đơn sắc): 👆 ⚖ ⛓ ⛶ 💥 📜 📞 🔂 🔤 🔵 🕒 🖱
  🖼 😴 🟣 ❄ 📑 🔠 🔽 🖨. `EMOJI_SVG` 89 → **109**; audit icon **0 thiếu**.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 947/947.

================================================================================
[3.57.0] — Dọn `compileScenario` trùng + rà trùng lặp toàn `src`
================================================================================

REFACTOR · xoá `blockDefs.compile.compileScenario` (pure, **prod-unused**); test
  deep-clone chuyển sang `designer.core`. REVIEW: rà trùng lặp toàn `src`.
XÁC MINH: check-all PASS · eslint 0 · check-types OK (0) · 942/942.

================================================================================
END OF CHANGELOG
================================================================================
