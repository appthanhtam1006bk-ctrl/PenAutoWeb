// ============================================================
// PenAutoWeb — Panel: wait (master)
// ⭐ v3.13: Gộp 4 mode (element / nav / net / any) vào 1 master
//           Thay thế waitFor + waitNav + waitNet + waitAny
//           Kế thừa UI waitAny v3.12 (mode="any")
// ============================================================

import { registerPanel } from "../panelRegistry.js";
import { injectCss } from "./_injectCss.js";
import "./_baseCss.js";

import {
  WAIT_MODES,
  WAIT_ELEMENT_STATES,
  WAIT_NAV_STATES,
  WAIT_NET_METHODS,
  WAIT_STRATEGY_TYPES
} from "../blockDefs.js";

// ============================================================
// TOOLTIP CONTENT
// ============================================================
const TIP = {
  // ─── Mode selector ─────────────────────────────────────────
  mode_selector: "Chọn loại điều kiện cần chờ:\n\n• Phần tử      — Chờ element xuất hiện\n• Tải trang    — Chờ page load xong\n• API          — Chờ request HTTP\n• Nhiều selector — Chờ 1 trong N selector\n\nUI sẽ thay đổi theo mode đã chọn.",

  // ─── Shared ────────────────────────────────────────────────
  timeout: "Thời gian đợi tối đa (ms).\n\n• 0  → không đợi (kiểm tra ngay lập tức)\n• >0 → đợi đến khi điều kiện thỏa hoặc hết timeout\n\nVD: 5000 = đợi tối đa 5 giây",

  preview: "Xem cấu hình hiện tại + kết quả runtime.\n\n• Cấu hình — tóm tắt các field chính\n• Runtime — chỉ hiện khi flow đã chạy (có runtime value)",

  // ─── Mode element ──────────────────────────────────────────
  element_selector: "Selector của element cần chờ.\n\nHỗ trợ:\n  • CSS:   #submit, .btn, input[name=x]\n  • XPath: //a, //*[@id=\"main\"]\n  • text= : text=Đăng nhập\n  • aria= : aria=Submit\n\nVD: #login-form  hoặc  //button[@type='submit']",

  element_index: "Vị trí phần tử khi selector khớp nhiều element.\n\n• 1 = đầu tiên (mặc định)\n• 2 = thứ hai\n• ...\n\nVD: selector .btn khớp 5 nút → index=2 lấy nút thứ 2.",

  element_state: "Trạng thái cần chờ:\n\n• Hiển thị       — Element tồn tại + visible\n• Trong DOM      — Element tồn tại (dù ẩn)\n• Ẩn             — Element ẩn hoặc không visible\n• Mất khỏi DOM   — Element không còn trong DOM\n\nVD: Chờ loading spinner biến mất → state=hidden",

  // ─── Mode nav ──────────────────────────────────────────────
  nav_waitUntil: "Trạng thái page cần chờ:\n\n• load             — Chờ load event (đầy đủ resource)\n• domcontentloaded — Chờ DOM sẵn sàng (nhanh hơn)\n• networkidle      — Chờ network im lặng (chậm nhất)\n\nVD: Sau navigate → dùng 'load' cho chắc.",

  // ─── Mode net ──────────────────────────────────────────────
  net_urlPattern: "Pattern URL của request cần chờ.\n\nHỗ trợ regex:\n  • api/users         → match URL chứa \"api/users\"\n  • api/users/\\d+     → match /api/users/123\n  • ^https://.*\\.json$ → match URL JSON\n\nVD: api/orders  hoặc  /products/\\d+/reviews",

  net_method: "Phương thức HTTP của request.\n\n• any    — Không quan tâm (mặc định)\n• GET    — Chờ request đọc\n• POST   — Chờ request tạo\n• PUT    — Chờ request cập nhật\n• DELETE — Chờ request xóa\n• PATCH  — Chờ request sửa một phần",

  net_statusCode: "Pattern status code (regex).\n\n• Để trống      — Bất kỳ status\n• 200           — Chỉ status 200\n• 2\\d\\d         — Status 2xx (thành công)\n• (200|201|204) — Một trong các status này\n• 4\\d\\d         — Status 4xx (lỗi client)\n\nVD: 2\\d\\d  hoặc  200",

  // ─── Mode any (từ v3.12) ───────────────────────────────────
  any_overview: "Chờ 1 trong N selector xuất hiện.\n\n• Poll các selector song song mỗi `interval` ms\n• Trả về selector ĐẦU TIÊN match\n• Lưu selector vào biến `as` + label vào biến `asLabel`\n\nUse case: UI động (login v1/v2, error page, loading…)",

  any_selector: "Selector cần kiểm tra.\n\nHỗ trợ:\n  • CSS:   #submit, .btn, input[name=x]\n  • XPath: //a, //*[@id=\"main\"]\n  • text= : text=Đăng nhập\n  • aria= : aria=Submit\n\nVD: /html/body/a  hoặc  #login-v2",

  any_label: "Nhãn hiển thị (tùy chọn).\n\nDùng để:\n  • Hiển thị đẹp hơn trong log\n  • So sánh trong if/elseif: {{ $label === \"New UI\" }}\n\nVD: Primary, Legacy, Error, Login v2",

  any_priority: "Số ưu tiên — chỉ có tác dụng khi strategy = \"Ưu tiên\".\n\nSố NHỎ hơn = ưu tiên cao hơn.\nVD: 1 (cao), 2, 3 (thấp)\n\nKhi strategy = \"Đầu tiên\": priority bị bỏ qua.",

  any_interval: "Khoảng nghỉ giữa các lần kiểm tra (ms).\n\n• Nhỏ (50-100ms) → phản hồi nhanh, tốn CPU\n• Lớn (200-500ms) → nhẹ hơn, chậm hơn\n\nMặc định: 150ms. Min: 50ms.",

  any_requireVisible: "Yêu cầu element phải VISIBLE.\n\n• BẬT  → cần cả có trong DOM + hiển thị\n         (bỏ qua display:none, visibility:hidden,\n          opacity:0, kích thước 0×0)\n• TẮT  → chỉ cần có trong DOM (dù ẩn)",

  any_strategy: "Thứ tự kiểm tra các selector.\n\n• Đầu tiên — Theo thứ tự trong bảng (trên→dưới)\n               Selector #1 được check trước\n\n• Ưu tiên  — Sắp xếp theo priority (số nhỏ trước)\n              Dùng khi cần thứ tự check khác\n              thứ tự hiển thị",

  any_as: "Biến lưu SELECTOR match.\n\n• Nếu match → giá trị = string selector\n• Nếu timeout → null (hoặc defaultValue)\n\nDùng trong if/elseif:\n  {{ matched === \"#login-v2\" }}",

  any_asLabel: "Biến lưu LABEL của selector match.\n\n• Nếu match → giá trị = label (đã nhập)\n• Nếu timeout → null\n\nRất tiện khi so sánh UI variants:\n  {{ matchedLabel === \"New UI\" }}",

  any_defaultValue: "Giá trị thay thế khi TIMEOUT (không selector nào match).\n\n• Để trống → biến = null\n• Có giá trị → biến = giá trị này\n\nHỗ trợ: \"none\", \"fallback\", 0, false",

  // ─── Actions bar / buttons ─────────────────────────────────
  actions_add: "Thêm 1 selector mới vào bảng (chỉ dùng cho mode Nhiều selector).",
  actions_clear: "Xóa tất cả selector trong bảng (chỉ dùng cho mode Nhiều selector).",

  preview_test: "Chạy thử wait với tab đích hiện tại.\n\n⚠️ Đây là test nhanh — không lưu log.\nĐể test thật, dùng nút ▶ Bắt đầu (F9) trên toolbar.",

  preview_copy: "Copy cấu hình wait hiện tại dưới dạng JSON.\n\nDùng để:\n  • Debug scenario JSON\n  • Paste sang IDE/Editor tab\n  • Chia sẻ với người khác"
};

// ============================================================
// CSS INJECTION — Panel wait
// ============================================================
const WAIT_CSS = `
.wait-actions-bar {
  display: flex;
  gap: 6px;
  padding: 10px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px;
  margin-bottom: 12px;
  flex-wrap: wrap;
  align-items: center;
}
.wait-action-btn {
  font: inherit;
  font-size: 11.5px;
  padding: 6px 12px;
  border-radius: 5px;
  border: 1px solid var(--border-2);
  background: var(--bg-elevated);
  color: var(--text-1);
  cursor: pointer;
  transition: background .12s, border-color .12s;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
}
.wait-action-btn:hover { background: var(--bg-hover); }
.wait-action-btn.primary {
  background: var(--accent-blue-d);
  border-color: #1d4ed8;
  color: #fff;
  font-weight: 600;
}
.wait-action-btn.primary:hover { background: #1d4ed8; }
.wait-action-btn.danger { color: var(--accent-red); }
.wait-action-btn.danger:hover {
  background: #7f1d1d;
  color: #fff;
  border-color: #991b1b;
}
.wait-action-btn:disabled { opacity: .4; cursor: not-allowed; }
.wait-count {
  margin-left: auto;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  color: var(--text-4);
}

.wait-mode-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  padding: 6px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px;
  margin-bottom: 12px;
}
.wait-mode-btn {
  font: inherit;
  padding: 10px 6px;
  border-radius: 5px;
  border: 1px solid var(--border-1);
  background: var(--bg-panel);
  color: var(--text-2);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  transition: background .12s, border-color .12s, color .12s;
  user-select: none;
  min-width: 0;
  text-align: center;
}
.wait-mode-btn:hover {
  background: var(--bg-elevated);
  border-color: var(--border-2);
  color: var(--text-1);
}
.wait-mode-btn.active {
  background: #1e3a5f;
  border-color: var(--accent-blue-d);
  color: var(--accent-blue);
  font-weight: 600;
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.wait-mode-btn-icon { font-size: 18px; line-height: 1; }
.wait-mode-btn-label { font-size: 11px; font-weight: 600; white-space: nowrap; }
.wait-mode-btn-desc { font-size: 10px; color: var(--text-4); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.wait-mode-btn.active .wait-mode-btn-desc { color: #93c5fd; }

.wait-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px 12px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 6px;
  margin-bottom: 12px;
}
.wait-section:last-child { margin-bottom: 0; }
.wait-section-title {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: .05em;
  color: var(--text-3);
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border-1);
  display: flex;
  align-items: center;
  gap: 6px;
}
.wait-section-title .wait-title-tail {
  margin-left: auto;
  font-size: 10px;
  color: var(--text-4);
  font-weight: 400;
  text-transform: none;
  letter-spacing: 0;
  font-family: ui-monospace, monospace;
}

.wait-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.wait-field .pf-label-row {
  display: flex;
  align-items: center;
  gap: 5px;
}
.wait-field .pf-label-row label {
  font-size: 11.5px;
  color: var(--text-2);
  font-weight: 600;
}
.wait-field .wait-hint {
  font-size: 10.5px;
  color: var(--text-4);
  line-height: 1.45;
  font-style: italic;
}
.wait-field input[type=text],
.wait-field input[type=number],
.wait-field select {
  font: inherit;
  font-size: 12px;
  padding: 6px 9px;
  border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input);
  color: var(--text-1);
  width: 100%;
  outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.wait-field input:focus,
.wait-field select:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.wait-field input::placeholder {
  color: var(--text-4);
  font-style: italic;
}

.wait-options-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.wait-check-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 0;
  cursor: pointer;
  user-select: none;
  font-size: 12px;
  color: var(--text-2);
}
.wait-check-row input[type=checkbox] {
  width: 15px;
  height: 15px;
  accent-color: var(--accent-blue-d);
  cursor: pointer;
  flex-shrink: 0;
}
.wait-check-row .wait-check-hint {
  font-size: 10.5px;
  color: var(--text-4);
  font-style: italic;
  margin-left: 4px;
}

/* ---- Selector table (mode=any) ---- */
.wait-selector-table {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.wait-selector-head {
  display: grid;
  grid-template-columns: 22px minmax(0, 1.4fr) minmax(0, 1fr) 70px auto;
  gap: 6px;
  padding: 4px 8px;
  font-size: 10px;
  font-weight: 700;
  color: var(--text-4);
  text-transform: uppercase;
  letter-spacing: .05em;
  align-items: center;
}
.wait-selector-head span:nth-child(4) { text-align: center; }
.wait-selector-head .pf-tip { text-transform: none; letter-spacing: 0; }
.wait-selector-row {
  display: grid;
  grid-template-columns: 22px minmax(0, 1.4fr) minmax(0, 1fr) 70px auto;
  gap: 6px;
  align-items: center;
  padding: 6px 8px;
  background: var(--bg-panel);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  transition: border-color .12s, background .12s;
}
.wait-selector-row:hover {
  border-color: var(--border-2);
  background: var(--bg-elevated);
}
.wait-selector-idx {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--accent-blue-d);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  flex-shrink: 0;
  font-family: ui-monospace, monospace;
}
.wait-selector-row.prio-first .wait-selector-idx {
  background: var(--accent-purple-d);
}
.wait-selector-row input[type=text],
.wait-selector-row input[type=number] {
  font: 11.5px ui-monospace, monospace;
  padding: 5px 7px;
  border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-input);
  color: var(--text-1);
  width: 100%;
  min-width: 0;
  outline: none;
  transition: border-color .12s, box-shadow .12s;
}
.wait-selector-row input[type=text]:focus,
.wait-selector-row input[type=number]:focus {
  border-color: var(--accent-blue-d);
  box-shadow: 0 0 0 2px rgba(96,165,250,.2);
}
.wait-selector-row input[type=number] { text-align: center; }
.wait-selector-row input::placeholder { color: var(--text-4); font-style: italic; }

.wait-row-actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}
.wait-icon-btn {
  background: transparent;
  border: none;
  color: var(--text-3);
  cursor: pointer;
  padding: 3px 6px;
  border-radius: 3px;
  font-size: 12px;
  line-height: 1;
  transition: background .12s, color .12s;
}
.wait-icon-btn:hover { background: var(--bg-hover); color: var(--text-1); }
.wait-icon-btn:disabled { opacity: .3; cursor: not-allowed; }
.wait-icon-btn.danger:hover { background: #7f1d1d; color: #fff; }

/* ---- Strategy picker ---- */
.wait-strategy-picker {
  display: flex;
  gap: 6px;
}
.wait-strategy-btn {
  font: inherit;
  font-size: 11.5px;
  padding: 8px 12px;
  border-radius: 5px;
  border: 1px solid var(--border-1);
  background: var(--bg-panel);
  color: var(--text-2);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  flex: 1;
  text-align: left;
  transition: background .12s, border-color .12s, color .12s;
  user-select: none;
  min-width: 0;
}
.wait-strategy-btn:hover {
  background: var(--bg-elevated);
  border-color: var(--border-2);
  color: var(--text-1);
}
.wait-strategy-btn.active {
  background: #1e3a5f;
  border-color: var(--accent-blue-d);
  color: var(--accent-blue);
  font-weight: 600;
  box-shadow: 0 0 0 1px var(--accent-blue-d);
}
.wait-strategy-btn .wait-strat-label {
  font-size: 12px;
  font-weight: 600;
}
.wait-strategy-btn .wait-strat-desc {
  font-size: 10.5px;
  color: var(--text-4);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}
.wait-strategy-btn.active .wait-strat-desc { color: #93c5fd; }

/* ---- Preview ---- */
.wait-preview {
  padding: 10px 12px;
  background: var(--bg-code);
  border: 1px solid var(--border-1);
  border-radius: 5px;
  font-family: ui-monospace, monospace;
  font-size: 11.5px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.wait-preview-label {
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: .05em;
  color: var(--text-4);
}
.wait-preview-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
  font-size: 11.5px;
}
.wait-preview-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 3px;
  font-weight: 600;
}
.wait-preview-chip.chip-blue {
  background: #1e3a5f;
  color: #93c5fd;
  border: 1px solid #1e40af;
}
.wait-preview-chip.chip-purple {
  background: #312e81;
  color: #c7d2fe;
  border: 1px solid #4338ca;
}
.wait-preview-chip.chip-green {
  background: #064e3b;
  color: #a7f3d0;
  border: 1px solid #059669;
}
.wait-preview-chip.chip-amber {
  background: #422006;
  color: #fbbf24;
  border: 1px solid #92400e;
}
.wait-preview-chip.chip-gray {
  background: var(--bg-elevated);
  color: var(--text-3);
  border: 1px solid var(--border-2);
}
.wait-preview-list {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 6px 8px;
  background: var(--bg-app);
  border-radius: 3px;
  border: 1px solid var(--border-1);
  max-height: 200px;
  overflow-y: auto;
}
.wait-preview-list-empty {
  color: var(--text-4);
  font-style: italic;
  text-align: center;
  padding: 8px;
}
.wait-preview-item {
  display: grid;
  grid-template-columns: 22px 1fr auto;
  gap: 8px;
  align-items: center;
  padding: 3px 4px;
  font-size: 11px;
}
.wait-preview-item-idx {
  color: var(--text-4);
  text-align: right;
  font-weight: 600;
}
.wait-preview-item-sel {
  color: var(--accent-blue);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
}
.wait-preview-item-label {
  color: var(--text-4);
  font-size: 10.5px;
  padding-left: 6px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 120px;
  font-style: italic;
}
.wait-preview-result {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 4px;
  font-family: ui-monospace, monospace;
  font-size: 12px;
  font-weight: 600;
}
.wait-preview-result.ok {
  background: #052e16;
  color: #bbf7d0;
  border: 1px solid #166534;
}
.wait-preview-result.null {
  background: var(--bg-app);
  color: var(--text-3);
  border: 1px solid var(--border-1);
  font-weight: 400;
  font-style: italic;
}
.wait-preview-result .wait-pr-icon { font-size: 14px; flex-shrink: 0; }
.wait-preview-result .wait-pr-text {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.wait-preview-actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.wait-preview-btn {
  font: inherit;
  font-size: 11px;
  padding: 4px 10px;
  border-radius: 4px;
  border: 1px solid var(--border-2);
  background: var(--bg-elevated);
  color: var(--text-2);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.wait-preview-btn:hover { background: var(--bg-hover); color: var(--text-1); }
.wait-preview-btn.primary {
  background: var(--accent-green-d);
  border-color: #15803d;
  color: #fff;
  font-weight: 600;
}
.wait-preview-btn.primary:hover { background: #15803d; }

/* ---- Nav preview (info box) ---- */
.wait-info-box {
  padding: 8px 10px;
  background: var(--bg-app);
  border: 1px solid var(--border-1);
  border-radius: 4px;
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.5;
}
.wait-info-box strong { color: var(--text-2); }
.wait-info-box code {
  background: var(--bg-code);
  padding: 1px 5px;
  border-radius: 3px;
  font-family: ui-monospace, monospace;
  color: var(--accent-blue);
  font-size: 11px;
}

@media (max-width: 1000px) {
  .wait-mode-grid { grid-template-columns: repeat(2, 1fr); }
  .wait-options-grid { grid-template-columns: 1fr; }
  .wait-selector-head,
  .wait-selector-row {
    grid-template-columns: 22px 1fr auto;
    grid-template-areas:
      "idx sel act"
      "idx lbl act"
      "idx pri act";
    gap: 4px;
  }
  .wait-selector-head { display: none; }
  .wait-selector-idx { grid-area: idx; align-self: start; margin-top: 4px; }
  .wait-selector-row input[data-wait-field="selector"] { grid-area: sel; }
  .wait-selector-row input[data-wait-field="label"] { grid-area: lbl; }
  .wait-selector-row input[data-wait-field="priority"] { grid-area: pri; }
  .wait-row-actions { grid-area: act; align-self: start; margin-top: 4px; }
}
`;

injectCss("paw-panel-wait", WAIT_CSS);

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
  return ["element", "nav", "net", "any"].includes(m) ? m : "element";
}

function getTimeout(b) {
  const n = Number(b.params?.timeout);
  return Number.isFinite(n) && n >= 0 ? n : (getMode(b) === "nav" ? 30000 : 10000);
}

function getIndex(b) {
  const n = Number(b.params?.index);
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

function getElementState(b) {
  const s = b.params?.state;
  return WAIT_ELEMENT_STATES.some(x => x.value === s) ? s : "visible";
}

function getNavWaitUntil(b) {
  const w = b.params?.waitUntil;
  return WAIT_NAV_STATES.some(x => x.value === w) ? w : "load";
}

function getNetMethod(b) {
  const m = b.params?.method;
  return WAIT_NET_METHODS.includes(m) ? m : "any";
}

function getSelectors(b) {
  if (!b.params) b.params = {};
  if (!Array.isArray(b.params.selectors)) b.params.selectors = [];
  return b.params.selectors;
}

function ensureSelectorShape(sel) {
  if (!sel || typeof sel !== "object") return null;
  if (typeof sel.selector !== "string") sel.selector = "";
  if (typeof sel.label !== "string") sel.label = "";
  if (typeof sel.priority !== "number" || !Number.isFinite(sel.priority)) {
    sel.priority = 0;
  }
  return sel;
}

function getAnyInterval(b) {
  const n = Number(b.params?.interval);
  return Number.isFinite(n) && n >= 50 ? n : 150;
}

function getAnyRequireVisible(b) {
  return b.params?.requireVisible !== false;
}

function getAnyStrategy(b) {
  return b.params?.strategy === "priority" ? "priority" : "first";
}

// ============================================================
// RENDER — MAIN PANEL
// ============================================================
function renderWaitPanel(b, ctx) {
  if (!b || !b.params) return "";

  const mode = getMode(b);

  return `
    ${renderModeSelector(mode)}
    ${renderActionsBar(b, mode)}
    ${renderModeSection(b, mode)}
    ${renderTimeoutSection(b, mode)}
    ${renderPreviewSection(b, ctx, mode)}
  `;
}

// ============================================================
// RENDER — MODE SELECTOR
// ============================================================
function renderModeSelector(currentMode) {
  const btns = WAIT_MODES.map(m => `
    <button type="button"
            class="wait-mode-btn${m.value === currentMode ? " active" : ""}"
            data-wait-mode="${esc(m.value)}"
            title="${esc(m.desc)}">
      <span class="wait-mode-btn-icon">${m.icon}</span>
      <span class="wait-mode-btn-label">${esc(m.label)}</span>
      <span class="wait-mode-btn-desc">${esc(m.desc)}</span>
    </button>
  `).join("");

  return `<div class="wait-mode-grid" data-wait-mode-selector>
    ${btns}
  </div>`;
}

// ============================================================
// RENDER — ACTIONS BAR
// ============================================================
function renderActionsBar(b, mode) {
  const isAny = mode === "any";
  const selectors = getSelectors(b);
  const n = selectors.length;
  const t = getTimeout(b);
  const tStr = t >= 1000 ? `${(t / 1000).toFixed(1)}s` : `${t}ms`;

  // Hiển thị "Thêm selector" và "Xóa tất cả" chỉ khi mode=any
  const addBtn = isAny
    ? `<button type="button" class="wait-action-btn primary" data-wait-add-selector title="${esc(TIP.actions_add)}">
         ➕ Thêm selector
       </button>`
    : "";
  const clearBtn = isAny
    ? `<button type="button" class="wait-action-btn danger" data-wait-clear-all ${n === 0 ? "disabled" : ""} title="${esc(TIP.actions_clear)}">
         🗑 Xóa tất cả
       </button>`
    : "";

  const countLabel = isAny
    ? `${n} selector · timeout ${esc(tStr)}`
    : `mode=${esc(mode)} · timeout ${esc(tStr)}`;

  return `<div class="wait-actions-bar">
    ${addBtn}
    ${clearBtn}
    ${tip(TIP.mode_selector)}
    <span class="wait-count">${esc(countLabel)}</span>
  </div>`;
}

// ============================================================
// RENDER — MODE SECTION (dispatch theo mode)
// ============================================================
function renderModeSection(b, mode) {
  switch (mode) {
    case "element": return renderElementMode(b);
    case "nav":     return renderNavMode(b);
    case "net":     return renderNetMode(b);
    case "any":     return renderAnyMode(b);
    default:        return renderElementMode(b);
  }
}

// ─── Mode element ───────────────────────────────────────────
function renderElementMode(b) {
  const selector = b.params.selector || "";
  const index = getIndex(b);
  const state = getElementState(b);

  const stateOpts = WAIT_ELEMENT_STATES.map(s =>
    `<option value="${esc(s.value)}" ${s.value === state ? "selected" : ""}>${esc(s.label)} — ${esc(s.desc)}</option>`
  ).join("");

  return `<div class="wait-section">
    <div class="wait-section-title">
      ⏳ Chờ phần tử
      ${tip("Chờ 1 element xuất hiện/ẩn/mất dựa trên selector.")}
    </div>

    <div class="wait-field">
      <div class="pf-label-row">
        <label>Selector <span style="color:var(--accent-red);margin-left:2px">*</span></label>
        ${tip(TIP.element_selector)}
      </div>
      <input type="text"
             data-wait-field="selector"
             value="${esc(selector)}"
             placeholder="VD: #login-form  hoặc  //button[@type='submit']"
             spellcheck="false">
    </div>

    <div class="wait-options-grid">
      <div class="wait-field">
        <div class="pf-label-row">
          <label>Index</label>
          ${tip(TIP.element_index)}
        </div>
        <input type="number"
               data-wait-field="index"
               value="${index}"
               min="1"
               step="1"
               placeholder="VD: 1">
        <div class="wait-hint">Vị trí phần tử (1-based) khi selector khớp nhiều element.</div>
      </div>

      <div class="wait-field">
        <div class="pf-label-row">
          <label>Trạng thái</label>
          ${tip(TIP.element_state)}
        </div>
        <select data-wait-field="state">
          ${stateOpts}
        </select>
        <div class="wait-hint">Trạng thái cần chờ (visible / attached / hidden / detached).</div>
      </div>
    </div>
  </div>`;
}

// ─── Mode nav ───────────────────────────────────────────────
function renderNavMode(b) {
  const waitUntil = getNavWaitUntil(b);
  const waitOpts = WAIT_NAV_STATES.map(w =>
    `<option value="${esc(w.value)}" ${w.value === waitUntil ? "selected" : ""}>${esc(w.label)} — ${esc(w.desc)}</option>`
  ).join("");

  return `<div class="wait-section">
    <div class="wait-section-title">
      🚦 Chờ tải trang
      ${tip("Chờ trạng thái page load. Thường dùng sau navigate hoặc click submit.")}
    </div>

    <div class="wait-field">
      <div class="pf-label-row">
        <label>Chờ đến khi</label>
        ${tip(TIP.nav_waitUntil)}
      </div>
      <select data-wait-field="waitUntil">
        ${waitOpts}
      </select>
      <div class="wait-hint">Chọn trạng thái page cần chờ.</div>
    </div>

    <div class="wait-info-box">
      ℹ️ Mode này chờ <strong>document.readyState</strong> của tab đích.
      Không cần selector hay điều kiện phức tạp.
      Phù hợp khi bạn cần đảm bảo page đã load xong trước khi thao tác tiếp.
    </div>
  </div>`;
}

// ─── Mode net ───────────────────────────────────────────────
function renderNetMode(b) {
  const urlPattern = b.params.urlPattern || "";
  const method = getNetMethod(b);
  const statusCode = b.params.statusCode || "";

  const methodOpts = WAIT_NET_METHODS.map(m =>
    `<option value="${esc(m)}" ${m === method ? "selected" : ""}>${esc(m === "any" ? "any (bất kỳ)" : m)}</option>`
  ).join("");

  return `<div class="wait-section">
    <div class="wait-section-title">
      📡 Chờ API
      ${tip("Chờ 1 request HTTP match URL pattern xuất hiện rồi hoàn tất.")}
    </div>

    <div class="wait-field">
      <div class="pf-label-row">
        <label>URL pattern (regex) <span style="color:var(--accent-red);margin-left:2px">*</span></label>
        ${tip(TIP.net_urlPattern)}
      </div>
      <input type="text"
             data-wait-field="urlPattern"
             value="${esc(urlPattern)}"
             placeholder="VD: api/orders  hoặc  /products/\\d+/reviews"
             spellcheck="false">
    </div>

    <div class="wait-options-grid">
      <div class="wait-field">
        <div class="pf-label-row">
          <label>Method</label>
          ${tip(TIP.net_method)}
        </div>
        <select data-wait-field="method">
          ${methodOpts}
        </select>
      </div>

      <div class="wait-field">
        <div class="pf-label-row">
          <label>Status code (regex)</label>
          ${tip(TIP.net_statusCode)}
        </div>
        <input type="text"
               data-wait-field="statusCode"
               value="${esc(statusCode)}"
               placeholder="VD: 200  hoặc  2\\d\\d"
               spellcheck="false">
      </div>
    </div>
  </div>`;
}

// ─── Mode any ───────────────────────────────────────────────
function renderAnyMode(b) {
  const selectors = getSelectors(b);
  selectors.forEach(ensureSelectorShape);
  const strategy = getAnyStrategy(b);
  const interval = getAnyInterval(b);
  const requireVisible = getAnyRequireVisible(b);
  const as = b.params?.as ?? "matched";
  const asLabel = b.params?.asLabel ?? "matchedLabel";
  const defVal = b.params?.defaultValue;
  const defValStr = defVal === null || defVal === undefined ? "" : String(defVal);

  const strategyBtns = WAIT_STRATEGY_TYPES.map(s => `
    <button type="button"
            class="wait-strategy-btn${s.value === strategy ? " active" : ""}"
            data-wait-strategy="${esc(s.value)}"
            title="${esc(s.desc)}">
      <span class="wait-strat-label">${esc(s.label)}</span>
      <span class="wait-strat-desc">${esc(s.desc)}</span>
    </button>
  `).join("");

  return `
    <div class="wait-section">
      <div class="wait-section-title">
        🔔 Selectors
        ${tip(TIP.any_overview)}
        <span class="wait-title-tail">${selectors.length} mục</span>
      </div>

      ${selectors.length === 0
        ? `<div style="padding:18px;text-align:center;color:var(--text-4);font-size:11.5px;font-style:italic;border:1px dashed var(--border-2);border-radius:5px">
            Chưa có selector nào. Bấm "➕ Thêm selector" ở trên để bắt đầu.
          </div>`
        : `<div class="wait-selector-table">
            <div class="wait-selector-head">
              <span>#</span>
              <span>Selector ${tip(TIP.any_selector)}</span>
              <span>Label ${tip(TIP.any_label)}</span>
              <span>Priority ${tip(TIP.any_priority)}</span>
              <span></span>
            </div>
            ${selectors.map((sel, i) => renderAnySelectorRow(sel, i, selectors.length)).join("")}
          </div>`
      }

      <div style="font-size:10.5px;color:var(--text-4);font-style:italic;line-height:1.5">
        ${strategy === "priority"
          ? `ⓘ Strategy = <b>Ưu tiên</b> — priority nhỏ sẽ được kiểm tra trước.`
          : `ⓘ Strategy = <b>Đầu tiên</b> — kiểm tra theo thứ tự trong bảng (từ trên xuống).`
        }
      </div>
    </div>

    <div class="wait-section">
      <div class="wait-section-title">
        ⚙️ Tùy chọn (mode=Nhiều selector)
      </div>

      <div class="wait-options-grid">
        <div class="wait-field">
          <div class="pf-label-row">
            <label>Interval (ms)</label>
            ${tip(TIP.any_interval)}
          </div>
          <input type="number"
                 data-wait-field="interval"
                 value="${interval}"
                 min="50"
                 step="10"
                 placeholder="VD: 150">
          <div class="wait-hint">Khoảng nghỉ giữa các lần kiểm tra. Min: 50ms.</div>
        </div>

        <div class="wait-field">
          <label style="display:flex;align-items:center;gap:6px;height:100%;padding-top:18px">
            <input type="checkbox" data-wait-field="requireVisible" ${requireVisible ? "checked" : ""}>
            <span style="font-size:12px;color:var(--text-2)">Yêu cầu element phải visible</span>
            ${tip(TIP.any_requireVisible)}
          </label>
        </div>
      </div>

      <div>
        <div style="font-size:11.5px;color:var(--text-3);font-weight:600;margin-bottom:6px;display:flex;align-items:center;gap:6px">
          Strategy — thứ tự kiểm tra
          ${tip(TIP.any_strategy)}
        </div>
        <div class="wait-strategy-picker">${strategyBtns}</div>
      </div>
    </div>

    <div class="wait-section">
      <div class="wait-section-title">
        📥 Biến nhận kết quả
      </div>

      <div class="wait-options-grid">
        <div class="wait-field">
          <div class="pf-label-row">
            <label>Biến selector</label>
            ${tip(TIP.any_as)}
          </div>
          <input type="text"
                 data-wait-field="as"
                 value="${esc(as)}"
                 placeholder="VD: matched, uiType, found"
                 spellcheck="false">
          <div class="wait-hint">Dùng: <code>{{ matched }}</code> = "#btn-primary"</div>
        </div>

        <div class="wait-field">
          <div class="pf-label-row">
            <label>Biến label</label>
            ${tip(TIP.any_asLabel)}
          </div>
          <input type="text"
                 data-wait-field="asLabel"
                 value="${esc(asLabel)}"
                 placeholder="VD: matchedLabel, uiLabel"
                 spellcheck="false">
          <div class="wait-hint">Dùng: <code>{{ matchedLabel }}</code> = "Primary"</div>
        </div>
      </div>

      <div class="wait-field">
        <div class="pf-label-row">
          <label>Giá trị mặc định khi timeout</label>
          ${tip(TIP.any_defaultValue)}
        </div>
        <input type="text"
               data-wait-field="defaultValue"
               value="${esc(defValStr)}"
               placeholder="(để trống = null)"
               spellcheck="false">
      </div>
    </div>
  `;
}

function renderAnySelectorRow(sel, idx, total) {
  const selector = String(sel.selector || "");
  const label = String(sel.label || "");
  const priority = Number(sel.priority) || 0;

  const canMoveUp = idx > 0;
  const canMoveDown = idx < total - 1;

  return `<div class="wait-selector-row" data-wait-row-idx="${idx}">
    <span class="wait-selector-idx" title="Selector #${idx + 1}">${idx + 1}</span>
    <input type="text"
           data-wait-field="selector"
           data-wait-row-idx="${idx}"
           value="${esc(selector)}"
           placeholder="VD: #login-v2  hoặc  /html/body/a"
           title="${esc(TIP.any_selector)}"
           spellcheck="false">
    <input type="text"
           data-wait-field="label"
           data-wait-row-idx="${idx}"
           value="${esc(label)}"
           placeholder="VD: New UI, Legacy, Error"
           title="${esc(TIP.any_label)}"
           spellcheck="false">
    <input type="number"
           data-wait-field="priority"
           data-wait-row-idx="${idx}"
           value="${priority}"
           min="0"
           step="1"
           placeholder="0"
           title="${esc(TIP.any_priority)}">
    <span class="wait-row-actions">
      <button type="button" class="wait-icon-btn" data-wait-row-up data-wait-row-idx="${idx}" title="Di chuyển selector lên" ${canMoveUp ? "" : "disabled"}>▲</button>
      <button type="button" class="wait-icon-btn" data-wait-row-down data-wait-row-idx="${idx}" title="Di chuyển selector xuống" ${canMoveDown ? "" : "disabled"}>▼</button>
      <button type="button" class="wait-icon-btn danger" data-wait-row-del data-wait-row-idx="${idx}" title="Xóa selector này">🗑</button>
    </span>
  </div>`;
}

// ============================================================
// RENDER — TIMEOUT SECTION (shared)
// ============================================================
function renderTimeoutSection(b, mode) {
  const timeout = getTimeout(b);
  const placeholder = mode === "nav" ? "VD: 30000"
                    : mode === "any" ? "VD: 5000"
                    : "VD: 10000";

  return `<div class="wait-section">
    <div class="wait-section-title">
      ⏱ Timeout
      ${tip(TIP.timeout)}
    </div>
    <div class="wait-field">
      <div class="pf-label-row">
        <label>Timeout (ms)</label>
      </div>
      <input type="number"
             data-wait-field="timeout"
             value="${timeout}"
             min="0"
             step="100"
             placeholder="${esc(placeholder)}">
      <div class="wait-hint">Thời gian đợi tối đa. 0 = không đợi (kiểm tra ngay).</div>
    </div>
  </div>`;
}

// ============================================================
// RENDER — PREVIEW SECTION
// ============================================================
function renderPreviewSection(b, ctx, mode) {
  const t = getTimeout(b);
  const tStr = t >= 1000 ? `${(t / 1000).toFixed(1)}s` : `${t}ms`;

  const modeInfo = WAIT_MODES.find(m => m.value === mode) || WAIT_MODES[0];

  const summaryChips = [
    `<span class="wait-preview-chip chip-blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`,
    `<span class="wait-preview-chip chip-purple">⏱ ${esc(tStr)}</span>`,
    ...renderModeSpecificChips(b, mode)
  ].join("");

  const listHtml = mode === "any" ? renderAnyPreviewList(b) : "";
  const resultHtml = renderPreviewResult(b, ctx, mode);
  const as = b.params?.as || "matched";
  const asLabel = b.params?.asLabel || "matchedLabel";

  return `<div class="wait-section">
    <div class="wait-section-title">
      👁 Preview
      ${tip(TIP.preview)}
    </div>

    <div class="wait-preview">
      <div class="wait-preview-label">Cấu hình hiện tại</div>
      <div class="wait-preview-summary">${summaryChips}</div>

      ${listHtml}

      <div class="wait-preview-label">Kết quả runtime</div>
      ${resultHtml}

      <div class="wait-preview-actions">
        <button type="button" class="wait-preview-btn primary" data-wait-test title="${esc(TIP.preview_test)}">🧪 Test ngay</button>
        <button type="button" class="wait-preview-btn" data-wait-copy-json title="${esc(TIP.preview_copy)}">📋 Copy JSON</button>
      </div>
    </div>
  </div>`;
}

function renderModeSpecificChips(b, mode) {
  const chips = [];
  switch (mode) {
    case "element": {
      const st = getElementState(b);
      const idx = getIndex(b);
      const stDef = WAIT_ELEMENT_STATES.find(x => x.value === st);
      chips.push(`<span class="wait-preview-chip chip-gray">${esc(stDef?.label || st)}</span>`);
      if (idx > 1) chips.push(`<span class="wait-preview-chip chip-gray">index=${idx}</span>`);
      break;
    }
    case "nav": {
      const w = getNavWaitUntil(b);
      chips.push(`<span class="wait-preview-chip chip-amber">${esc(w)}</span>`);
      break;
    }
    case "net": {
      const m = getNetMethod(b);
      const sc = b.params?.statusCode || "";
      chips.push(`<span class="wait-preview-chip chip-green">${esc(m)}</span>`);
      if (sc) chips.push(`<span class="wait-preview-chip chip-gray">status=${esc(sc)}</span>`);
      break;
    }
    case "any": {
      const sels = getSelectors(b);
      const strat = getAnyStrategy(b);
      const interval = getAnyInterval(b);
      const rv = getAnyRequireVisible(b);
      chips.push(`<span class="wait-preview-chip chip-blue">📊 ${sels.length} selector</span>`);
      chips.push(`<span class="wait-preview-chip chip-gray">🔁 ${interval}ms</span>`);
      chips.push(`<span class="wait-preview-chip ${strat === "priority" ? "chip-amber" : "chip-gray"}">${strat === "priority" ? "🎯 Ưu tiên" : "➡ Đầu tiên"}</span>`);
      chips.push(`<span class="wait-preview-chip chip-gray">${rv ? "👁 visible" : "📦 DOM"}</span>`);
      break;
    }
  }
  return chips;
}

function renderAnyPreviewList(b) {
  const selectors = getSelectors(b);
  const strategy = getAnyStrategy(b);

  if (!selectors.length) {
    return `<div class="wait-preview-label">Thứ tự kiểm tra</div>
      <div class="wait-preview-list"><div class="wait-preview-list-empty">(chưa có selector)</div></div>`;
  }

  const ordered = strategy === "priority"
    ? [...selectors].sort((a, b) => (Number(a.priority) || 0) - (Number(b.priority) || 0))
    : selectors;

  const items = ordered.map((sel, i) => {
    const s = String(sel.selector || "(trống)");
    const lbl = String(sel.label || "");
    const pri = Number(sel.priority) || 0;
    const priChip = strategy === "priority"
      ? `<span class="wait-preview-item-label">p${pri}</span>`
      : "";
    const lblChip = lbl
      ? `<span class="wait-preview-item-label" title="${esc(lbl)}">${esc(lbl)}</span>`
      : "";
    return `<div class="wait-preview-item">
      <span class="wait-preview-item-idx">${i + 1}.</span>
      <span class="wait-preview-item-sel" title="${esc(s)}">${esc(s)}</span>
      <span style="display:flex;gap:4px;align-items:center">${priChip}${lblChip}</span>
    </div>`;
  }).join("");

  return `<div class="wait-preview-label">Thứ tự kiểm tra ${strategy === "priority" ? "(theo priority)" : "(theo bảng)"}</div>
    <div class="wait-preview-list">${items}</div>`;
}

function renderPreviewResult(b, ctx, mode) {
  const rv = ctx.state?.runtimeVars || {};

  if (mode === "any") {
    const as = b.params?.as || "matched";
    const asLabel = b.params?.asLabel || "matchedLabel";
    const asVal = rv[as];
    const asLabelVal = rv[asLabel];

    if (!asVal) {
      return `<div class="wait-preview-result null">
        <span class="wait-pr-icon">●</span>
        <span class="wait-pr-text">Chưa có giá trị runtime — chạy flow để thấy kết quả</span>
      </div>`;
    }

    const v = asVal.value;
    if (v == null) {
      return `<div class="wait-preview-result null">
        <span class="wait-pr-icon">○</span>
        <span class="wait-pr-text">{{ ${esc(as)} }} = null (không match)</span>
      </div>`;
    }

    const vStr = typeof v === "object" ? JSON.stringify(v) : String(v);
    const lv = asLabelVal ? asLabelVal.value : null;
    const lStr = lv != null ? String(lv) : "";
    return `<div class="wait-preview-result ok">
      <span class="wait-pr-icon">✓</span>
      <span class="wait-pr-text" title="{{ ${esc(as)} }} = ${esc(vStr)}${lStr ? ` · {{ ${esc(asLabel)} }} = ${esc(lStr)}` : ""}">
        {{ ${esc(as)} }} = ${esc(vStr)}${lStr ? ` · {{ ${esc(asLabel)} }} = ${esc(lStr)}` : ""}
      </span>
    </div>`;
  }

  // Các mode khác: hiển thị generic runtime result nếu có step.end trước đó
  return `<div class="wait-preview-result null">
    <span class="wait-pr-icon">●</span>
    <span class="wait-pr-text">Runtime result chỉ hiện khi flow chạy với block này</span>
  </div>`;
}

// ============================================================
// BIND — MAIN
// ============================================================
function bindWaitPanel(b, ctx) {
  const root = $("pdFields");
  if (!root || !b || !ctx) return;

  bindModeSelector(root, b, ctx);
  bindActionsBar(root, b, ctx);
  bindElementMode(root, b, ctx);
  bindNavMode(root, b, ctx);
  bindNetMode(root, b, ctx);
  bindAnyMode(root, b, ctx);
  bindTimeout(root, b, ctx);
  bindPreview(root, b, ctx);
}

// ============================================================
// BIND — MODE SELECTOR
// ============================================================
function bindModeSelector(root, b, ctx) {
  root.querySelectorAll("[data-wait-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const newMode = btn.dataset.waitMode;
      if (getMode(b) === newMode) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      b.params.mode = newMode;
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });
}

// ============================================================
// BIND — ACTIONS BAR
// ============================================================
function bindActionsBar(root, b, ctx) {
  const addBtn = root.querySelector("[data-wait-add-selector]");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      const selectors = getSelectors(b);
      selectors.push({ selector: "", label: "", priority: selectors.length + 1 });
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();

      setTimeout(() => {
        const inputs = root.querySelectorAll('[data-wait-field="selector"][data-wait-row-idx]');
        const last = inputs[inputs.length - 1];
        if (last) last.focus();
      }, 30);
    });
  }

  const clearBtn = root.querySelector("[data-wait-clear-all]");
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      const selectors = getSelectors(b);
      if (!selectors.length) return;
      if (!confirm(`Xóa tất cả ${selectors.length} selector?`)) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      b.params.selectors = [];
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      if (typeof ctx.toastInfo === "function") ctx.toastInfo("Đã xóa tất cả selector", "");
    });
  }
}

// ============================================================
// BIND — MODE ELEMENT
// ============================================================
function bindElementMode(root, b, ctx) {
  if (getMode(b) !== "element") return;

  const selInput = root.querySelector('[data-wait-field="selector"][data-wait-row-idx]') ||
                   root.querySelector('.wait-field [data-wait-field="selector"]');
  // Chỉ bind input trong .wait-field (không phải trong bảng selector)
  const selectorField = Array.from(root.querySelectorAll('[data-wait-field="selector"]'))
    .find(el => !el.dataset.waitRowIdx);

  if (selectorField) {
    const commit = () => {
      const v = selectorField.value;
      if (b.params.selector === v) return;
      b.params.selector = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    selectorField.addEventListener("blur", commit);
    selectorField.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); selectorField.blur(); }
    });
  }

  const indexField = root.querySelector('[data-wait-field="index"]');
  if (indexField) {
    const commit = () => {
      let v = indexField.value === "" ? 1 : Number(indexField.value);
      if (!Number.isFinite(v) || v < 1) v = 1;
      if (b.params.index === v) return;
      b.params.index = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    };
    indexField.addEventListener("blur", commit);
    indexField.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); indexField.blur(); }
    });
  }

  const stateField = root.querySelector('[data-wait-field="state"]');
  if (stateField) {
    stateField.addEventListener("change", () => {
      if (b.params.state === stateField.value) return;
      b.params.state = stateField.value;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
    });
  }
}

// ============================================================
// BIND — MODE NAV
// ============================================================
function bindNavMode(root, b, ctx) {
  if (getMode(b) !== "nav") return;

  const navField = root.querySelector('[data-wait-field="waitUntil"]');
  if (navField) {
    navField.addEventListener("change", () => {
      if (b.params.waitUntil === navField.value) return;
      b.params.waitUntil = navField.value;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
    });
  }
}

// ============================================================
// BIND — MODE NET
// ============================================================
function bindNetMode(root, b, ctx) {
  if (getMode(b) !== "net") return;

  const urlField = root.querySelector('[data-wait-field="urlPattern"]');
  if (urlField) {
    const commit = () => {
      const v = urlField.value;
      if (b.params.urlPattern === v) return;
      b.params.urlPattern = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    urlField.addEventListener("blur", commit);
    urlField.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); urlField.blur(); }
    });
  }

  const methodField = root.querySelector('[data-wait-field="method"]');
  if (methodField) {
    methodField.addEventListener("change", () => {
      if (b.params.method === methodField.value) return;
      b.params.method = methodField.value;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
    });
  }

  const statusField = root.querySelector('[data-wait-field="statusCode"]');
  if (statusField) {
    const commit = () => {
      const v = statusField.value;
      if (b.params.statusCode === v) return;
      b.params.statusCode = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
    };
    statusField.addEventListener("blur", commit);
    statusField.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); statusField.blur(); }
    });
  }
}

// ============================================================
// BIND — MODE ANY
// ============================================================
function bindAnyMode(root, b, ctx) {
  if (getMode(b) !== "any") return;

  const selectors = getSelectors(b);

  // Field edits trong bảng selector
  root.querySelectorAll("[data-wait-row-idx][data-wait-field]").forEach(input => {
    const field = input.dataset.waitField;
    const idx = parseInt(input.dataset.waitRowIdx, 10);
    if (!Number.isFinite(idx) || !selectors[idx]) return;

    const commit = () => {
      if (!selectors[idx]) return;
      let v;
      if (input.type === "number") {
        v = input.value === "" ? 0 : Number(input.value);
        if (!Number.isFinite(v)) v = 0;
        if (v < 0) v = 0;
      } else {
        v = input.value;
      }
      if (selectors[idx][field] === v) return;
      selectors[idx][field] = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      if (field === "selector" || field === "label" || field === "priority") {
        refreshPreview(root, b, ctx);
      }
    };

    if (input.type === "number") {
      input.addEventListener("change", commit);
      input.addEventListener("blur", commit);
    } else {
      input.addEventListener("blur", commit);
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); input.blur(); }
      });
    }
  });

  // Row up
  root.querySelectorAll("[data-wait-row-up]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.waitRowIdx, 10);
      if (!Number.isFinite(idx) || idx <= 0) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      const tmp = selectors[idx - 1];
      selectors[idx - 1] = selectors[idx];
      selectors[idx] = tmp;
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Row down
  root.querySelectorAll("[data-wait-row-down]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.waitRowIdx, 10);
      if (!Number.isFinite(idx) || idx >= selectors.length - 1) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      const tmp = selectors[idx + 1];
      selectors[idx + 1] = selectors[idx];
      selectors[idx] = tmp;
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Row delete
  root.querySelectorAll("[data-wait-row-del]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.waitRowIdx, 10);
      if (!Number.isFinite(idx) || !selectors[idx]) return;
      const sel = selectors[idx];
      const name = sel.label || sel.selector || `#${idx + 1}`;
      if (!confirm(`Xóa selector "${name}"?`)) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      selectors.splice(idx, 1);
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // Interval
  const intervalField = root.querySelector('[data-wait-field="interval"]');
  if (intervalField) {
    const commit = () => {
      let v = intervalField.value === "" ? 150 : Number(intervalField.value);
      if (!Number.isFinite(v) || v < 50) v = 50;
      if (b.params.interval === v) return;
      b.params.interval = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    };
    intervalField.addEventListener("blur", commit);
    intervalField.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); intervalField.blur(); }
    });
  }

  // requireVisible
  const rvCb = root.querySelector('[data-wait-field="requireVisible"]');
  if (rvCb) {
    rvCb.addEventListener("change", () => {
      b.params.requireVisible = rvCb.checked;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
      refreshPreview(root, b, ctx);
    });
  }

  // Strategy buttons
  root.querySelectorAll("[data-wait-strategy]").forEach(btn => {
    btn.addEventListener("click", () => {
      const val = btn.dataset.waitStrategy;
      if (getAnyStrategy(b) === val) return;
      if (typeof ctx.pushUndo === "function") ctx.pushUndo();
      b.params.strategy = val;
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    });
  });

  // as
  const asField = root.querySelector('[data-wait-field="as"]');
  if (asField) {
    const commit = () => {
      const v = asField.value.trim();
      if (b.params.as === v) return;
      if (v && !/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(v)) {
        if (typeof ctx.toastWarn === "function") {
          ctx.toastWarn("Tên biến không hợp lệ", "Chỉ dùng chữ, số, _, $ (bắt đầu bằng chữ hoặc _)");
        }
        asField.value = b.params.as || "matched";
        return;
      }
      b.params.as = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    };
    asField.addEventListener("blur", commit);
    asField.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); asField.blur(); }
    });
  }

  // asLabel
  const asLabelField = root.querySelector('[data-wait-field="asLabel"]');
  if (asLabelField) {
    const commit = () => {
      const v = asLabelField.value.trim();
      if (b.params.asLabel === v) return;
      if (v && !/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(v)) {
        if (typeof ctx.toastWarn === "function") {
          ctx.toastWarn("Tên biến không hợp lệ", "Chỉ dùng chữ, số, _, $ (bắt đầu bằng chữ hoặc _)");
        }
        asLabelField.value = b.params.asLabel || "matchedLabel";
        return;
      }
      b.params.asLabel = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    };
    asLabelField.addEventListener("blur", commit);
    asLabelField.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); asLabelField.blur(); }
    });
  }

  // defaultValue
  const defField = root.querySelector('[data-wait-field="defaultValue"]');
  if (defField) {
    const commit = () => {
      const raw = defField.value;
      let v = raw;
      if (raw === "") v = null;
      else if (raw === "true") v = true;
      else if (raw === "false") v = false;
      else if (raw === "null") v = null;
      else if (/^-?\d+$/.test(raw) && raw.length < 16) {
        const n = parseInt(raw, 10);
        if (String(n) === raw) v = n;
      } else if (/^-?\d+\.\d+$/.test(raw)) {
        const n = parseFloat(raw);
        if (String(n) === raw) v = n;
      }
      if (b.params.defaultValue === v) return;
      b.params.defaultValue = v;
      if (typeof ctx.renderTable === "function") ctx.renderTable();
    };
    defField.addEventListener("blur", commit);
    defField.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); defField.blur(); }
    });
  }
}

// ============================================================
// BIND — TIMEOUT (shared)
// ============================================================
function bindTimeout(root, b, ctx) {
  const timeoutField = root.querySelector('[data-wait-field="timeout"]');
  if (!timeoutField) return;

  const commit = () => {
    let v = timeoutField.value === "" ? 0 : Number(timeoutField.value);
    if (!Number.isFinite(v) || v < 0) v = 0;
    if (b.params.timeout === v) return;
    b.params.timeout = v;
    if (typeof ctx.renderTable === "function") ctx.renderTable();
    refreshPreview(root, b, ctx);
  };

  timeoutField.addEventListener("blur", commit);
  timeoutField.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); timeoutField.blur(); }
  });
}

// ============================================================
// BIND — PREVIEW ACTIONS
// ============================================================
function bindPreview(root, b, ctx) {
  const testBtn = root.querySelector("[data-wait-test]");
  if (testBtn) {
    testBtn.addEventListener("click", () => {
      const mode = getMode(b);
      if (mode === "element" && !b.params.selector) {
        if (typeof ctx.toastWarn === "function") ctx.toastWarn("Chưa có selector", "Mode=element cần selector");
        return;
      }
      if (mode === "net" && !b.params.urlPattern) {
        if (typeof ctx.toastWarn === "function") ctx.toastWarn("Chưa có URL pattern", "Mode=net cần urlPattern");
        return;
      }
      if (mode === "any" && getSelectors(b).length === 0) {
        if (typeof ctx.toastWarn === "function") ctx.toastWarn("Chưa có selector", "Mode=any cần ít nhất 1 selector");
        return;
      }
      if (typeof ctx.renderPanel === "function") ctx.renderPanel();
      if (typeof ctx.toastInfo === "function") {
        ctx.toastInfo("Đã làm mới", "Để test thật, chạy flow với block wait");
      }
    });
  }

  const copyBtn = root.querySelector("[data-wait-copy-json]");
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      const payload = buildWaitJSON(b);
      try {
        await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
        if (typeof ctx.toastOk === "function") {
          ctx.toastOk("Đã copy JSON", "wait step config");
        }
      } catch (e) {
        if (typeof ctx.toastWarn === "function") {
          ctx.toastWarn("Copy lỗi", e.message);
        }
      }
    });
  }
}

function buildWaitJSON(b) {
  const mode = getMode(b);
  const base = {
    type: "wait",
    mode,
    timeout: getTimeout(b)
  };

  if (mode === "element") {
    return {
      ...base,
      selector: b.params.selector || "",
      index: getIndex(b),
      state: getElementState(b)
    };
  }
  if (mode === "nav") {
    return {
      ...base,
      waitUntil: getNavWaitUntil(b)
    };
  }
  if (mode === "net") {
    return {
      ...base,
      urlPattern: b.params.urlPattern || "",
      method: getNetMethod(b),
      statusCode: b.params.statusCode || ""
    };
  }
  if (mode === "any") {
    return {
      ...base,
      selectors: getSelectors(b).map(s => ({
        selector: s.selector || "",
        label: s.label || "",
        priority: Number(s.priority) || 0
      })),
      interval: getAnyInterval(b),
      requireVisible: getAnyRequireVisible(b),
      strategy: getAnyStrategy(b),
      as: b.params.as || "matched",
      asLabel: b.params.asLabel || "matchedLabel",
      defaultValue: b.params.defaultValue ?? null
    };
  }
  return base;
}

// ============================================================
// HELPERS — Refresh partial (preview)
// ============================================================
function refreshPreview(root, b, ctx) {
  const preview = root.querySelector(".wait-preview");
  if (!preview) return;

  const mode = getMode(b);
  const t = getTimeout(b);
  const tStr = t >= 1000 ? `${(t / 1000).toFixed(1)}s` : `${t}ms`;

  const modeInfo = WAIT_MODES.find(m => m.value === mode) || WAIT_MODES[0];

  // Update summary chips
  const summaryEl = preview.querySelector(".wait-preview-summary");
  if (summaryEl) {
    const chips = [
      `<span class="wait-preview-chip chip-blue">${modeInfo.icon} ${esc(modeInfo.label)}</span>`,
      `<span class="wait-preview-chip chip-purple">⏱ ${esc(tStr)}</span>`,
      ...renderModeSpecificChips(b, mode)
    ].join("");
    summaryEl.innerHTML = chips;
  }

  // Update preview list (chỉ mode=any)
  if (mode === "any") {
    const listEl = preview.querySelector(".wait-preview-list");
    if (listEl) {
      const tmp = document.createElement("div");
      tmp.innerHTML = renderAnyPreviewList(b);
      const newList = tmp.querySelector(".wait-preview-list");
      if (newList) listEl.replaceWith(newList);
    }
  }
}

// ============================================================
// REGISTER PANEL
// ============================================================
registerPanel("wait", {
  render: (b, ctx) => renderWaitPanel(b, ctx),
  bind: (b, ctx) => bindWaitPanel(b, ctx)
});