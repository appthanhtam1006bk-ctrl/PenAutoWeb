================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.98.2) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.102.0] — Excel 2021: chỉnh biểu đồ/ảnh, tab ngữ cảnh, split view, gallery
================================================================================

FEATURE · Đối tượng nổi (chart/picture) — kéo thả + resize
  · `ui/sheet.floating.js` (mới, pure — test trong Node):
    **applyDragDelta/applyResizeDelta** chuẩn hóa zoom (dx/dy lưu px tại
    zoom 1); 8 tay cầm nw/n/ne/e/se/s/sw/w — mép tây/bắc dịch dx/dy để mép
    đối diện đứng yên, min-clamp giữ mép khớp chuột; **wireFloating**:
    ngưỡng 3px trước khi pushHistory (snapshot TRƯỚC đột biến),
    blockIfProtected guard, rerender mỗi mousemove.
  · insertChart/addPicture khởi tạo `dx: 0, dy: 0` (+ naturalW/H cho ảnh);
    chọn đối tượng → hiện 8 handle + tab ngữ cảnh tương ứng.

FEATURE · Contextual tabs (Chart Tools / Picture Tools)
  · `ui/sheet.contextual.js` (mới): 2 tab ẩn mặc định (`ribbon-tab-ctx` —
    không phá đếm 8 tab thường), hiện theo đối tượng chọn, loại trừ cặp
    (charttools ↔ picturetools), quay về Home khi ẩn tab đang active;
    **activateRibbonTab** chặn tab ẩn (return false).
  · Chart Tools: đổi loại biểu đồ (4 loại, buildChartModel validate),
    dialog đổi vùng dữ liệu (parseRange + bounds check), xóa.
  · Picture Tools: đổi ảnh (file mới → naturalW/H), khôi phục kích thước
    gốc, xóa.

FEATURE · Split view 4 pane
  · `ui/sheet.split.js` (mới): **computeSplit** thuần (snap biên ô, clamp
    MIN_SPLIT 40px, chuẩn hóa zoom, splitCol/splitRow trong [1, n-1]);
    BR pane = #gridScroll margin-left/top (math tương tác cũ giữ nguyên vì
    offsetX tính từ mép padding); TL/TR/BL = 3 pane hiển thị + click chọn
    ô/đối tượng; header dùng freeze ảo; thanh chia kéo được, dblclick bỏ;
    **split ↔ freeze loại trừ nhau** (setFreeze xóa split, setSplit xóa
    freeze).
  · Bản sao chart/picture không tương tác trong các pane
    (renderPaneCharts/renderPanePictures); vẽ lại qua H.renderAll —
    split.js KHÔNG import render.js (không circular).
  · Model: `sheet.split = {x, y}` (px tại zoom 1) — normalizeWorkbook +
    createSheet khởi tạo, ưu tiên freeze khi cả hai cùng có.

FEATURE · Galleries Review/View
  · Review ▸ Trước/Sau: điều hướng chú thích — **nextCommentIndex** thuần
    (r-major, quay vòng), nhảy tới ô + toast khi sheet không có chú thích.
  · View ▸ Views: gallery chế độ xem (Normal / Page Break Preview /
    Page Layout) — mở/đóng toggle, click ngoài đóng, đánh dấu chế độ
    active, keytips mới (Views V · Trước P · Sau N).

TEST
  · `tests/sheet.floating.test.mjs` (13), `tests/sheet.contextual.test.mjs`
    (13), `tests/sheet.split.test.mjs` (19), `tests/sheet.galleries.test.mjs`
    (10) — pure helpers + UI wiring regex; normalize split/dx/dy/naturalW/H.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 · check-types OK (0) ·
coverage OK · test PASS · smoke-chrome PASS (core).

================================================================================
[3.101.0] — Recorder: ghi thao tác người dùng thành kịch bản
================================================================================

FEATURE · Recorder
  · `core/recorder/convert.js` (mới, pure — test trong Node):
    **fingerprintToSelector** (id → aria= → text= → cssPath nth-of-type) +
    **eventsToSteps** — sự kiện ghi được → steps nested schema-valid
    (click/input/select/check/navigate); gộp input liên tiếp cùng selector,
    dedup navigate trùng, cap 500 sự kiện (LIMITS.REC_MAX_EVENTS).
  · `content/recorder.js` (mới): bắt click/dblclick/contextmenu/input
    (debounce 200ms)/change/keydown Enter bằng capture listener; element →
    fingerprint thô (KHÔNG build selector — conversion tập trung 1 nơi);
    **input type=password ghi "***" + extra.sensitive** — không ghi plaintext.
  · SW: phiên ghi `{tabId, events}` lưu **storage.session** (sống sót SW
    restart, debounce 400ms); REC_EVENT nối sự kiện; navigation bắt qua
    CS_READY (page mới load → navigate event + tự re-arm); tab đóng →
    endedAt (designer tự kết thúc + chèn); REC_START tự inject content files
    nếu tab chưa có (scripting.executeScript fallback).
  · MSG mới (đã ghi API_CONTRACTS): REC_START/STOP/STATE/CLEAR/EVENT +
    CS_ACTION cmd `rec.start`/`rec.stop`/`rec.state`.
  · Designer: nhóm ribbon **Ghi thao tác** (Ghi/Dừng có đếm sự kiện + nút
    Hủy); poll REC_STATE 1s; Dừng → eventsToSteps → decompileList → chèn
    blocks vào vị trí chọn (undo được); khôi phục phiên ghi dang dở khi mở
    lại Designer.
TEST
  · `tests/recorder.convert.test.mjs` (24) — cssEscape, fingerprintToSelector,
    eventsToSteps (mọi kind, dedup, cap, schema-valid đầu ra).
  · `tools/smoke-chrome.mjs`: check content recorder + **REC round-trip thật**
    (start → click+input trên page → state → stop → verify events) vào core
    gate; executeScript files thêm recorder.js.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 · check-types OK (0) ·
coverage OK · **1236/1236 test** · smoke-chrome PASS (core).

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
END OF CHANGELOG
================================================================================
