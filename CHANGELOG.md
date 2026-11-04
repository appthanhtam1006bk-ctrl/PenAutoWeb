================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.101.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.103.0] — REFACTOR: tách god-file `core/vm/vm.js` (2.238 → 649 dòng)
================================================================================

REFACTOR · `core/vm/` (TECH_DEBT §1 — hành vi KHÔNG đổi)
  · `vm.control.js` (mới, 1.075 dòng) — `export class VMControl extends VMWeb`:
    9 master Control + Exception (forEach · while · break · continue · call ·
    return · throw · try · retry · if), nguyên văn từ vm.js.
  · `vm.table.js` (mới, 361 dòng) — `export class VMTable extends VMControl`:
    `_runTableStep` + `_applyReadBinding`/`_applyWriteBinding`.
  · `vm.js` (649 dòng) — chỉ còn lớp lõi: constructor · `run` · `runSteps` ·
    `runStepWithAdvanced` · dispatch theo `step.type` · `ctx` · `snapshot`/
    checkpoint · `withRetry`/`applyTransforms`. `export class VM extends VMTable`.
  · `vm.helpers.js` (130 → 325 dòng) — nhận phần helper module-level của vm.js:
    WeakMap step-meta (`_setStepMeta`/`_getStepMeta`), `looksWrapped`,
    `THROW_PRESET_CODES`/`_MESSAGES`, `makeRowCtx`, `compareValues`, `getSortKey`,
    `splitAddrs`, `coerceForCell`, `normalizeWritePayload`, `makeEmptyWorkbook`,
    `findNextRow`. Đặt ở helpers (KHÔNG import vm.js/vm.web.js) → một bản thể
    WeakMap duy nhất cho cả 3 module, `check-cycles` vẫn 0 vòng.
  · Chuỗi kế thừa `VMWeb ← VMControl ← VMTable ← VM` nối tiếp tiền lệ
    `VM extends VMWeb` (v3.40.0) → mọi `this.*` dispatch y như cũ; không đổi
    MSG/schema/storage format, không đổi public API (`new VM(...)`, `vm.run()`).
  -  JSDoc `@this {any}` trên 26 method tham chiếu `ctx/runSteps/run/scenarios/
    onEvent/_resolveSetValue` của lớp dưới → `check-types` giữ baseline 0.

TEST · `tests/vm.split.test.mjs` (mới, 18 test)
  · Cấu trúc: chuỗi prototype đúng; method nằm ĐÚNG lớp và KHÔNG bị sao chép
    (duyệt own-property 4 prototype, trùng tên → fail); vm.js < 700 dòng và
    không còn định nghĩa `_runForEachStep`/`_runTableStep`; `vm.helpers.js`
    không import module VM (chống vòng import).
  · Helper thuần vừa tách nên được test trực tiếp: `normalizeWritePayload`
    (scalar/cell=/range=/JSON), `coerceForCell` (số/bool/const/chuỗi >500),
    `compareValues` (rỗng xuống cuối, so số), `getSortKey` (object + mảng),
    `splitAddrs`, `makeEmptyWorkbook`/`findNextRow`, `makeRowCtx` (row + `nr`
    + biến scope), step-meta WeakMap.
  · Dispatch xuyên module bằng scenario thật (adapters rỗng): forEach ghi bảng
    tính · try/catch bắt RpaError strictWrite của table · retry chạy lại table
    · call scenario con có table · step.end vẫn sinh key `s:<flowId>:<seq>`
    unique (WeakMap dùng chung qua 2 module).
  · Xác minh cơ khí trước khi commit: 1.717/1.717 dòng thân method và
    149/149 dòng helper của vm.js cũ xuất hiện nguyên văn trong module mới
    (so multiset dòng với `git show HEAD:src/core/vm/vm.js`).
DOCS · TECH_DEBT §1 (vm.js còn 650 dòng; ứng viên kế: vm.control.js theo master,
  designer.core decompile*, sheet.interaction/actions/CDPWeb) · STRUCTURE §vm/.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 · check-types OK (0) ·
coverage OK (74.15/63.69/60.72, baseline 73.98/62.30/60.48) · **1321/1321 test** ·
smoke-chrome PASS (core).

================================================================================
[3.102.1] — FIX: panel Designer vỡ HTML vì emoji→SVG lọt vào attribute
================================================================================

FIX · `ui/designer.icons.js` — `emojisToSvg()`
  · Nguyên nhân: hàm thay emoji bằng chuỗi `<svg viewBox="0 0 16 16" …>` ở MỌI
    vị trí, kể cả trong attribute value. Panel "Chụp ảnh" có
    `title="⚠ Mode này cần CDP (chrome.debugger)…"` → dấu `"` đầu tiên của
    `viewBox="0 0 16 16"` CẮT CỤT attribute, parser coi phần còn lại của SVG +
    text tooltip là text node → 4–5 bản tooltip chồng lấn khắp panel, layout
    mode-grid bị phá (không phải lỗi thiếu viewBox — mọi SVG trong map đều có
    viewBox/width/height/currentColor).
  · Sửa: chỉ thay emoji trong TEXT NODE. Thêm `replaceInTextNodes()` quét tag
    theo dấu nháy (nên attribute value chứa `>` vẫn an toàn); tag/attribute giữ
    nguyên emoji → tooltip native (`title`) và tooltip CSS (`content:
    attr(data-tip)`) hiển thị đúng.
  · Mở rộng vùng bảo vệ: ngoài `<option>` (đã có) nay thêm `<textarea>`,
    `<style>`, `<script>` — nội dung text thô không bị SVG hóa.
  · Ảnh hưởng toàn bộ 27 panel + palette/step/log (mọi nơi dùng emojisToSvg).

TEST · `tests/designer.icons.attrs.test.mjs` (mới, 12 test)
  · Tokenizer đối chiếu: không tag nào chứa `<svg` sau ký tự đầu, không
    attribute cắt tại SVG, mọi `<svg>` sinh ra có viewBox + 16×16.
  · `title=`/`data-tip=` giữ emoji; attribute chứa `>`; textarea/style/option
    nguyên vẹn; emoji chưa map không crash.
  · Panel "Chụp ảnh" qua đúng pipeline `getPanel().render()` + `emojisToSvg()`:
    cả 5 mode (viewport/fullpage/element/region/sequence) markup lành, text
    node không còn residue `viewBox=` / `0 0 16 16`.
  · Đã xác nhận bằng Chrome thật (harness tạm): panel hiển thị đúng, 20 icon
    SVG đơn sắc, 0 node rò rỉ markup.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 · check-types OK (0) ·
coverage OK · **1303/1303 test**.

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
END OF CHANGELOG
================================================================================
