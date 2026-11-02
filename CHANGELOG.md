================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.98.1) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.100.0] — Lập lịch chạy scenario (chrome.alarms) + tab Lịch trong IDE
================================================================================

FEATURE · Scenario scheduling
  · `runtime/schedule.js` (mới): ScheduleRegistry — lịch lưu storage
    (`paw:schedule:<id>` + index `paw:schedules`), 2 mode **once** (when, epoch
    ms) / **interval** (periodMinutes 1–43200), giới hạn 20 lịch. Module
    không đụng chrome API (hooks wire alarm) → test được trong Node.
  · Đồng bộ chrome.alarms (`paw.sched:<id>`): put/toggle tạo-hoặc-xoá alarm;
    **rebuild()** lúc SW khởi động tự hàn gắn alarm mất sau browser restart;
    once quá hạn được clamp now + 60s (chạy bù thay vì bỏ rơi).
  · Fire lịch: onAlarm → nạp scenario (self-healing nếu SW vừa dậy), refresh
    active tab, enqueue + keep-alive; **once tự disable sau khi chạy**
    (markFired), interval cập nhật lastRunAt/nextRunAt/runCount.
  · MSG mới (đã ghi API_CONTRACTS): SCHEDULE_LIST/PUT/REMOVE/RUN_NOW.
  · IDE: tab **Lịch** — danh sách (scenario, lịch, trạng thái, chạy lần cuối,
    số lần), Thêm/Sửa (once + datetime / interval + phút, inputs JSON tùy
    chọn), Chạy ngay, Bật/Tắt, Xóa.
TEST
  · `tests/schedule.test.mjs` (26) — normalize/put/list/remove/markFired/
    rebuild + alarm hooks; memStorage thêm remove/getMany.
  · `tools/smoke-chrome.mjs` thêm check trang IDE options (6 tab + panel
    Lịch) vào core gate.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 · check-types OK (0) ·
coverage OK · **1212/1212 test** · smoke-chrome PASS (core).

================================================================================
[3.99.0] — Vault ↔ runtime: scenario đọc credential qua {{ vault() }}
================================================================================

FEATURE · Vault runtime integration
  · Expression evaluator thêm whitelist fn **vault()**: `{{ vault("db").password }}`
    đọc credential trực tiếp trong flow. Provider chỉ gắn ở runtime service
    worker (background.js: setVaultProvider + rehydrate warm-up lúc SW khởi
    động → vault() dùng được ngay cả sau SW restart); ngoài runtime ném lỗi
    rõ ràng "chưa có provider".
  · `shared/sensitive.js` (mới): SensitiveValue + markSensitive/redact — giá
    trị vault được đánh dấu nhạy cảm. Flow vẫn dùng bình thường (String(),
    phép toán, truyền vào step) nhưng **mọi event step.end redact thành
    "***"** → Designer Live Mode / log / history không rò rỉ bí mật.
  · Checkpoint (scope snapshot partial) cũng redact; snapshot full giữ ref
    thô (không serialize, backward-compat).
  · `Vault.getSync()` — đọc cache đồng bộ cho evaluator (provider).
SECURITY
  · Bí mật không bao giờ xuất hiện trong: event step.end, checkpoint,
    JSON.stringify (SensitiveValue.toJSON → "***"), log.
TEST
  · `tests/sensitive.test.mjs` (mới) · `tests/vault.sync.test.mjs` (mới) ·
    vault() cases trong evaluator test · VM vault redaction trong
    vm.web.test.mjs.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 · check-types OK (0) ·
coverage OK (74.06/62.53/60.52) · **1186/1186 test**.

================================================================================
[3.98.2] — Tooling: coverage ratchet + smoke-chrome trong CI
================================================================================

TOOLING · CI / Quality gates
  · Thêm `tools/check-coverage.mjs` — **ratchet gate** độ phủ test: chạy
    toàn bộ test với `--experimental-test-coverage`, chặn nếu line/branch/
    funcs giảm quá baseline `tools/coverage-baseline.json` (khởi tạo
    73.98 / 62.30 / 60.48). `--update` để nâng baseline.
  · `npm run verify` giờ kết thúc bằng `coverage` (thay cho test trần — test
    vẫn chạy trong bước coverage, không tăng thời gian đáng kể). Thêm
    script `npm run coverage`.
  · CI (`.github/workflows/ci.yml`): thêm bước **smoke trên Chrome thật
    (headless)** `node tools/smoke-chrome.mjs --headless`; bước test thay
    bằng coverage ratchet. `smoke-chrome.mjs` thêm `--no-sandbox` +
    `--disable-dev-shm-usage` khi chạy trong CI (GitHub runner).
  · Docs: STANDARDS §9 · STRUCTURE (tools) · CONTRIBUTING §3 ·
    DEFINITION_OF_DONE · RELEASE_CADENCE §4.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 · check-types OK (0) ·
coverage OK · **1165/1165 test**.

================================================================================
END OF CHANGELOG
================================================================================
