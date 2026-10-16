# PenAutoWeb — Nợ kỹ thuật đã biết (TECH DEBT)

> Danh sách **có chủ đích** các mục chưa xử lý (không chặn phát hành). Cập nhật
> khi giải quyết/ thêm mới. Không phải checklist bắt buộc.

Cập nhật: v3.31.0.

## 1. File lớn (god-file) — ứng viên tách module
| File | Dòng | Ghi chú |
|---|---|---|
| `src/core/vm/vm.js` | ~3.600 | interpreter + dispatcher (nhiều nhánh mode) |
| `src/core/ir/schema.js` | ~3.400 | validation + STEP_TYPES |
| `src/ui/sheet.interaction.js` | ~2.200 | mouse/fill/context-menu |
| `src/content/actions.js` | ~1.990 | mode-aware DOM handlers |
| `src/adapters/chrome/CDPWeb.js` | ~1.600 | CDP adapter |
| `src/ui/designer.core.js` | ~1.690 | BlockTree + compile state |
> Trạng thái: **tách theo yêu cầu**, không refactor hàng loạt (tránh diff lớn).

## 2. Type-check (ratchet)
- `npm run typecheck` (`tools/check-types.mjs`) = **ratchet gate**: chạy
  `tsc --noEmit`, chặn nếu số lỗi type **tăng** quá baseline
  (`tools/typecheck-baseline.json`, hiện **624**). Không cần sửa hết JSDoc ngay.
- Cập nhật baseline khi có lý do: `node tools/check-types.mjs --update`.
- **Đã hạ 800 → 624 (v3.34.1)**: `{object}`→`Object<string, any>` cho opts/opt
  (38 token/16 file) · ambient `src/paw-globals.d.ts` (`window.__PenAutoWeb`,
  index string+symbol) · `@returns {Promise<any>}` cho method `throw` của
  `IWeb/INet/IStorage/IData` (hết TS2416) · sửa TS1127 (em dash `@param`) +
  JSDoc scheduler.
- Còn lại chủ yếu **TS2339** (~580): DOM element (`Element.focus`, expando
  `el._timer`), `msg: unknown` (background.js), object literal thiếu trường →
  cần cast/typing DOM chi tiết (backlog; chỉ hạ khi có thời gian).

## 3. Lint backlog (warning, KHÔNG chặn)
- Còn **~188 warning**; gate là **0 error**.
- Phần lớn: **~139 unused args** — chữ ký interface/hook cố ý (vd `navigate(url, opt)`).
- ~25 `no-useless-assignment` (gán trước rồi ghi đè) · vài `no-useless-escape` ·
  1 `no-fallthrough` · 1 `no-control-regex`.
> Import thừa đã bị chặn ở mức **error** (`unused-imports`) — dọn bằng `npm run lint -- --fix`.

## 4. "Chưa nối dây" (định nghĩa nhưng không dùng — cần quyết định SP)
Các hàm/validate được viết nhưng chưa được gọi; **giữ nguyên** (đổi = thay đổi
hành vi). Nếu muốn dùng → nối dây + test; nếu không → xoá:
- ~~`bindSettingsSync()` (designer.js)~~ ✅ **nối dây v3.32.0**.
- ~~`KNOWN_CODES` (try.js)~~ ✅ **nối dây v3.32.1** (render `<datalist>`).
- ~~`DIALOG_BUTTON_KINDS_VALID` (vm.js)~~ ✅ **nối dây v3.32.1** (chuẩn hoá kind).
- ~~`hasValidAs` (screenshot.js)~~ ✅ **đã xoá v3.32.1** (trùng `IDENTIFIER_RE`).
- ~~`isCE`/`dlgEsc` (actions.js)~~ ✅ đã xoá (v3.30.3).
→ Mục này hiện **trống**; không còn symbol "định nghĩa nhưng không dùng".

## 4b. Bug hành vi đã tìm & sửa nhờ test (hồi quy)
- `evaluator` thiếu postfix index `a[i]` (tính năng "Phần tử mảng [i]" hỏng) — v3.31.0.
- `formula.js` MEDIAN dangling-else → `#NUM!`; `c2` range rỗng = NaN — v3.30.1/3.31.1.
- Thiếu import khi tách sheet.js (`normRange`/`esc`/`FN_DESCRIPTIONS`/`ctx`) — v3.30.1.
- `CDPWeb._runWaitAfterClick` crash khi navigate không có `waitAfter` — v3.31.4.
- `try.js` `renderMultiCatchMode` template vỡ (backtick) → panel hiện "NaN" — v3.32.1.
- `LIMITS.STORAGE_BATCH_MS` **thiếu** trong constants → `ChromeStorage.batchMs`
  = `undefined` ⇒ `setTimeout(..., undefined)` = flush ngay, mất debounce 200ms
  — v3.34.1 (thêm hằng + test hồi quy). `sheet.io.js` `walk()` trả `void` nhưng
  dùng như boolean (TS1345) — nay trả `true/false` — v3.34.1.

## 5. Vùng chưa được test tự động (rủi ro cao nhất)
- Đã có **smoke trên Chrome thật** (`npm run smoke:chrome`, zero-dep qua CDP):
  extension load · content script inject · trang Designer nạp · executeScript ·
  **chrome.debugger attach/sendCommand (CDP)** · **offscreen** · **webRequest** ·
  **alarms/keep-alive** · **SW restart**.
- Còn **thủ công**: quota storage thật · Vault (passphrase) · vài flow E2E
  nhiều bước trên tab thật → xem `docs/RELEASE_CHECKLIST.md`.

## 6. `web_accessible_resources` — đã TRIM về 0 (rỗng)
- Xác nhận bằng Chromium thật (`smoke-chrome`): content script khai báo,
  extension page (Designer/Sheet), `executeScript`, `offscreen.createDocument`,
  `chrome.debugger`, `webRequest` đều **KHÔNG cần WAR**.
  → WAR = **[] (rỗng)**; `tools/check-war.mjs` ràng buộc danh sách tối thiểu.
- Nếu sau này thêm luồng thật cần WAR (vd iframe nhúng từ web page) → thêm vào
  `REQUIRED` trong `check-war.mjs` + `--write`.

## 7. CSS lớn, không scoped
- `src/ui/sheet.css` ~2.500 · `src/ui/designer.css` ~2.100 dòng, không CSS
  module → dễ trùng selector; theme Sáng/Tối dễ sót rule.

## 8. Chưa có VCS từ xa / CI thực thi
- Git đã khởi tạo + CI workflow (`ci.yml`) nhưng **chưa đẩy lên remote** →
  CI chưa chạy thật; tag phát hành ở local.

## 9. Độ phủ test (v3.34.1)
- Tổng: line ~67% · functions ~57%. Đã phủ tốt: control/exception/Sheet,
  formula, xlsx, transforms, depgraph, notify, render + **tương tác** panel,
  schema validation, scheduler, bridge, storage, WebRouter/ChromeNet/CDPWeb/CDP.
  Số liệu: CDPWeb 16→80.6 · ChromeWeb 54→84 · CDP.js →97 · scheduler 22→91 ·
  bridge 49→93 · ChromeStorage→98 · WebRouter→79 · ChromeNet→70 · schema
  30→58.8 · formula 24→94 · xlsx 10→78 · vm 18→52.
- Còn lại: các nhánh CDPWeb rất sâu (settle/inject, error path hiếm), phần
  `_waitForLoadTarget` timeout của ChromeWeb, vài sub-validator schema, và
  tương tác nhiều panel hơn (hiện đại diện forEach + quét bind toàn bộ).


