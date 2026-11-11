// ============================================================
// PenAutoWeb — Panel: dialog (master)
// ⭐ v3.17.0: 5 mode — Tương tác người dùng:
//             · notify  (non-blocking) — toast
//             · alert   (blocking)     — message + OK
//             · confirm (blocking)     — OK/Cancel → bool
//             · prompt  (blocking)     — input + OK/Cancel
//             · custom  (blocking)     — N nút + input optional
//
//             + NESTED structure: b.params.notify / .alert / .confirm
//               / .prompt / .custom + shared top-level
//             + Mode-specific config độc lập (đổi mode không ghi đè)
//             + Blocking/Non-blocking badge ở actions bar
//             + Timeout warning khi timeout=0 (mode blocking)
//             + Notify kind picker (5 loại) + actions list
//             + Confirm okKind picker (ok/danger)
//             + Prompt password toggle
//             + Custom buttons list (add/del/reorder) + input toggle
//             + Live preview JSON
//             + CSS prefix .dlg- (tránh conflict)
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js";
import { modeNote } from "./_modeNote.js";

import {
  DIALOG_MODES,
  DIALOG_SURFACES,
  DIALOG_NOTIFY_KINDS,
  DIALOG_NOTIFY_DEFAULTS,
  DIALOG_ALERT_DEFAULTS,
  DIALOG_CONFIRM_DEFAULTS,
  DIALOG_PROMPT_DEFAULTS,
  DIALOG_CUSTOM_DEFAULTS,
  DIALOG_INPUT_DEFAULTS,
  DIALOG_SHARED_DEFAULTS,
  createDialogButton,
  ADVANCED_FIELDS,
  getNested,
  setNested
} from "../blockDefs.js";

// ============================================================
// TOOLTIPS
// ============================================================
const TIP = {
  mode: "Chọn kiểu dialog:\n\n" +
        "• Thông báo  — Toast không chặn (notify)\n" +
        "• Cảnh báo   — Message + 1 nút OK (alert)\n" +
        "• Xác nhận   — OK/Cancel → boolean (confirm)\n" +
        "• Nhập liệu  — Input + OK/Cancel → string (prompt)\n" +
        "• Tùy chỉnh  — N nút (≤5) + input optional (custom)\n\n" +
        "Mỗi mode có config riêng — đổi mode không ghi đè.",

  // ─── notify ───
  notify_kind: "Mức độ thông báo:\n\n" +
               "• ok    — Thành công (xanh lá)\n" +
               "• info  — Thông tin (xanh dương)\n" +
               "• warn  — Cảnh báo (vàng)\n" +
               "• error — Lỗi (đỏ)\n" +
               "• busy  — Đang xử lý (icon quay)",

  notify_duration: "Thời gian hiển thị toast (ms).\n" +
                   "0 = persistent (phải tự đóng).\n\n" +
                   "VD: 3000, 5000, 10000",

  notify_actions: "Danh sách nút trên toast (≤ 5).\n" +
                  "Mỗi nút có: label + kind + value.\n" +
                  "Click nút → ghi giá trị `value` vào biến `as`.\n\n" +
                  "Lưu ý: toast tự dismiss sau duration,\n" +
                  "nên action chỉ có ý nghĩa khi duration=0.",

  // ─── shared UI ───
  title: "Tiêu đề ngắn hiển thị trên đầu dialog.\n" +
         "Hỗ trợ biểu thức {{ }}.\n\n" +
         "VD: Xác nhận xóa, Thông báo hệ thống",

  message: "Nội dung chính của dialog.\n" +
           "Hỗ trợ biểu thức {{ }}.\n" +
           "Hỗ trợ xuống dòng (\\n).",

  icon: "Icon emoji hiển thị bên trái tiêu đề.\n" +
        "Để trống = dùng icon mặc định theo mode.\n\n" +
        "VD: ✅, ⚠️, ❓, 💡, 🔒",

  // ─── alert ───
  okLabel: "Nhãn nút OK (mặc định: OK).\n" +
           "Hỗ trợ {{ }}.\n\n" +
           "VD: Đã hiểu, Tiếp tục",

  // ─── confirm ───
  cancelLabel: "Nhãn nút Cancel (mặc định: Hủy).\n" +
               "Hỗ trợ {{ }}.",

  okKind: "Kiểu nút OK:\n" +
          "• ok     — Xanh dương (bình thường)\n" +
          "• danger — Đỏ (cảnh báo xóa/nguy hiểm)",

  // ─── prompt ───
  placeholder: "Placeholder của input.\n" +
               "Hiển thị mờ khi input rỗng.\n\n" +
               "VD: Nhập tên..., Email...",

  initialValue: "Giá trị ban đầu của input.\n" +
                "Hỗ trợ {{ }}.\n" +
                "User có thể sửa trước khi OK.",

  password: "Che ký tự input (type=password).\n" +
            "Dùng cho nhập mật khẩu, token, PIN.",

  // ─── custom ───
  buttons: "Danh sách nút (1-5).\n" +
           "Mỗi nút có: id, label, kind, value.\n\n" +
           "Click → VM nhận { button: <id>, index: <0-based>, value? }.\n" +
           "ESC/timeout → null.",

  btn_id: "ID định danh nút (không dấu, không khoảng trắng).\n" +
          "Dùng để phân biệt trong {{ dialogAction }}.\n\n" +
          "VD: yes, no, save, cancel, retry",

  btn_label: "Nhãn hiển thị của nút.\n" +
             "Hỗ trợ {{ }}.",

  btn_kind: "Style nút:\n" +
            "• ok     — Chính (xanh dương)\n" +
            "• cancel — Phụ (xám)\n" +
            "• danger — Nguy hiểm (đỏ)",

  btn_value: "Giá trị kèm theo khi click nút này.\n" +
             "Hỗ trợ {{ }}. Sẽ được VM evaluate.\n" +
             "Để trống = không gửi value.",

  input_enabled: "Bật ô nhập liệu kèm dialog.\n\n" +
                 "Khi bật: VM nhận thêm field `value` trong kết quả.\n" +
                 "Khi tắt: kết quả chỉ có { button, index }.",

  closeOnEsc: "Cho phép đóng dialog bằng phím ESC.\n\n" +
              "Bật:  ESC → cancel (kết quả null)\n" +
              "Tắt:  ESC không tác dụng (bắt buộc click nút)",

  // ─── shared ───
  surface: "Nơi hiển thị dialog.\n" +
           "v3.17.0 chỉ hỗ trợ 'Tab đích' (overlay trong page).\n" +
           "Tương lai có thể mở rộng.",

  timeout: "Thời gian chờ user tối đa (ms).\n\n" +
           "• > 0  — Sau timeout → kết quả = defaultValue\n" +
           "• = 0  — Chờ vô hạn (⚠ chỉ dùng khi chắc chắn user trả lời)\n\n" +
           "Khuyến nghị: 60000 (60s). Mặc định: 60000.",

  as: "Tên biến nhận KẾT QUẢ dialog.\n" +
      "Kết quả theo mode:\n" +
      "• notify   → undefined\n" +
      "• alert    → true\n" +
      "• confirm  → boolean\n" +
      "• prompt   → string | null\n" +
      "• custom   → { button, index, value? } | null",

  asAction: "Tên biến nhận ID nút đã bấm.\n" +
            "CHỈ dùng cho mode=custom.\n" +
            "Giá trị = id của button đã click (hoặc null nếu ESC/timeout).",

  defaultValue: "Giá trị trả về khi timeout.\n\n" +
                "Để trống → null (hoặc false cho confirm).\n" +
                "Nhập: số, chuỗi, true, false, null (tự parse).",

  preview: "Xem trước cấu hình + JSON sẽ lưu."
};

// ============================================================
// CSS
// ============================================================
const DIALOG_CSS = /* css */ `
.dlg-actions-bar {
  display: flex; gap: 6px; padding: 10px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
  flex-wrap: wrap; align-items: center;
}
.dlg-mode-tag {
  margin-left: auto;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: var(--text-4);
  padding: 3px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 12px;
}
.dlg-blocking-tag {
  font-family: ui-monospace, monospace;
  font-size: 10.5px;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 12px;
  letter-spacing: .04em;
}
.dlg-blocking-tag.blocking {
  background: #450a0a;
  color: #fecaca;
  border: 1px solid #b91c1c;
}
.dlg-blocking-tag.non-blocking {
  background: #052e16;
  color: #a7f3d0;
  border: 1px solid #166534;
}

.dlg-mode-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 6px; padding: 6px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.dlg-mode-btn {
  font: inherit; padding: 10px 4px;
  border-radius: 5px;
  border: 1px solid var(--border-1);
  background: var(--bg-panel);
  color: var(--text-2);
  cursor: pointer;
  display: flex; flex-direction: column;
  align-items: center; gap: 3px;
  transition: background .12s, border-color .12s, color .12s;
  user-select: none;
  min-width: 0; text-align: center;
}
.dlg-mode-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.dlg-mode-btn.active {
  background: #1e3a5f; border-color: var(--accent-blue-d);
  color: var(--accent-blue); font-weight: 600;
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.dlg-mode-btn-icon { font-size: 17px; line-height: 1; }
.dlg-mode-btn-label { font-size: 11px; font-weight: 600; white-space: nowrap; }
.dlg-mode-btn-desc {
  font-size: 9.5px; color: var(--text-4);
  white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; max-width: 100%;
}
.dlg-mode-btn.active .dlg-mode-btn-desc { color: #93c5fd; }

.dlg-section {
  display: flex; flex-direction: column; gap: 10px;
  padding: 10px 12px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px; margin-bottom: 12px;
}
.dlg-section:last-child { margin-bottom: 0; }
.dlg-section-title {
  font-size: 11px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-3);
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border-1);
  display: flex; align-items: center; gap: 6px;
}
.dlg-section-title .dlg-title-tail {
  margin-left: auto; font-size: 10px;
  color: var(--text-4); font-weight: 400;
  text-transform: none; letter-spacing: 0;
  font-family: ui-monospace, monospace;
}

.dlg-hint-box {
  padding: 6px 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 4px;
  font-size: 11px;
  color: var(--text-3);
  font-style: italic;
  line-height: 1.5;
}
.dlg-hint-box.info {
  background: #172554;
  border-color: #3b82f6;
  color: #bfdbfe;
  font-style: normal;
}
.dlg-hint-box.warn {
  background: #451a03;
  border-color: #d97706;
  color: #fed7aa;
  font-style: normal;
  display: flex; gap: 8px; align-items: flex-start;
}
.dlg-hint-box code {
  font-family: ui-monospace, monospace;
  background: rgba(0,0,0,.25);
  padding: 1px 5px; border-radius: 3px;
  font-size: 10.5px;
}

.dlg-field {
  display: flex; flex-direction: column; gap: 4px;
}
.dlg-field .pf-label-row {
  display: flex; align-items: center; gap: 5px;
}
.dlg-field .pf-label-row label {
  font-size: 11.5px; color: var(--text-2); font-weight: 600;
}
.dlg-field .dlg-hint {
  font-size: 10.5px; color: var(--text-4);
  line-height: 1.45; font-style: italic;
}
.dlg-field input[type=text],
.dlg-field input[type=number],
.dlg-field select,
.dlg-field textarea {
  font: inherit; font-size: 12px;
  padding: 6px 9px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.dlg-field textarea {
  font-family: ui-monospace, monospace;
  resize: vertical;
  min-height: 60px;
  line-height: 1.5;
}
.dlg-field input:focus,
.dlg-field select:focus,
.dlg-field textarea:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.dlg-field input::placeholder,
.dlg-field textarea::placeholder {
  color: var(--text-4); font-style: italic;
}

.dlg-grid-2 {
  display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
}

.dlg-check-row {
  display: flex; align-items: center; gap: 8px;
  padding: 6px 0; cursor: pointer;
  user-select: none; font-size: 12px; color: var(--text-2);
}
.dlg-check-row input[type=checkbox] {
  width: 15px; height: 15px;
  accent-color: var(--accent-blue-d);
  cursor: pointer; flex-shrink: 0;
}
.dlg-check-row .dlg-check-hint {
  font-size: 10.5px; color: var(--text-4);
  font-style: italic; margin-left: 4px;
}

/* ---- Kind picker (notify kinds / confirm okKind) ---- */
.dlg-kind-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 5px;
}
.dlg-kind-grid.kind-2 { grid-template-columns: repeat(2, 1fr); }
.dlg-kind-btn {
  font: inherit; padding: 8px 6px;
  border-radius: 4px;
  border: 1px solid var(--border-1);
  background: var(--bg-panel);
  color: var(--text-3);
  cursor: pointer;
  display: flex; flex-direction: column;
  align-items: center; gap: 3px;
  transition: background .12s, border-color .12s, color .12s;
  user-select: none; min-width: 0; text-align: center;
}
.dlg-kind-btn:hover { background: var(--bg-elevated); color: var(--text-1); }
.dlg-kind-icon { font-size: 14px; line-height: 1; }
.dlg-kind-label {
  font-size: 10.5px; font-weight: 600;
  white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; max-width: 100%;
}

.dlg-kind-btn[data-kind="ok"].active {
  background: #052e16; border-color: #16a34a; color: #86efac;
  box-shadow: 0 0 0 1px #16a34a;
}
.dlg-kind-btn[data-kind="info"].active {
  background: #172554; border-color: #3b82f6; color: #93c5fd;
  box-shadow: 0 0 0 1px #3b82f6;
}
.dlg-kind-btn[data-kind="warn"].active {
  background: #451a03; border-color: #d97706; color: #fbbf24;
  box-shadow: 0 0 0 1px #d97706;
}
.dlg-kind-btn[data-kind="error"].active {
  background: #450a0a; border-color: #dc2626; color: #fecaca;
  box-shadow: 0 0 0 1px #dc2626;
}
.dlg-kind-btn[data-kind="busy"].active {
  background: #312e81; border-color: #6366f1; color: #c7d2fe;
  box-shadow: 0 0 0 1px #6366f1;
}
.dlg-kind-btn[data-kind="danger"].active {
  background: #450a0a; border-color: #dc2626; color: #fecaca;
  box-shadow: 0 0 0 1px #dc2626;
}
.dlg-kind-btn[data-kind="cancel"].active {
  background: #1e293b; border-color: #64748b; color: #cbd5e1;
  box-shadow: 0 0 0 1px #64748b;
}

/* ---- Actions / Buttons list ---- */
.dlg-list {
  display: flex; flex-direction: column; gap: 5px;
}
.dlg-list-head {
  display: grid;
  gap: 6px; padding: 4px 8px;
  font-size: 9.5px; font-weight: 700;
  color: var(--text-4);
  text-transform: uppercase; letter-spacing: .05em;
  align-items: center;
}
.dlg-list-head.action-head   { grid-template-columns: 22px minmax(0, 1.4fr) 100px minmax(0, 1fr) auto; }
.dlg-list-head.button-head   { grid-template-columns: 22px minmax(0, 1fr) minmax(0, 1.4fr) 90px minmax(0, 1fr) auto; }
.dlg-list-head .pf-tip { text-transform: none; letter-spacing: 0; }

.dlg-list-row {
  display: grid;
  gap: 6px;
  align-items: center;
  padding: 6px 8px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  transition: border-color .12s, background .12s;
}
.dlg-list-row:hover { border-color: var(--border-2); background: var(--bg-elevated); }
.dlg-list-row.action-row { grid-template-columns: 22px minmax(0, 1.4fr) 100px minmax(0, 1fr) auto; }
.dlg-list-row.button-row { grid-template-columns: 22px minmax(0, 1fr) minmax(0, 1.4fr) 90px minmax(0, 1fr) auto; }

.dlg-row-idx {
  display: inline-flex; align-items: center; justify-content: center;
  width: 20px; height: 20px; border-radius: 50%;
  background: var(--accent-blue-d); color: #fff;
  font-size: 10px; font-weight: 700;
  font-family: ui-monospace, monospace; flex-shrink: 0;
}

.dlg-list-row input[type=text],
.dlg-list-row input[type=number],
.dlg-list-row select {
  font: 11.5px ui-monospace, monospace;
  padding: 5px 7px; border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input); color: var(--text-1);
  width: 100%; min-width: 0; outline: none;
}
.dlg-list-row input:focus,
.dlg-list-row select:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 2px rgba(96,165,250,.2);
}
.dlg-list-row input::placeholder { color: var(--text-4); font-style: italic; }

.dlg-row-actions {
  display: flex; gap: 2px; justify-content: flex-end; flex-shrink: 0;
}
.dlg-icon-btn {
  background: transparent; border: none;
  color: var(--text-3); cursor: pointer;
  padding: 3px 5px; border-radius: 3px;
  font-size: 11px; line-height: 1;
  transition: background .12s, color .12s;
}
.dlg-icon-btn:hover:not(:disabled) { background: var(--bg-hover); color: var(--text-1); }
.dlg-icon-btn:disabled { opacity: .3; cursor: not-allowed; }
.dlg-icon-btn.danger:hover:not(:disabled) { background: #7f1d1d; color: #fff; }

.dlg-empty-box {
  padding: 16px 12px;
  text-align: center;
  color: var(--text-4); font-size: 11.5px;
  font-style: italic;
  border: 1px dashed var(--border-2);
  border-radius: 5px;
  background: var(--bg-panel);
}

/* ---- Input section (custom) ---- */
.dlg-input-section {
  display: flex; flex-direction: column; gap: 8px;
  padding: 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 5px;
}
.dlg-input-section-title {
  font-size: 11px; font-weight: 700;
  color: var(--text-3);
  padding-bottom: 4px;
  border-bottom: 1px solid var(--border-1);
}

/* ---- Preview ---- */
.dlg-preview {
  padding: 10px 12px;
  background: var(--bg-code);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  font-family: ui-monospace, monospace;
  font-size: 11.5px;
  display: flex; flex-direction: column; gap: 8px;
}
.dlg-preview-label {
  font-size: 10px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .05em;
  color: var(--text-4);
}
.dlg-preview-summary {
  display: flex; flex-wrap: wrap;
  gap: 6px; align-items: center;
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
}
.dlg-chip {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 8px; border-radius: 3px;
  font-weight: 600; font-size: 11px;
}
.dlg-chip.blue   { background: #1e3a5f; color: #93c5fd; border: 1px solid #1e40af; }
.dlg-chip.purple { background: #312e81; color: #c7d2fe; border: 1px solid #4338ca; }
.dlg-chip.green  { background: #064e3b; color: #a7f3d0; border: 1px solid #059669; }
.dlg-chip.amber  { background: #422006; color: #fbbf24; border: 1px solid #92400e; }
.dlg-chip.red    { background: #450a0a; color: #fecaca; border: 1px solid #b91c1c; }
.dlg-chip.gray   { background: var(--bg-elevated); color: var(--text-3); border: 1px solid var(--border-2); }

.dlg-preview-code {
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
  font-size: 11px;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 260px; overflow-y: auto;
  color: var(--accent-blue);
}

@media (max-width: 1100px) {
  .dlg-mode-grid { grid-template-columns: repeat(3, 1fr); }
  .dlg-kind-grid { grid-template-columns: repeat(3, 1fr); }
  .dlg-kind-grid.kind-2 { grid-template-columns: 1fr 1fr; }
  .dlg-grid-2 { grid-template-columns: 1fr; }
  .dlg-list-head.action-head,
  .dlg-list-row.action-row {
    grid-template-columns: 22px 1fr auto;
    grid-template-areas:
      "idx label act"
      "idx kind  act"
      "idx val   act";
    gap: 4px;
  }
  .dlg-list-head.button-head,
  .dlg-list-row.button-row {
    grid-template-columns: 22px 1fr auto;
    grid-template-areas:
      "idx id    act"
      "idx label act"
      "idx kind  act"
      "idx val   act";
    gap: 4px;
  }
  .dlg-list-head { display: none; }
}
`;

injectCss("paw-panel-dialog", DIALOG_CSS);

// ============================================================
// HELPERS
// ============================================================
/** @param {string} id @returns {any} */

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));
const tip = (text) => `<span class="pf-tip" data-tip="${esc(text)}">?</span>`;

// ============================================================
// PARAMS ACCESSORS
// ============================================================
function getMode(b) {
  const m = b.params?.mode;
  return DIALOG_MODES.some(x => x.value === m) ? m : "alert";
}

function getModeInfo(mode) {
  return DIALOG_MODES.find(m => m.value === mode) || DIALOG_MODES[1];
}

function ensureShared(b) {
  if (!b.params) b.params = {};
  if (b.params.surface === undefined) b.params.surface = DIALOG_SHARED_DEFAULTS.surface;
  if (b.params.timeout === undefined) b.params.timeout = DIALOG_SHARED_DEFAULTS.timeout;
  if (b.params.as === undefined) b.params.as = DIALOG_SHARED_DEFAULTS.as;
  if (b.params.asAction === undefined) b.params.asAction = DIALOG_SHARED_DEFAULTS.asAction;
  if (b.params.defaultValue === undefined) b.params.defaultValue = DIALOG_SHARED_DEFAULTS.defaultValue;
}

function ensureSubObject(b, mode) {
  if (!b.params) b.params = {};
  const sub = b.params[mode];

  if (!sub || typeof sub !== "object" || Array.isArray(sub)) {
    if (mode === "notify")       b.params.notify    = JSON.parse(JSON.stringify(DIALOG_NOTIFY_DEFAULTS));
    else if (mode === "alert")   b.params.alert     = JSON.parse(JSON.stringify(DIALOG_ALERT_DEFAULTS));
    else if (mode === "confirm") b.params.confirm   = JSON.parse(JSON.stringify(DIALOG_CONFIRM_DEFAULTS));
    else if (mode === "prompt")  b.params.prompt    = JSON.parse(JSON.stringify(DIALOG_PROMPT_DEFAULTS));
    else if (mode === "custom")  b.params.custom    = JSON.parse(JSON.stringify(DIALOG_CUSTOM_DEFAULTS));
  } else {
    // Normalize per mode
    if (mode === "notify") {
      if (!Array.isArray(sub.actions)) sub.actions = [];
      if (typeof sub.duration !== "number" || sub.duration < 0) sub.duration = 5000;
      if (typeof sub.kind !== "string") sub.kind = "info";
    } else if (mode === "custom") {
      if (!Array.isArray(sub.buttons)) sub.buttons = [];
      if (!sub.input || typeof sub.input !== "object" || Array.isArray(sub.input)) {
        sub.input = { ...DIALOG_INPUT_DEFAULTS };
      } else {
        sub.input.password = sub.input.password === true;
        sub.input.enabled = sub.input.enabled === true;
      }
      sub.closeOnEsc = sub.closeOnEsc !== false;
    } else if (mode === "prompt") {
      sub.password = sub.password === true;
    }
  }
  return b.params[mode];
}

function getSub(b, mode) {
  return ensureSubObject(b, mode);
}

function getShared(b) {
  ensureShared(b);
  return {
    surface: b.params.surface,
    timeout: Number(b.params.timeout) || 0,
    as: b.params.as || "",
    asAction: b.params.asAction || "",
    defaultValue: b.params.defaultValue
  };
}

function normalizeDefaultValueInput(raw) {
  if (raw == null || raw === "") return null;
  if (raw === "true") return true;
  if (raw === "false") return false;
  if (raw === "null") return null;
  if (/^-?\d+$/.test(raw) && raw.length < 16) {
    const n = parseInt(raw, 10);
    if (String(n) === raw) return n;
  }
  if (/^-?\d+\.\d+$/.test(raw)) {
    const n = parseFloat(raw);
    if (String(n) === raw) return n;
  }
  return raw;
}

function stringifyDefaultValue(v) {
  if (v == null) return "";
  if (typeof v === "object") {
    try { return JSON.stringify(v); } catch { return ""; }
  }
  return String(v);
}

// ============================================================
// RENDER — MAIN
// ============================================================
function renderDialogPanel(b, ctx) {
  if (!b || !b.params) return "";
  const mode = getMode(b);
  ensureShared(b);
  ensureSubObject(b, mode);

  return `
    ${renderModeSelector(mode)}
    ${renderActionsBar(mode)}
    ${mode === "notify"  ? renderNotifyMode(b)  : ""}
    ${mode === "alert"   ? renderAlertMode(b)   : ""}
    ${mode === "confirm" ? renderConfirmMode(b) : ""}
    ${mode === "prompt"  ? renderPromptMode(b)  : ""}
    ${mode === "custom"  ? renderCustomMode(b)  : ""}
    ${renderSharedSection(b, mode)}
    ${renderPreview(b, mode)}
    ${renderAdvancedSection(b)}
  `;
}

// ============================================================
// RENDER — MODE SELECTOR
// ============================================================
function renderModeSelector(currentMode) {
  const btns = DIALOG_MODES.map(m => `
    <button type="button"
            class="dlg-mode-btn${m.value === currentMode ? " active" : ""}"
            data-dlg-mode="${esc(m.value)}"
            title="${esc(m.desc)}">
      <span class="dlg-mode-btn-icon">${m.icon}</span>
      <span class="dlg-mode-btn-label">${esc(m.label)}</span>
      <span class="dlg-mode-btn-desc">${esc(m.desc)}</span>
    </button>
  `).join("");
  return `<div class="dlg-mode-grid">${btns}</div>`;
}

// ============================================================
// RENDER — ACTIONS BAR
// ============================================================
function renderActionsBar(mode) {
  const info = getModeInfo(mode);
  const blocking = info.blocking === true;
  const blockingTag = blocking
    ? `<span class="dlg-blocking-tag blocking">⛔ BLOCKING</span>`
    : `<span class="dlg-blocking-tag non-blocking">⚡ NON-BLOCKING</span>`;
  return `<div class="dlg-actions-bar">
    ${tip(TIP.mode)}
    ${blockingTag}
    <span class="dlg-mode-tag">${info.icon} ${esc(info.label)}</span>
  </div>`;
}

// ============================================================
// RENDER — COMMON: TITLE / MESSAGE / ICON
// ============================================================
function renderCommonFields(sub, prefix) {
  const title = sub.title != null ? String(sub.title) : "";
  const message = sub.message != null ? String(sub.message) : "";
  const icon = sub.icon != null ? String(sub.icon) : "";

  return `
    <div class="dlg-field">
      <div class="pf-label-row">
        <label>Tiêu đề</label>
        ${tip(TIP.title)}
      </div>
      <input type="text" data-dlg-field="${prefix}.title"
             value="${esc(title)}"
             placeholder="VD: Xác nhận xóa" spellcheck="false">
    </div>

    <div class="dlg-field">
      <div class="pf-label-row">
        <label>Nội dung</label>
        ${tip(TIP.message)}
      </div>
      <textarea data-dlg-field="${prefix}.message" rows="3"
                placeholder="VD: Bạn có chắc muốn xóa {{ item }}?"
                spellcheck="false">${esc(message)}</textarea>
    </div>

    <div class="dlg-field">
      <div class="pf-label-row">
        <label>Icon (emoji)</label>
        ${tip(TIP.icon)}
      </div>
      <input type="text" data-dlg-field="${prefix}.icon"
             value="${esc(icon)}"
             placeholder="Để trống = mặc định theo mode" spellcheck="false">
    </div>
  `;
}

// ============================================================
// RENDER — MODE NOTIFY
// ============================================================
function renderNotifyMode(b) {
  const sub = getSub(b, "notify");
  const kind = String(sub.kind || "info");
  const duration = Number(sub.duration) || 0;
  const actions = Array.isArray(sub.actions) ? sub.actions : [];

  return `
    ${modeNote("Thông báo")}

    <div class="dlg-hint-box info">
      ⓘ <b>Notify</b> — hiển thị toast không chặn flow.
      Content script inject xong → VM trả về ngay.
      Toast tự dismiss sau <code>duration</code> ms.
    </div>

    <div class="dlg-section">
      <div class="dlg-section-title">🎚️ Mức độ</div>
      ${renderNotifyKindPicker(kind)}
    </div>

    <div class="dlg-section">
      <div class="dlg-section-title">💬 Nội dung</div>
      ${renderCommonFields(sub, "notify")}
    </div>

    <div class="dlg-section">
      <div class="dlg-section-title">
        ⏱ Thời gian hiển thị
      </div>
      <div class="dlg-field">
        <div class="pf-label-row">
          <label>Duration (ms)</label>
          ${tip(TIP.notify_duration)}
        </div>
        <input type="number" data-dlg-field="notify.duration"
               value="${duration}" min="0" step="500" placeholder="5000">
        <div class="dlg-hint">0 = không tự đóng — phải dismiss bằng tay</div>
      </div>
    </div>

    <div class="dlg-section">
      <div class="dlg-section-title">
        🎛️ Action buttons (tùy chọn)
        ${tip(TIP.notify_actions)}
        <span class="dlg-title-tail">${actions.length}/5</span>
      </div>
      ${renderNotifyActionsList(actions)}
      <button type="button" class="add-binding-btn" data-dlg-notify-add-action
              ${actions.length >= 5 ? "disabled" : ""}>
        + Thêm action
      </button>
    </div>
  `;
}

function renderNotifyKindPicker(currentKind) {
  const btns = DIALOG_NOTIFY_KINDS.map(k => {
    const meta = getNotifyKindMeta(k);
    return `
      <button type="button"
              class="dlg-kind-btn${k === currentKind ? " active" : ""}"
              data-dlg-notify-kind="${esc(k)}"
              data-kind="${esc(k)}"
              title="${esc(meta.label)}">
        <span class="dlg-kind-icon">${meta.icon}</span>
        <span class="dlg-kind-label">${esc(meta.label)}</span>
      </button>`;
  }).join("");
  return `<div class="dlg-kind-grid">${btns}</div>`;
}

function getNotifyKindMeta(k) {
  const map = {
    ok:    { icon: "✓", label: "OK" },
    info:  { icon: "ℹ", label: "Info" },
    warn:  { icon: "⚠", label: "Warn" },
    error: { icon: "✗", label: "Error" },
    busy:  { icon: "⟳", label: "Busy" }
  };
  return map[k] || map.info;
}

function renderNotifyActionsList(actions) {
  if (!actions.length) {
    return `<div class="dlg-empty-box">Chưa có action — toast chỉ hiển thị text</div>`;
  }
  return `
    <div class="dlg-list">
      <div class="dlg-list-head action-head">
        <span>#</span>
        <span>Label ${tip("Nhãn hiển thị của nút")}</span>
        <span>Kind ${tip("Style của nút")}</span>
        <span>Value ${tip("Giá trị trả về khi click")}</span>
        <span></span>
      </div>
      ${actions.map((a, i) => renderNotifyActionRow(a, i, actions.length)).join("")}
    </div>
  `;
}

function renderNotifyActionRow(a, idx, total) {
  const label = String(a?.label || "");
  const kind = String(a?.kind || "ok");
  const value = a?.value != null ? String(a.value) : "";

  const kindOpts = [
    { v: "ok", l: "OK" },
    { v: "cancel", l: "Cancel" },
    { v: "danger", l: "Danger" }
  ];

  const kindHtml = kindOpts.map(o =>
    `<option value="${esc(o.v)}" ${o.v === kind ? "selected" : ""}>${esc(o.l)}</option>`
  ).join("");

  return `<div class="dlg-list-row action-row" data-dlg-notify-action-idx="${idx}">
    <span class="dlg-row-idx">${idx + 1}</span>
    <input type="text" data-dlg-notify-action="label" data-dlg-notify-action-idx="${idx}"
           value="${esc(label)}" placeholder="Đồng ý" spellcheck="false">
    <select data-dlg-notify-action="kind" data-dlg-notify-action-idx="${idx}">${kindHtml}</select>
    <input type="text" data-dlg-notify-action="value" data-dlg-notify-action-idx="${idx}"
           value="${esc(value)}" placeholder="(rỗng = undefined)" spellcheck="false">
    <div class="dlg-row-actions">
      <button type="button" class="dlg-icon-btn danger" data-dlg-notify-action-del
              data-dlg-notify-action-idx="${idx}" title="Xóa">🗑</button>
    </div>
  </div>`;
}

// ============================================================
// RENDER — MODE ALERT
// ============================================================
function renderAlertMode(b) {
  const sub = getSub(b, "alert");
  const okLabel = String(sub.okLabel || "OK");

  return `
    ${modeNote("Cảnh báo")}

    <div class="dlg-hint-box info">
      ⓘ <b>Alert</b> — message + 1 nút OK.
      Kết quả trả về: <code>true</code> khi user click OK.
    </div>

    <div class="dlg-section">
      <div class="dlg-section-title">💬 Nội dung</div>
      ${renderCommonFields(sub, "alert")}
    </div>

    <div class="dlg-section">
      <div class="dlg-section-title">🎛️ Nút OK</div>
      <div class="dlg-field">
        <div class="pf-label-row">
          <label>Nhãn nút</label>
          ${tip(TIP.okLabel)}
        </div>
        <input type="text" data-dlg-field="alert.okLabel"
               value="${esc(okLabel)}" placeholder="OK" spellcheck="false">
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — MODE CONFIRM
// ============================================================
function renderConfirmMode(b) {
  const sub = getSub(b, "confirm");
  const okLabel = String(sub.okLabel || "Đồng ý");
  const cancelLabel = String(sub.cancelLabel || "Hủy");
  const okKind = sub.okKind === "danger" ? "danger" : "ok";

  return `
    ${modeNote("Xác nhận")}

    <div class="dlg-hint-box info">
      ⓘ <b>Confirm</b> — message + OK/Cancel.
      Kết quả trả về: <code>true</code> (OK) hoặc <code>false</code> (Cancel/ESC/timeout).
    </div>

    <div class="dlg-section">
      <div class="dlg-section-title">💬 Nội dung</div>
      ${renderCommonFields(sub, "confirm")}
    </div>

    <div class="dlg-section">
      <div class="dlg-section-title">🎛️ Nút bấm</div>
      <div class="dlg-grid-2">
        <div class="dlg-field">
          <div class="pf-label-row">
            <label>Nhãn OK</label>
            ${tip(TIP.okLabel)}
          </div>
          <input type="text" data-dlg-field="confirm.okLabel"
                 value="${esc(okLabel)}" placeholder="Đồng ý" spellcheck="false">
        </div>
        <div class="dlg-field">
          <div class="pf-label-row">
            <label>Nhãn Cancel</label>
            ${tip(TIP.cancelLabel)}
          </div>
          <input type="text" data-dlg-field="confirm.cancelLabel"
                 value="${esc(cancelLabel)}" placeholder="Hủy" spellcheck="false">
        </div>
      </div>

      <div class="dlg-field">
        <div class="pf-label-row">
          <label>Kiểu nút OK</label>
          ${tip(TIP.okKind)}
        </div>
        <div class="dlg-kind-grid kind-2">
          <button type="button"
                  class="dlg-kind-btn${okKind === "ok" ? " active" : ""}"
                  data-dlg-confirm-okkind="ok" data-kind="ok">
            <span class="dlg-kind-icon">✓</span>
            <span class="dlg-kind-label">Bình thường</span>
          </button>
          <button type="button"
                  class="dlg-kind-btn${okKind === "danger" ? " active" : ""}"
                  data-dlg-confirm-okkind="danger" data-kind="danger">
            <span class="dlg-kind-icon">⚠</span>
            <span class="dlg-kind-label">Nguy hiểm (đỏ)</span>
          </button>
        </div>
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — MODE PROMPT
// ============================================================
function renderPromptMode(b) {
  const sub = getSub(b, "prompt");
  const placeholder = String(sub.placeholder || "");
  const initialValue = String(sub.initialValue || "");
  const password = sub.password === true;
  const okLabel = String(sub.okLabel || "Đồng ý");
  const cancelLabel = String(sub.cancelLabel || "Hủy");

  return `
    ${modeNote("Nhập liệu")}

    <div class="dlg-hint-box info">
      ⓘ <b>Prompt</b> — message + input + OK/Cancel.
      Kết quả: <code>string</code> (nội dung input) hoặc <code>null</code> (Cancel/ESC/timeout).
    </div>

    <div class="dlg-section">
      <div class="dlg-section-title">💬 Nội dung</div>
      ${renderCommonFields(sub, "prompt")}
    </div>

    <div class="dlg-section">
      <div class="dlg-section-title">✏️ Input</div>
      <div class="dlg-field">
        <div class="pf-label-row">
          <label>Placeholder</label>
          ${tip(TIP.placeholder)}
        </div>
        <input type="text" data-dlg-field="prompt.placeholder"
               value="${esc(placeholder)}"
               placeholder="VD: Nhập tên..." spellcheck="false">
      </div>

      <div class="dlg-field">
        <div class="pf-label-row">
          <label>Giá trị ban đầu</label>
          ${tip(TIP.initialValue)}
        </div>
        <input type="text" data-dlg-field="prompt.initialValue"
               value="${esc(initialValue)}"
               placeholder="Hỗ trợ {{ }}" spellcheck="false">
      </div>

      <label class="dlg-check-row">
        <input type="checkbox" data-dlg-field="prompt.password" ${password ? "checked" : ""}>
        <span>Che ký tự (password mode)</span>
        ${tip(TIP.password)}
      </label>
    </div>

    <div class="dlg-section">
      <div class="dlg-section-title">🎛️ Nút bấm</div>
      <div class="dlg-grid-2">
        <div class="dlg-field">
          <div class="pf-label-row">
            <label>Nhãn OK</label>
            ${tip(TIP.okLabel)}
          </div>
          <input type="text" data-dlg-field="prompt.okLabel"
                 value="${esc(okLabel)}" placeholder="Đồng ý" spellcheck="false">
        </div>
        <div class="dlg-field">
          <div class="pf-label-row">
            <label>Nhãn Cancel</label>
            ${tip(TIP.cancelLabel)}
          </div>
          <input type="text" data-dlg-field="prompt.cancelLabel"
                 value="${esc(cancelLabel)}" placeholder="Hủy" spellcheck="false">
        </div>
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — MODE CUSTOM
// ============================================================
function renderCustomMode(b) {
  const sub = getSub(b, "custom");
  const buttons = Array.isArray(sub.buttons) ? sub.buttons : [];
  const input = sub.input || { ...DIALOG_INPUT_DEFAULTS };
  const closeOnEsc = sub.closeOnEsc !== false;

  return `
    ${modeNote("Tùy chỉnh")}

    <div class="dlg-hint-box info">
      ⓘ <b>Custom</b> — N nút (1-5) + input optional.
      Kết quả: <code>{ button, index, value? }</code> hoặc <code>null</code> (ESC/timeout).
    </div>

    <div class="dlg-section">
      <div class="dlg-section-title">💬 Nội dung</div>
      ${renderCommonFields(sub, "custom")}
    </div>

    <div class="dlg-section">
      <div class="dlg-section-title">
        🎛️ Nút bấm
        ${tip(TIP.buttons)}
        <span class="dlg-title-tail">${buttons.length}/5</span>
      </div>
      ${renderCustomButtonsList(buttons)}
      <button type="button" class="add-binding-btn" data-dlg-custom-add-btn
              ${buttons.length >= 5 ? "disabled" : ""}>
        + Thêm nút
      </button>
    </div>

    <div class="dlg-section">
      <div class="dlg-section-title">✏️ Input (tùy chọn)</div>
      <label class="dlg-check-row">
        <input type="checkbox" data-dlg-field="custom.input.enabled" ${input.enabled ? "checked" : ""}>
        <span>Bật ô nhập liệu kèm dialog</span>
        ${tip(TIP.input_enabled)}
      </label>

      ${input.enabled ? `
        <div class="dlg-input-section">
          <div class="dlg-input-section-title">Cấu hình input</div>

          <div class="dlg-field">
            <div class="pf-label-row">
              <label>Placeholder</label>
              ${tip(TIP.placeholder)}
            </div>
            <input type="text" data-dlg-field="custom.input.placeholder"
                   value="${esc(input.placeholder || "")}"
                   placeholder="VD: Nhập ghi chú..." spellcheck="false">
          </div>

          <div class="dlg-field">
            <div class="pf-label-row">
              <label>Giá trị ban đầu</label>
              ${tip(TIP.initialValue)}
            </div>
            <input type="text" data-dlg-field="custom.input.initialValue"
                   value="${esc(input.initialValue || "")}"
                   placeholder="Hỗ trợ {{ }}" spellcheck="false">
          </div>

          <label class="dlg-check-row">
            <input type="checkbox" data-dlg-field="custom.input.password" ${input.password ? "checked" : ""}>
            <span>Che ký tự (password mode)</span>
            ${tip(TIP.password)}
          </label>
        </div>
      ` : ""}
    </div>

    <div class="dlg-section">
      <div class="dlg-section-title">⚙️ Hành vi</div>
      <label class="dlg-check-row">
        <input type="checkbox" data-dlg-field="custom.closeOnEsc" ${closeOnEsc ? "checked" : ""}>
        <span>Đóng bằng ESC → cancel (kết quả null)</span>
        ${tip(TIP.closeOnEsc)}
      </label>
    </div>
  `;
}

function renderCustomButtonsList(buttons) {
  if (!buttons.length) {
    return `<div class="dlg-empty-box">Chưa có nút nào. Bấm "+ Thêm nút" để bắt đầu.</div>`;
  }
  return `
    <div class="dlg-list">
      <div class="dlg-list-head button-head">
        <span>#</span>
        <span>ID ${tip("Định danh nút — dùng trong {{ dialogAction }}")}</span>
        <span>Label ${tip("Nhãn hiển thị")}</span>
        <span>Kind ${tip("Style của nút")}</span>
        <span>Value ${tip("Giá trị kèm theo (tùy chọn)")}</span>
        <span></span>
      </div>
      ${buttons.map((btn, i) => renderCustomButtonRow(btn, i, buttons.length)).join("")}
    </div>
  `;
}

function renderCustomButtonRow(btn, idx, total) {
  const id = String(btn?.id || "");
  const label = String(btn?.label || "");
  const kind = String(btn?.kind || "ok");
  const value = btn?.value != null ? String(btn.value) : "";

  const kindOpts = [
    { v: "ok", l: "OK (chính)" },
    { v: "cancel", l: "Cancel (phụ)" },
    { v: "danger", l: "Danger (đỏ)" }
  ];
  const kindHtml = kindOpts.map(o =>
    `<option value="${esc(o.v)}" ${o.v === kind ? "selected" : ""}>${esc(o.l)}</option>`
  ).join("");

  return `<div class="dlg-list-row button-row" data-dlg-custom-btn-idx="${idx}">
    <span class="dlg-row-idx">${idx + 1}</span>
    <input type="text" data-dlg-custom-btn="id" data-dlg-custom-btn-idx="${idx}"
           value="${esc(id)}" placeholder="yes" spellcheck="false">
    <input type="text" data-dlg-custom-btn="label" data-dlg-custom-btn-idx="${idx}"
           value="${esc(label)}" placeholder="Đồng ý" spellcheck="false">
    <select data-dlg-custom-btn="kind" data-dlg-custom-btn-idx="${idx}">${kindHtml}</select>
    <input type="text" data-dlg-custom-btn="value" data-dlg-custom-btn-idx="${idx}"
           value="${esc(value)}" placeholder="(rỗng)" spellcheck="false">
    <div class="dlg-row-actions">
      <button type="button" class="dlg-icon-btn" data-dlg-custom-btn-up data-dlg-custom-btn-idx="${idx}"
              title="Lên" ${idx === 0 ? "disabled" : ""}>▲</button>
      <button type="button" class="dlg-icon-btn" data-dlg-custom-btn-down data-dlg-custom-btn-idx="${idx}"
              title="Xuống" ${idx === total - 1 ? "disabled" : ""}>▼</button>
      <button type="button" class="dlg-icon-btn danger" data-dlg-custom-btn-del
              data-dlg-custom-btn-idx="${idx}" title="Xóa">🗑</button>
    </div>
  </div>`;
}

// ============================================================
// RENDER — SHARED SECTION
// ============================================================
function renderSharedSection(b, mode) {
  const shared = getShared(b);
  const timeout = shared.timeout;
  const modeInfo = getModeInfo(mode);

  const showAsAction = mode === "custom";

  const warning = (modeInfo.blocking && timeout === 0)
    ? `<div class="dlg-hint-box warn">
         ⚠ <b>Timeout = 0</b> — dialog sẽ chờ user vô hạn.
         Nếu user không tương tác, flow sẽ treo. Khuyến nghị set 60000ms hoặc hơn.
       </div>`
    : "";

  const surfaceOpts = DIALOG_SURFACES.map(s =>
    `<option value="${esc(s.value)}" ${s.value === shared.surface ? "selected" : ""}>${esc(s.label)}</option>`
  ).join("");

  return `
    <div class="dlg-section">
      <div class="dlg-section-title">⚙️ Cấu hình chung</div>

      ${warning}

      <div class="dlg-grid-2">
        <div class="dlg-field">
          <div class="pf-label-row">
            <label>Surface</label>
            ${tip(TIP.surface)}
          </div>
          <select data-dlg-shared="surface">${surfaceOpts}</select>
        </div>

        <div class="dlg-field">
          <div class="pf-label-row">
            <label>Timeout (ms)</label>
            ${tip(TIP.timeout)}
          </div>
          <input type="number" data-dlg-shared="timeout"
                 value="${timeout}" min="0" step="1000" placeholder="60000">
        </div>
      </div>

      <div class="dlg-grid-2">
        <div class="dlg-field">
          <div class="pf-label-row">
            <label>Biến kết quả (as)</label>
            ${tip(TIP.as)}
          </div>
          <input type="text" data-dlg-shared="as"
                 value="${esc(shared.as)}"
                 placeholder="dialogResult" spellcheck="false">
        </div>

        <div class="dlg-field">
          <div class="pf-label-row">
            <label>Biến action (asAction)</label>
            ${tip(TIP.asAction)}
          </div>
          <input type="text" data-dlg-shared="asAction"
                 value="${esc(shared.asAction)}"
                 placeholder="dialogAction" spellcheck="false"
                 ${showAsAction ? "" : 'style="opacity:.5"'} >
        </div>
      </div>

      <div class="dlg-field">
        <div class="pf-label-row">
          <label>Giá trị mặc định khi timeout</label>
          ${tip(TIP.defaultValue)}
        </div>
        <input type="text" data-dlg-shared="defaultValue"
               value="${esc(stringifyDefaultValue(shared.defaultValue))}"
               placeholder="(rỗng = null)" spellcheck="false">
        <div class="dlg-hint">
          Nhập: số, chuỗi, <code>true</code>, <code>false</code>, <code>null</code> — tự parse kiểu.
        </div>
      </div>
    </div>
  `;
}

// ============================================================
// RENDER — PREVIEW
// ============================================================
function renderPreview(b, mode) {
  const info = getModeInfo(mode);
  const sub = getSub(b, mode);
  const shared = getShared(b);
  const chips = [];

  // Mode chip
  chips.push(`<span class="dlg-chip blue">${info.icon} ${esc(info.label)}</span>`);

  // Blocking chip
  if (info.blocking) {
    chips.push(`<span class="dlg-chip red">⛔ Blocking</span>`);
  } else {
    chips.push(`<span class="dlg-chip green">⚡ Non-blocking</span>`);
  }

  // Mode-specific chips
  if (mode === "notify") {
    const kindMeta = getNotifyKindMeta(sub.kind);
    chips.push(`<span class="dlg-chip gray">${kindMeta.icon} ${esc(kindMeta.label)}</span>`);
    const dur = Number(sub.duration) || 0;
    chips.push(`<span class="dlg-chip ${dur === 0 ? "amber" : "gray"}">⏱ ${dur === 0 ? "persistent" : dur + "ms"}</span>`);
    const n = Array.isArray(sub.actions) ? sub.actions.length : 0;
    if (n > 0) chips.push(`<span class="dlg-chip purple">${n} action${n !== 1 ? "s" : ""}</span>`);
  } else if (mode === "confirm") {
    const okKind = sub.okKind === "danger" ? "danger" : "ok";
    if (okKind === "danger") chips.push(`<span class="dlg-chip red">OK = danger</span>`);
    chips.push(`<span class="dlg-chip gray">${esc(sub.okLabel || "Đồng ý")} / ${esc(sub.cancelLabel || "Hủy")}</span>`);
  } else if (mode === "prompt") {
    if (sub.password) chips.push(`<span class="dlg-chip amber">🔒 Password</span>`);
  } else if (mode === "custom") {
    const n = Array.isArray(sub.buttons) ? sub.buttons.length : 0;
    chips.push(`<span class="dlg-chip purple">${n} nút</span>`);
    if (sub.input?.enabled) chips.push(`<span class="dlg-chip amber">+ input</span>`);
    if (sub.closeOnEsc === false) chips.push(`<span class="dlg-chip gray">No ESC</span>`);
  }

  // Message preview
  const msg = String(sub.message || "").slice(0, 50);
  if (msg) chips.push(`<span class="dlg-chip gray">"${esc(msg)}${msg.length >= 50 ? "…" : ""}"</span>`);

  // Timeout chip
  if (info.blocking) {
    const t = shared.timeout;
    const tStr = t === 0 ? "∞" : (t >= 1000 ? `${(t / 1000).toFixed(1)}s` : `${t}ms`);
    chips.push(`<span class="dlg-chip ${t === 0 ? "amber" : "gray"}">⏱ ${tStr}</span>`);
  }

  const jsonPreview = buildPreviewJSON(b, mode);

  return `<div class="dlg-section">
    <div class="dlg-section-title">👁 Preview ${tip(TIP.preview)}</div>
    <div class="dlg-preview">
      <div class="dlg-preview-label">Tóm tắt</div>
      <div class="dlg-preview-summary">${chips.join("")}</div>
      <div class="dlg-preview-label">JSON sẽ lưu</div>
      <div class="dlg-preview-code">${esc(jsonPreview)}</div>
    </div>
  </div>`;
}

function buildPreviewJSON(b, mode) {
  const p = b.params || {};
  const obj = { type: "dialog", mode };

  // Shared
  if (p.surface !== undefined) obj.surface = p.surface;
  if (p.timeout !== undefined) obj.timeout = p.timeout;
  if (p.as !== undefined) obj.as = p.as;
  if (p.asAction !== undefined) obj.asAction = p.asAction;
  if (p.defaultValue !== undefined) obj.defaultValue = p.defaultValue;

  // Current mode sub-object
  const sub = p[mode];
  if (sub && typeof sub === "object" && !Array.isArray(sub)) {
    try { obj[mode] = JSON.parse(JSON.stringify(sub)); }
    catch { obj[mode] = {}; }
  }

  // Advanced fields
  for (const f of ADVANCED_FIELDS) {
    const v = p[f.key];
    if (v !== undefined && v !== "" && v !== 0 && v !== false) obj[f.key] = v;
  }

  try { return JSON.stringify(obj, null, 2); }
  catch { return "(lỗi serialize)"; }
}

// ============================================================
// RENDER — ADVANCED
// ============================================================
function renderAdvancedSection(b) {
  const fieldsHtml = ADVANCED_FIELDS.map(f => {
    const val = getNested(b.params, f.key);
    const req = f.required ? `<span style="color:var(--accent-red)">*</span>` : "";
    const tipText = f.hint ? esc(f.hint) : "";
    const tipEl = tipText ? `<span class="pf-tip" data-tip="${tipText}">?</span>` : "";
    let input;
    if (f.type === "checkbox") {
      input = `<input type="checkbox" data-dlg-adv="${esc(f.key)}" ${val ? "checked" : ""}>`;
    } else if (f.type === "number") {
      input = `<input type="number" data-dlg-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    } else {
      input = `<input type="text" data-dlg-adv="${esc(f.key)}" value="${esc(val ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
    }
    return `<div class="dlg-field">
      <div class="pf-label-row"><label>${esc(f.label)}</label>${req}${tipEl}</div>
      ${input}
    </div>`;
  }).join("");

  return `<div class="dlg-section">
    <div class="dlg-section-title">⚙️ Nâng cao</div>
    ${fieldsHtml}
  </div>`;
}

// ============================================================
// BIND — MAIN
// ============================================================
function bindDialogPanel(b, ctx) {
  const root = $("pdFields");
  if (!root || !b || !ctx) return;

  bindModeSelector(root, b, ctx);

  const mode = getMode(b);
  if (mode === "notify")       bindNotifyMode(root, b, ctx);
  else if (mode === "alert")   bindAlertMode(root, b, ctx);
  else if (mode === "confirm") bindConfirmMode(root, b, ctx);
  else if (mode === "prompt")  bindPromptMode(root, b, ctx);
  else if (mode === "custom")  bindCustomMode(root, b, ctx);

  bindSharedSection(root, b, ctx);
  bindAdvanced(root, b, ctx);
}

// ============================================================
// BIND — MODE SELECTOR
// ============================================================
function bindModeSelector(root, b, ctx) {
  root.querySelectorAll("[data-dlg-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.dlgMode;
      if (getMode(b) === newMode) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      ensureSubObject(b, newMode);
      b.params.mode = newMode;
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ============================================================
// BIND — GENERIC FIELD (dotted path)
// ============================================================
function bindDottedField(root, b, ctx, attrName, onCommit) {
  root.querySelectorAll(`[data-dlg-field]`).forEach(el => {
    const path = el.dataset.dlgField;
    if (!path) return;

    const commit = () => {
      let v;
      if (el.type === "checkbox") v = el.checked;
      else if (el.type === "number") {
        v = el.value === "" ? 0 : Number(el.value);
        if (!Number.isFinite(v) || v < 0) v = 0;
      } else v = el.value;

      const cur = getNested(b.params, path);
      if (cur === v) return;
      setNested(b.params, path, v);

      // Special: re-render on checkbox toggle (input.enabled, closeOnEsc)
      if (el.type === "checkbox") {
        const reRender = /\.(enabled|closeOnEsc|password)$/.test(path) && path.startsWith("custom.");
        if (reRender && typeof ctx.renderPanel === "function") {
          ctx.renderPanel();
          return;
        }
      }

      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
      if (typeof onCommit === "function") onCommit(path, v);
    };

    if (el.type === "checkbox" || el.tagName === "SELECT") {
      el.addEventListener("change", commit);
    } else if (el.tagName === "TEXTAREA") {
      el.addEventListener("input", () => {
        setNested(b.params, path, el.value);
      });
      el.addEventListener("blur", () => {
        setNested(b.params, path, el.value);
        if (typeof ctx.renderTable === "function") ctx.renderTable();
        refreshPreview(root, b, ctx);
      });
    } else {
      el.addEventListener("blur", commit);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); el.blur(); }
      });
    }
  });
}

// ============================================================
// BIND — MODE NOTIFY
// ============================================================
function bindNotifyMode(root, b, ctx) {
  const sub = getSub(b, "notify");

  // Kind picker
  root.querySelectorAll("[data-dlg-notify-kind]").forEach(btn => {
    btn.addEventListener("click", () => {
      const k = btn.dataset.dlgNotifyKind;
      if (sub.kind === k) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      sub.kind = k;

      // In-place update active
      root.querySelectorAll("[data-dlg-notify-kind]").forEach(x => {
        x.classList.toggle("active", x.dataset.dlgNotifyKind === k);
      });

      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    });
  });

  // Fields (title, message, icon, duration)
  bindDottedField(root, b, ctx, "dlgField");

  // Add action
  const addBtn = root.querySelector("[data-dlg-notify-add-action]");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      if (sub.actions.length >= 5) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      sub.actions.push({ label: "Đồng ý", kind: "ok", value: "" });
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  }

  // Action row fields
  root.querySelectorAll("[data-dlg-notify-action]").forEach(el => {
    const field = el.dataset.dlgNotifyAction;
    const idx = parseInt(el.dataset.dlgNotifyActionIdx, 10);
    const commit = () => {
      if (!sub.actions[idx]) return;
      let v = el.value;
      if (sub.actions[idx][field] === v) return;
      sub.actions[idx][field] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    if (el.tagName === "SELECT") el.addEventListener("change", commit);
    else {
      el.addEventListener("blur", commit);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); el.blur(); }
      });
    }
  });

  // Delete action
  root.querySelectorAll("[data-dlg-notify-action-del]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.dlgNotifyActionIdx, 10);
      if (!sub.actions[idx]) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      sub.actions.splice(idx, 1);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ============================================================
// BIND — MODE ALERT
// ============================================================
function bindAlertMode(root, b, ctx) {
  bindDottedField(root, b, ctx, "dlgField");
}

// ============================================================
// BIND — MODE CONFIRM
// ============================================================
function bindConfirmMode(root, b, ctx) {
  const sub = getSub(b, "confirm");

  bindDottedField(root, b, ctx, "dlgField");

  // okKind picker
  root.querySelectorAll("[data-dlg-confirm-okkind]").forEach(btn => {
    btn.addEventListener("click", () => {
      const k = btn.dataset.dlgConfirmOkkind;
      if (sub.okKind === k) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      sub.okKind = k;

      root.querySelectorAll("[data-dlg-confirm-okkind]").forEach(x => {
        x.classList.toggle("active", x.dataset.dlgConfirmOkkind === k);
      });

      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    });
  });
}

// ============================================================
// BIND — MODE PROMPT
// ============================================================
function bindPromptMode(root, b, ctx) {
  bindDottedField(root, b, ctx, "dlgField");
}

// ============================================================
// BIND — MODE CUSTOM
// ============================================================
function bindCustomMode(root, b, ctx) {
  const sub = getSub(b, "custom");

  bindDottedField(root, b, ctx, "dlgField");

  // Add button
  const addBtn = root.querySelector("[data-dlg-custom-add-btn]");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      if (sub.buttons.length >= 5) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      sub.buttons.push(createDialogButton({
        id: `btn${sub.buttons.length + 1}`,
        label: "OK",
        kind: sub.buttons.length === 0 ? "ok" : "cancel",
        value: ""
      }));
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  }

  // Row fields
  root.querySelectorAll("[data-dlg-custom-btn]").forEach(el => {
    const field = el.dataset.dlgCustomBtn;
    const idx = parseInt(el.dataset.dlgCustomBtnIdx, 10);
    const commit = () => {
      if (!sub.buttons[idx]) return;
      const v = el.value;
      if (sub.buttons[idx][field] === v) return;
      sub.buttons[idx][field] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    if (el.tagName === "SELECT") el.addEventListener("change", commit);
    else {
      el.addEventListener("blur", commit);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); el.blur(); }
      });
    }
  });

  // Row delete
  root.querySelectorAll("[data-dlg-custom-btn-del]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.dlgCustomBtnIdx, 10);
      if (!sub.buttons[idx]) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      sub.buttons.splice(idx, 1);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Row up
  root.querySelectorAll("[data-dlg-custom-btn-up]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.dlgCustomBtnIdx, 10);
      if (idx <= 0 || !sub.buttons[idx]) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [sub.buttons[idx - 1], sub.buttons[idx]] = [sub.buttons[idx], sub.buttons[idx - 1]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Row down
  root.querySelectorAll("[data-dlg-custom-btn-down]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.dlgCustomBtnIdx, 10);
      if (idx >= sub.buttons.length - 1 || !sub.buttons[idx]) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      [sub.buttons[idx], sub.buttons[idx + 1]] = [sub.buttons[idx + 1], sub.buttons[idx]];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ============================================================
// BIND — SHARED SECTION
// ============================================================
function bindSharedSection(root, b, ctx) {
  root.querySelectorAll("[data-dlg-shared]").forEach(el => {
    const key = el.dataset.dlgShared;
    const commit = () => {
      let v;
      if (el.type === "number") {
        v = el.value === "" ? 0 : Number(el.value);
        if (!Number.isFinite(v) || v < 0) v = 0;
      } else if (key === "defaultValue") {
        v = normalizeDefaultValueInput(el.value);
      } else {
        v = el.value;
      }
      if (b.params[key] === v) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      b.params[key] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();

      // Re-render khi timeout đổi để update warning + preview
      if (key === "timeout" && typeof ctx.renderPanel === "function") {
        ctx.renderPanel();
        return;
      }
      refreshPreview(root, b, ctx);
    };

    if (el.tagName === "SELECT") el.addEventListener("change", commit);
    else {
      el.addEventListener("blur", commit);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); el.blur(); }
      });
    }
  });
}

// ============================================================
// BIND — ADVANCED
// ============================================================
function bindAdvanced(root, b, ctx) {
  root.querySelectorAll("[data-dlg-adv]").forEach(el => {
    const key = el.dataset.dlgAdv;
    const f = ADVANCED_FIELDS.find(x => x.key === key);
    if (!f) return;
    const commit = () => {
      let v;
      if (f.type === "checkbox") v = el.checked;
      else if (f.type === "number") v = el.value === "" ? 0 : Number(el.value);
      else v = el.value;
      const cur = getNested(b.params, key);
      if (cur === v) return;
      setNested(b.params, key, v);
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    };
    if (f.type === "checkbox") el.addEventListener("change", commit);
    else {
      el.addEventListener("blur", commit);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); el.blur(); }
      });
    }
  });
}

// ============================================================
// REFRESH — preview partial
// ============================================================
function refreshPreview(root, b, ctx) {
  const preview = root.querySelector(".dlg-preview");
  if (!preview) return;
  const mode = getMode(b);
  const codeEl = preview.querySelector(".dlg-preview-code");
  const summaryEl = preview.querySelector(".dlg-preview-summary");

  if (codeEl) codeEl.textContent = buildPreviewJSON(b, mode);
  if (summaryEl) {
    // Re-render summary by re-running renderPreview — extract inner summary
    const tmp = document.createElement("div");
    tmp.innerHTML = renderPreview(b, mode);
    const newSummary = tmp.querySelector(".dlg-preview-summary");
    if (newSummary) summaryEl.innerHTML = newSummary.innerHTML;
  }
}

// ============================================================
// REGISTER PANEL
// ============================================================
registerPanel("dialog", {
  render: (b, ctx) => renderDialogPanel(b, ctx),
  bind:   (b, ctx) => bindDialogPanel(b, ctx)
});