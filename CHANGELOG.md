================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.31.1) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.31.4] — Test CDPWeb + CDP (stub chrome.debugger) & sửa bug waitAfter
================================================================================

FIX · CDPWeb._runWaitAfterClick crash khi không có waitAfter (bug thật)
  · `navigate` (simple/relative/history) gọi `_runWaitAfterClick(opt.waitAfter)`
    KHÔNG guard → khi step không cấu hình waitAfter thì `wait.kind` ném
    TypeError. Đã thêm guard `if (!wait || typeof wait !== "object") return;`.
    (ChromeWeb không dính vì caller đã guard.)

TEST · tests/adapters.cdpweb.test.mjs (+31) + tests/cdp.test.mjs (+6)
  · CDPWeb với fake `cdp.send` (không cần chrome.debugger thật):
    _elBox/_elBoxWithFallback/_focus/_evaluate (exception → INTERNAL) ·
    navigate simple/relative/history (Page.navigate/reload, resolve base) ·
    click (chuỗi mouse events, clickCount, button) · input (clear ctrl+a/
    Delete + insertText, sequence, pressEnter) · screenshot (viewport/jpeg+
    quality/element/region/fullpage/sequence) · extract (text/meta/table/form/
    list) · waitFor/wait/WaitAny/waitNav/waitNet · upload (chưa hỗ trợ) ·
    dispose.
  · CDP wrapper (platform/cdp/CDP.js) với chrome.debugger stub: attach tự động
    + idempotent · sendCommand · detach · attach retry (fail lần đầu rồi OK) ·
    attach fail hết lượt → ném.

COVERAGE (line): CDPWeb 16 → 60 (functions 60) · CDP.js → 97. Toàn cục:
  lines 64 → 65 · functions 53 → 55.

XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 error · 750/750 test.

================================================================================
[3.31.3] — Test schema/bridge/scheduler/adapters — độ phủ hạ tầng tăng mạnh
================================================================================

TEST +142: schema.validate (75) · scheduler (19) · bridge (17) ·
  adapters.storage (8) · adapters.chrome (23).
COVERAGE: scheduler 22→91 · bridge 49→93 · ChromeStorage→98 · WebRouter→79 ·
  ChromeNet→70 · ChromeWeb→54 · schema 30→54.
XÁC MINH: check-all PASS · eslint 0 error · 713/713 test.

================================================================================
[3.31.2] — Test transforms/depgraph/notify/panels — độ phủ toàn cục tăng mạnh
================================================================================

TEST +89: transforms (22) · depgraph (18) · notify (15) · panels.render (34).
COVERAGE: transforms 35 → 97 · depgraph 25 → 92 · notify 20 → 71. Toàn cục:
  lines 50 → 63 · functions 29 → 51.
XÁC MINH: check-all PASS · eslint 0 error · 571/571 test.

================================================================================
END OF CHANGELOG
================================================================================
