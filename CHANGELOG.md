================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.32.1) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.34.0] — Smoke Chrome thật mở rộng (debugger/offscreen/webRequest/SW) + WAR = 0
================================================================================

FEATURE · tools/smoke-chrome.mjs — phủ thêm các đường THẬT
  · Thêm kiểm tra qua CDP (Service Worker): **chrome.debugger** attach/sendCommand/
    detach (nền tảng CDP adapter) · **offscreen.createDocument** ·
    **chrome.webRequest** · **chrome.alarms / keep-alive** ·
    **service-worker restart** (đóng SW rồi xác nhận tự khởi động lại).
  · Mặc định chạy **headed** (đủ hơn); `--headless` để chạy nhanh.
  · CORE phải PASS: extension load · content script · Designer · executeScript ·
    debugger. offscreen/webRequest/alarms/swRestart là thông tin.

FEATURE · web_accessible_resources: 1 → **0 (rỗng)**
  · Xác nhận bằng Chromium thật: cả content script · extension page ·
    executeScript · **offscreen** · **debugger** · **webRequest** đều KHÔNG cần
    WAR (PASS với WAR = []).
  · `tools/check-war.mjs`: `REQUIRED = []` (ràng buộc rỗng); nếu sau này có
    luồng thật cần WAR → thêm vào REQUIRED rồi `--write`.

DOCS · STRUCTURE · STANDARDS · RELEASE_CADENCE · TECH_DEBT (§5/§6/§9) · README.

XÁC MINH: check-all PASS (check-war OK 0 mục) · smoke-ui PASS · check-types OK ·
eslint 0 error · 786/786 test · `npm run smoke:chrome` PASS (debugger ok: 2 ·
offscreen ok · webRequest ok · alarms ok: 1 · swRestart true).

================================================================================
[3.33.0] — Trim web_accessible_resources + smoke trên Chrome THẬT
================================================================================

FEATURE · WAR 83 → 1 (xác nhận bằng Chromium thật) + tool `smoke-chrome.mjs`
  (extension load · content script isolated world · Designer · executeScript).
  check-war đổi sang chính sách tối thiểu. DOCS cập nhật.
XÁC MINH: check-all PASS · eslint 0 error · 786/786 test · smoke:chrome PASS.

================================================================================
[3.32.2] — Ratchet typecheck (gate) + mở rộng quét "NaN"
================================================================================

TOOL · tools/check-types.mjs (ratchet, baseline 800) nối typecheck/verify/CI.
  TEST: quét tab Biến + Thông tin không "NaN".
XÁC MINH: check-all PASS · eslint 0 error · 786/786 test.

================================================================================
END OF CHANGELOG
================================================================================
