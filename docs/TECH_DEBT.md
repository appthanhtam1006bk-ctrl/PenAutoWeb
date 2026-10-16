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

## 2. Type-check (informational)
- `npm run typecheck` báo **~800 lỗi JSDoc/interface** (vd `IWeb.navigate` khai
  `Promise<void>` nhưng impl trả `Promise<boolean>`). Chưa đủ sạch để làm gate.
- Mục tiêu ratchet: chọn 1 vùng nhỏ (vd `src/core/table`) → chỉnh JSDoc → gate
  dần. Hiện **không vùng nào sạch** để gate.

## 3. Lint backlog (warning, KHÔNG chặn)
- Còn **~188 warning**; gate là **0 error**.
- Phần lớn: **~139 unused args** — chữ ký interface/hook cố ý (vd `navigate(url, opt)`).
- ~25 `no-useless-assignment` (gán trước rồi ghi đè) · vài `no-useless-escape` ·
  1 `no-fallthrough` · 1 `no-control-regex`.
> Import thừa đã bị chặn ở mức **error** (`unused-imports`) — dọn bằng `npm run lint -- --fix`.

## 4. "Chưa nối dây" (định nghĩa nhưng không dùng — cần quyết định SP)
Các hàm/validate được viết nhưng chưa được gọi; **giữ nguyên** (đổi = thay đổi
hành vi). Nếu muốn dùng → nối dây + test; nếu không → xoá:
- `src/ui/designer.js` — `bindSettingsSync()`: đăng ký `storage.onChanged` để
  Designer cập nhật settings (logCap/autoScroll) theo thời gian thực khi đổi ở
  IDE/options. Hiện chỉ đọc lúc mở.
- `src/core/vm/vm.js` — `DIALOG_BUTTON_KINDS_VALID` (Set kinds nút dialog):
  chưa validate `kind` của nút.
- `src/ui/panels/screenshot.js` — `hasValidAs()`: chưa validate định danh `as`.
- `src/ui/panels/try.js` — `KNOWN_CODES`: chưa dùng (gợi ý/validate mã lỗi).
- `src/content/actions.js` — `isCE` (contentEditable) từng tính nhưng không
  nhánh; `dlgEsc` (escape) không cần vì dialog dùng `textContent` (đã xoá).

## 5. Vùng chưa được test tự động (rủi ro cao nhất)
- Đường thật cần Chrome: `chrome.debugger` (CDP) · `offscreen` (download lớn) ·
  service-worker lifecycle/restart · `chrome.webRequest` · quota storage.
- Hiện chỉ có DOM-stub (`smoke-ui`) + unit test. → xem `docs/RELEASE_CHECKLIST.md`.

## 6. `web_accessible_resources` (superset an toàn)
- Đã dùng **superset** (83 mục) để không thể thiếu khi thêm module
  (`tools/check-war.mjs --write`). Extension-page **có thể không cần** WAR →
  có thể **trim** sau khi xác nhận trên Chrome thật.

## 7. CSS lớn, không scoped
- `src/ui/sheet.css` ~2.500 · `src/ui/designer.css` ~2.100 dòng, không CSS
  module → dễ trùng selector; theme Sáng/Tối dễ sót rule.

## 8. Chưa có VCS từ xa / CI thực thi
- Git đã khởi tạo + CI workflow (`ci.yml`) nhưng **chưa đẩy lên remote** →
  CI chưa chạy thật; tag phát hành ở local.

## 9. Độ phủ test (v3.31.4)
- Tổng: line ~65% · functions ~55%. Đã phủ tốt: control/exception/Sheet,
  formula, xlsx, transforms, depgraph, notify, render panel, schema validation,
  scheduler, bridge, storage, WebRouter/ChromeNet/CDPWeb/CDP.
  Số liệu: CDPWeb 16→60 · CDP.js →97 · scheduler 22→91 · bridge 49→93 ·
  ChromeStorage→98 · WebRouter→79 · ChromeNet→70 · ChromeWeb→54 · schema
  30→54 · formula 24→94 · xlsx 10→78 · vm 18→52.
- Còn lại / nên bổ sung tiếp: `CDPWeb` các nhánh click preCondition/scroll
  infinite/select/check/hover (~40% chưa chạm), phần `navigate/wait` (timing
  chrome.tabs) của ChromeWeb, sub-validator còn lại của schema, và **hành vi
  tương tác sâu của `ui/panels/*`** (mô phỏng sự kiện DOM trên panel đã render).


