================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.32.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.33.0] — Trim web_accessible_resources + smoke trên Chrome THẬT
================================================================================

FEATURE · web_accessible_resources: 83 → 1 (xác nhận bằng Chromium thật)
  · Dựng harness CDP (`tools/smoke-chrome.mjs`) nạp extension trên Chromium và
    kiểm chứng: content script inject · trang Designer nạp module graph ·
    `chrome.scripting.executeScript(files)` chạy được — **tất cả KHÔNG cần WAR**
    (kể cả khi WAR chỉ còn 1 mục).
  · WAR rút gọn về **1 mục**: `src/platform/chrome/offscreen.html` (giữ thận
    trọng cho API offscreen).
  · `tools/check-war.mjs` đổi chính sách: ràng buộc danh sách **TỐI THIỂU**
    (không còn superset); báo dư/thiếu/không tồn tại.

TOOL · tools/smoke-chrome.mjs — smoke Chrome/Chromium thật (CDP, zero-dep)
  · Nạp unpacked extension, dùng `/json` + WebSocket (Node built-in) để:
    kiểm tra service worker (extension load) · đọc `window.__PenAutoWeb` ở
    isolated world (content script) · mở trang Designer (extension page) ·
    gọi `executeScript` (và thử offscreen — headless có thể không hỗ trợ).
  · Script `npm run smoke:chrome`. KHÔNG nằm trong verify/CI (cần trình duyệt
    cục bộ cho phép `--load-extension`). Tự dò Chrome/Playwright Chromium;
    override bằng `$CHROME_PATH`.

DOCS · STRUCTURE · STANDARDS · RELEASE_CADENCE · TECH_DEBT · README cập nhật
  (WAR tối thiểu; smoke Chrome thật; phần còn lại vẫn thủ công).

XÁC MINH: check-all PASS (check-war OK 1 mục) · smoke-ui PASS ·
check-types OK · eslint 0 error · 786/786 test ·
`npm run smoke:chrome` PASS (extension = content v3.33.0 = Designer ribbon OK =
executeScript OK; offscreen FAIL do headless).

================================================================================
[3.32.2] — Ratchet typecheck (gate) + mở rộng quét "NaN"
================================================================================

TOOL · `tools/check-types.mjs` (ratchet): chặn nếu số lỗi type TĂNG quá baseline
  (800). Nối vào typecheck/verify/CI. TEST: quét tab Biến+Thông tin không "NaN".
XÁC MINH: check-all PASS · eslint 0 error · 786/786 test.

================================================================================
[3.32.1] — Sửa template literal vỡ (panel Multi-Catch) + nối dây validators
================================================================================

FIX · try.js `renderMultiCatchMode` vỡ template (backtick chưa escape) → panel
  hiển thị "NaN". WIRE `KNOWN_CODES`/`DIALOG_BUTTON_KINDS_VALID`; XOÁ `hasValidAs`.
XÁC MINH: check-all PASS · eslint 0 error · 785/785 test.

================================================================================
END OF CHANGELOG
================================================================================
