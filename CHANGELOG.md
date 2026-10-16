================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.31.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.31.3] — Test schema/bridge/scheduler/adapters — độ phủ hạ tầng tăng mạnh
================================================================================

TEST (thuần test, không đổi runtime)
  · tests/schema.validate.test.mjs (+75): validateScenario sâu — shape/require,
      makeScenario, listStepTypes; default hợp lệ cho 18 type; require-error
      cho 14 type; set (value/multi/from/expression/transforms); math; control
      (forEach/while/call/return/throw); exception (try multiCatch/retry
      custom/retryIf/onRetry); action cuối (navigate/click seq/wait any/select/
      sleep/dialog/screenshot lenient); đệ quy container (do/then/else/finally/
      catch.do/multiCatch.do/onRetry/cases.do/default/branches.do) + lồng sâu.
  · tests/scheduler.test.mjs (+19): registry/queue/enqueue(Scenario) ·
      tick chạy flow (flow.start/end, result) · lỗi → flow.error + globalHandler
      · nhiều flow tuần tự · checkpoint (giữ khi lỗi, clear khi success) +
      resume inline/từ storage + enqueueResume · persist workbook (ok/thiếu
      scenarioId/E_QUOTA → persist.error) · abort/dispose/getState.
  · tests/bridge.test.mjs (+17): bindUIHandlers qua chrome.runtime.onMessage
      stub — RUN_SCENARIO (tabId/refresh/keepAlive/resume opts) · RUN_INLINE ·
      ABORT/CLEAR_QUEUE · CRUD scenario · GET/CLEAR LOG/STATE · checkpoint
      (LIST/GET/CLEAR/FLUSH) · STORAGE_FLUSH · KEEP_ALIVE · message không CORE
      bị bỏ qua.
  · tests/adapters.storage.test.mjs (+8): ChromeStorage (get/getMany/list/
      listAll/set/setMany/remove/queueSet+flush/tx) + MemoryStorage.
  · tests/adapters.chrome.test.mjs (+23): ChromeWeb (_send/action, resp lỗi,
      lastError, timeout, abort, ensureLoaded inject) · ChromeNet (request
      ok/json/timeout/E_NET/E_USER, intercept) · WebRouter (routing DOM/CDP,
      fallback khi CDP disabled, auto-disable sau N fail, dispose).

COVERAGE (line): scheduler 22 → 91 · bridge 49 → 93 · ChromeStorage → 98 ·
  WebRouter → 79 · ChromeNet → 70 · ChromeWeb → 54 · schema 30 → 54.
  Toàn cục: functions 51 → 53.

XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 error · 713/713 test.

================================================================================
[3.31.2] — Test transforms/depgraph/notify/panels — độ phủ toàn cục tăng mạnh
================================================================================

TEST +89: transforms (22) · depgraph (18) · notify (15, DOM stub) ·
  panels.render (34, render+bind MỌI loại block → 32 panel).
COVERAGE: transforms 35 → 97 · depgraph 25 → 92 · notify 20 → 71. Toàn cục:
  lines 50 → 63 · functions 29 → 51.
XÁC MINH: check-all PASS · eslint 0 error · 571/571 test.

================================================================================
[3.31.1] — Test formula + xlsx (độ phủ cao) & sửa bug MEDIAN
================================================================================

FIX · formula — MEDIAN nhiễm dangling-else (bug thật): `MEDIAN(1,3,2)` → `#NUM!`
  do thiếu `{}` quanh `for`. Đã thêm `{}`.
TEST · formula (52) + xlsx (13, polyfill DOMParser, round-trip write→read).
COVERAGE: formula 24 → 94 · xlsx 10 → 78.
XÁC MINH: check-all PASS · eslint 0 error · 482/482 test.

================================================================================
END OF CHANGELOG
================================================================================
