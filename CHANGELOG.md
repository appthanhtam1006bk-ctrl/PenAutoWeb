================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.31.2) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.31.5] — Test nốt CDPWeb/ChromeWeb/schema + TƯƠNG TÁC panels
================================================================================

TEST (thuần test, không đổi runtime)
  · CDPWeb (+9): select (value/label/optionIndex/multi + lỗi), check (simple/
      toggle/group), hover (simple/sequence), scroll (element/page/infinite),
      click preCondition (enabled/disabled/textMatch).
  · ChromeWeb (+8): navigate simple/relative/history (chrome.tabs stub có
      status/url), waitAfter kind=time, wait/waitFor/waitNav/waitNet/waitAny,
      extract/screenshot viewport (+ mode khác → lỗi).
  · schema (+7): sub-validator từng action (input/click/extract/wait/select/
      check/hover/scroll/upload/dialog/navigate) — shape sai → đúng lỗi.
  · panels.interaction (MỚI, +3): DOM harness nhỏ parse innerHTML của #pdFields
      theo attribute selector + cache để giữ listener → mô phỏng sự kiện thật:
      click nút mode forEach đổi `b.params.mode`, blur field "list" cập nhật
      `b.params.array.list`; quét render+bind MỌI loại block với DOM thật.

COVERAGE (line): CDPWeb 60 → 80.6 · ChromeWeb 54 → 84 · schema 54 → 58.8.
  Toàn cục: lines 65 → 66.8 · functions 55 → 56.9.

XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 error · 777/777 test.

================================================================================
[3.31.4] — Test CDPWeb + CDP (stub chrome.debugger) & sửa bug waitAfter
================================================================================

FIX · CDPWeb._runWaitAfterClick crash khi navigate không cấu hình waitAfter
  (đọc `wait.kind` trên undefined) → thêm guard.
TEST · adapters.cdpweb (31) + cdp (6).
COVERAGE: CDPWeb 16 → 60 · CDP.js → 97. Toàn cục: lines 64 → 65 · fn 53 → 55.
XÁC MINH: check-all PASS · eslint 0 error · 750/750 test.

================================================================================
[3.31.3] — Test schema/bridge/scheduler/adapters — độ phủ hạ tầng tăng mạnh
================================================================================

TEST +142: schema.validate (75) · scheduler (19) · bridge (17) ·
  adapters.storage (8) · adapters.chrome (23).
COVERAGE: scheduler 22→91 · bridge 49→93 · ChromeStorage→98 · WebRouter→79 ·
  ChromeNet→70 · ChromeWeb→54 · schema 30→54.
XÁC MINH: check-all PASS · eslint 0 error · 713/713 test.

================================================================================
END OF CHANGELOG
================================================================================
