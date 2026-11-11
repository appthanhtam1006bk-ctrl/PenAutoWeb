================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.110.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.112.0] — Master action "Chạy Script (JS/TS)" + chế độ app (HTML/CSS/JS)
================================================================================

FEATURE · Master action thứ 28: `script`
  · 3 mode: `js` (JavaScript), `ts` (TypeScript, tự strip type trước khi chạy),
    `app` (dựng HTML+CSS+JS thành ứng dụng/game trong tab: overlay mặc định,
    mount vào element có sẵn, hoặc thay thế body).
  · IR nested `{type:"script", mode, js:{…}, ts:{…}, app:{…}}`; step phẳng cũ
    `{type:"script", code, args, as, await, world, timeout}` được migrate
    idempotent sang mode `js` → scenario lưu trước v3.112.0 vẫn chạy.
  · Field dùng chung: `args` (object hoặc biểu thức `{{…}}` → JSON),
    `as` (gán kết quả vào biến), `await`, `world`
    (`auto` · `page` · `isolated`), `timeout` (mặc định 30s).
  · App mode: `html`/`css`/`code`, `mount` (`overlay` · `element` · `body`),
    `selector`, `keepAlive` (giữ app chạy nền, dọn bằng `ctx.cleanup()`).
    Code app nhận `ctx.{root,host,id,args,onCleanup,cleanup,query,queryAll,
    sleep,log}`; overlay nằm trong Shadow DOM, đăng ký ở `window.__pawApps`.

RUNTIME · Chạy được cả trang CSP nghiêm ngặt
  · Code người dùng được NHÚNG TRỰC TIẾP vào thân async function của biểu
    thức gửi qua CDP `Runtime.evaluate` (không `new Function` trong page) —
    CDP miễn CSP nên chỉ cần `world=page|auto` là chạy.
  · `world=auto`: ưu tiên CDP, fallback content script (isolated) khi tab
    không attach được debugger; `world=page` bắt buộc CDP; `isolated` chạy
    thẳng content script.
  · TypeScript strip thuần tokenizer (không thêm dependency): interface/type
    alias/enum (`Object.freeze`)/annotation/generic/`implements`/`private`/
    `readonly`/`abstract`/`as`/`satisfies`/non-null/`import type`.
  · Kết quả trả về page được tuần tự hoá an toàn (`__pawToJSON`): Map/Set/
    Date/Error/Node, cắt vòng lặp, giới hạn độ sâu/độ dài.
  · Giới hạn mới: `SCRIPT_MAX_CODE_BYTES` 512KB · `SCRIPT_MAX_APPS` 8 ·
    `SCRIPT_DEFAULT_TIMEOUT_MS` 30000.

UI · Panel Designer `scr-`
  · Chọn mode bằng lưới nút; mỗi mode có field riêng + ghi chú "config riêng
    cho mode"; snippet chèn nhanh (DOM query, fetch, game loop, overlay…);
    preview JSON payload; cảnh báo trước khi mount `body` (xoá nội dung tab);
    section nâng cao dùng chung (`_condition`/`_retry`/`_timeout`/…).

Contract
  · `IWeb.runScript(opt)` mới (+ JSDoc) — triển khai ở `CDPWeb`,
    `ChromeWeb`, `WebRouter`; content action `runScript` (bump
    `__actionsVersion` 3.112.0); VM dispatch `case "script"`.
  · Schema `validateScriptStep` (mode/sub/byte-cap) + registry migrate 22 type.

  · +39 test `script` (tsStrip · code builder · schema · compile/migrate/
    decompile · VM payload · panel) — check-all PASS · smoke-ui PASS ·
    eslint 0 · check-types OK (0) · 1712/1712 test.

================================================================================
[3.111.0] — Đồng bộ thông báo "Config riêng cho mode" ở mọi master panel
================================================================================

UI · Thông báo per-mode trước đây mỗi panel tự chép một bản
  · 20 panel (break · call · check · click · continue · forEach · hover ·
    input · log · navigate · retry · return · screenshot · scroll · select ·
    sleep · throw · try · upload · while) mỗi file có markup `ⓘ Config riêng
    cho mode <b>X</b> — không ảnh hưởng mode khác.` + CSS `.xx-hint-box`
    riêng: font 11 vs 11.5px, padding 6/10 vs 8/12, nền `#172554` hardcode
    chỉ hợp theme tối, vài chỗ thừa `<br>` ở cuối. Dialog (5 mode, config
    tách theo `params.<mode>` và ghi rõ "đổi mode không ghi đè") lại KHÔNG
    có thông báo → không đồng bộ.
  · Nay một component dùng chung: `ui/panels/_modeNote.js` → `modeNote(label)`
    trả markup cố định `.pf-mode-note` (icon SVG currentColor thay ký tự ⓘ,
    nhãn `esc()` chống chèn HTML). CSS `.pf-mode-note` chuyển vào
    `ui/panels/_baseCss.js` (inject 1 lần) kèm override `body.theme-light`
    (nền `#eff6fc`, viền `#c7e0f4`, chữ `#1e40af`) nên hiển thị đúng ở cả
    hai theme.
  · Thay toàn bộ 65 chỗ ở 20 panel; tách thông báo ra khỏi các hint-box
    mô tả (log/navigate/screenshot/scroll/sleep/upload/check/hover/while)
    để không còn hộp lồng hộp.
  · Bổ sung nơi thiếu: dialog 5 mode (Thông báo · Cảnh báo · Xác nhận ·
    Nhập liệu · Tùy chỉnh) và wait 4 mode (Phần tử · Tải trang · API ·
    Nhiều selector — field tách riêng theo mode).
  · KHÔNG thêm cho math/set: các mode dùng chung `var`/`output`/
    transforms ở top-level, câu "config riêng" sẽ sai.

TEST · `tests/panels.modenote.test.mjs` (mới, 12): markup + escape nhãn ·
  CSS dùng chung + theme sáng · source không còn literal thủ công và mọi
  panel có `getSub` đều import helper · không lồng trong hint-box ·
  render runtime forEach/dialog/wait có `.pf-mode-note`.

DOCS · docs/CONVENTIONS.md §8 (quy ước dùng chung) · CHANGELOG giữ 3 bản.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 · check-types OK (0) ·
  **1670/1670 test**.
================================================================================
[3.110.1] — FIX NotFoundError khi render gỡ ô đang sửa (blur handler)
================================================================================

FIX · `Uncaught NotFoundError: Failed to execute 'remove' on 'Element'`
  · Nguyên nhân: `renderCells()` gỡ các `.cell` cũ từng node một. Nếu ô đầu
    tiên bị gỡ đang chứa input editor đang focus, trình duyệt bắn `blur`
    NGAY GIỮA `removeChild`; handler blur gọi `H.commitEdit()` → `render()`
    lồng nhau dời/gỡ tiếp các node còn lại → `removeChild` của vòng ngoài
    không còn thấy node là con → ném NotFoundError kèm gợi ý
    "Perhaps it was moved in a 'blur' event handler?".
  · Sửa `ui/sheet.render.js`:
    – Thêm cờ `replacingCells` bật/tắt trong `try/finally` quanh lúc thay
      cụm ô; blur của editor bỏ qua khi cờ bật → không commit/render lồng
      nhau giữa chừng (phiên sửa vẫn nguyên, input được dựng lại sau render).
    – Gỡ node kiểm tra `parentNode` trước `removeChild` (không gọi `remove()`
      trần), an toàn cả khi node đã bị gỡ bởi thao tác khác.
  · Không đổi hành vi người dùng: blur thật (click ra ngoài) vẫn commit như cũ.

TOOLING · smoke-chrome: probe Sheet IDE mở editor tại A1 rồi gọi `render()`
  — phải trả `editorBlurRender: ok`, `editorKept: true` (đã xác nhận FAIL đúng
  lỗi gốc khi tạm gỡ cờ).

TEST · `tests/sheet.render.blurguard.test.mjs` (mới, 4): cờ tồn tại, bật/tắt
  trong try/finally, gỡ node kiểm tra `parentNode`, blur có guard.

DOCS · README v3.110.1 · CHANGELOG giữ 3 bản gần nhất.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 · check-types OK (0) ·
coverage OK · **1658/1658 test** · smoke-chrome PASS (core, gồm repro editor).
