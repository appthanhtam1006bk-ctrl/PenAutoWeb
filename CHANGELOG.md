================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.31.3) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.32.0] — Nối dây bindSettingsSync (Designer đồng bộ settings real-time)
================================================================================

FEATURE · Designer nhận thay đổi settings ngay khi đang mở
  · `bindSettingsSync()` đã có sẵn nhưng KHÔNG được gọi trong `init()` →
    Designer chỉ đọc settings lúc mở, không cập nhật khi settings đổi ở tab
    khác (IDE/options).
  · Đã gọi `bindSettingsSync()` trong `init()` (cạnh `bindStorageSync`):
    lắng nghe `chrome.storage.onChanged` cho `paw:settings` → áp ngay
    `logCap` (setMaxLogLines) + `autoScroll` (toggle nút) + `renderLog()`.
  · BACKWARD-COMPAT: không đổi API/id; chỉ thêm listener (idempotent 1 lần).

TEST · tests/designer.settings.test.mjs (+5)
  · Guard wiring: init gọi bindSettingsSync · handler đăng ký
    chrome.storage.onChanged + lọc area/SETTINGS_KEY · áp logCap/autoScroll/
    renderLog · loadAndApplySettings vẫn được gọi · SETTINGS_KEY khớp
    designer.core ↔ options.

XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 error · 782/782 test.

================================================================================
[3.31.5] — Test nốt CDPWeb/ChromeWeb/schema + TƯƠNG TÁC panels
================================================================================

TEST +27: CDPWeb (+9) · ChromeWeb (+8) · schema (+7) · panels.interaction
  (MỚI, +3: DOM harness mô phỏng click/blur).
COVERAGE: CDPWeb 60→80.6 · ChromeWeb 54→84 · schema 54→58.8. Toàn cục:
  lines 65→66.8 · functions 55→56.9.
XÁC MINH: check-all PASS · eslint 0 error · 777/777 test.

================================================================================
[3.31.4] — Test CDPWeb + CDP (stub chrome.debugger) & sửa bug waitAfter
================================================================================

FIX · CDPWeb._runWaitAfterClick crash khi navigate không cấu hình waitAfter
  (đọc `wait.kind` trên undefined) → thêm guard.
TEST · adapters.cdpweb (31) + cdp (6).
COVERAGE: CDPWeb 16 → 60 · CDP.js → 97. Toàn cục: lines 64 → 65 · fn 53 → 55.
XÁC MINH: check-all PASS · eslint 0 error · 750/750 test.

================================================================================
END OF CHANGELOG
================================================================================
