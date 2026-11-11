================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.109.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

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

================================================================================
[3.110.0] — FIX Enter ở thanh công thức nhập lặp công thức xuống ô dưới
================================================================================

FIX · Enter không kết thúc công thức ở B1 mà copy công thức xuống B2
  · Nguyên nhân: `commitFormulaBar()` ghi giá trị vào ô đang chọn, gọi
    `setSelection(r+1, c)` rồi `render()`. Thanh công thức khi đó vẫn giữ text
    cũ (render bỏ qua vì `activeElement === fbValue`). Khi blur xảy ra ngay
    sau đó (render/dời ô hoặc người dùng bấm chuột), handler `blur` đọc
    `state.selection.focus` — nay đã là ô DƯỚI — thấy khác nội dung thanh
    công thức nên ghi tiếp công thức vào ô mới → công thức xuất hiện ở cả B1
    và B2, con trỏ như vẫn đang sửa.
  · Sửa trong `ui/sheet.edit.js`:
    – Chốt `_fbCell` (ô đích) ngay khi thanh công thức nhận focus / nhận
      input; Enter, Esc và blur đều dùng ô này, không dùng ô đang chọn.
    – `commitFormulaBar()` xoá `_fbCell` sau khi ghi, dời con trỏ xuống đúng
      một hàng và **làm mới thanh công thức** (`renderFormulaBar(true)`) theo
      ô mới → không còn text cũ treo lại.
    – Blur sau Enter/Esc thấy `_fbCell = null` nên không ghi gì; blur khi
      người dùng bấm sang ô khác vẫn ghi về ô GỐC (đúng Excel).
    – Tách handler thành `onFbFocus` / `onFbInput` / `onFbBlur` (export để
      test runtime).
  · `renderFormulaBar(force)` — cho phép buộc làm mới nội dung dù thanh công
    thức đang giữ focus.

TEST · `tests/sheet.formulabar.commit.test.mjs` (mới, 6) — Enter ghi đúng B1
  rồi dời xuống B2 + thanh công thức làm mới; blur sau Enter KHÔNG ghi B2
  (hồi quy lỗi gốc); blur khi bấm sang ô khác ghi về ô gốc; blur không phiên
  sửa không ghi; Esc hủy sạch; Enter khi sửa trong ô cũng chỉ ghi 1 ô.

DOCS · README v3.110.0 · CHANGELOG giữ 3 bản gần nhất.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 · check-types OK (0) ·
coverage OK (76.21/65.66/63.93) · **1654/1654 test** · smoke-chrome PASS (core).
