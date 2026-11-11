// ============================================================
// PenAutoWeb — BlockDefs · Defaults + BLOCK_DEFS + factories
// ⭐ v3.20.1 (P5 refactor master) — tách từ src/ui/blockDefs.js.
// Mọi *_DEFAULTS/*_MODES/BLOCK_DEFS/ADVanced + create* factories.
//   · src/ui/blockDefs.js facade re-export → mọi importer không đổi.
// ============================================================

import { makeId } from "./blockDefs.helpers.js";

export const BLOCK_GROUPS = {
  Web:         { color: "#60a5fa", label: "Web" },
  Data:        { color: "#34d399", label: "Dữ liệu" },
  Control:     { color: "#a78bfa", label: "Điều khiển" },
  Exception:   { color: "#f87171", label: "Ngoại lệ" },
  Interaction: { color: "#fbbf24", label: "Tương tác" },
  Utility:     { color: "#94a3b8", label: "Tiện ích" }
};


// ============================================================
// FIELD TEMPLATES
// ============================================================
const INDEX_FIELD = {
  key: "index", label: "Phần tử thứ", type: "number", default: 1,
  placeholder: "1",
  hint: "1 = đầu tiên, 2 = thứ hai... Dùng khi selector khớp nhiều phần tử"
};


export const ADVANCED_FIELDS = [
  { key: "_waitBefore", label: "Chờ trước (ms)", type: "number", default: 0,
    placeholder: "0", hint: "Delay trước khi thực hiện action", advanced: true },
  { key: "_waitAfter", label: "Chờ sau (ms)", type: "number", default: 0,
    placeholder: "0", hint: "Delay sau khi action kết thúc", advanced: true },
  { key: "_timeout", label: "Timeout (ms)", type: "number", default: 0,
    placeholder: "0", hint: "0 = không giới hạn", advanced: true },
  { key: "_retry", label: "Số lần retry", type: "number", default: 0,
    placeholder: "0", hint: "Tự động thử lại khi action lỗi", advanced: true },
  { key: "_retryDelay", label: "Retry delay (ms)", type: "number", default: 500,
    placeholder: "500", hint: "Chờ giữa các lần retry ×1.5", advanced: true },
  { key: "_continueOnError", label: "Bỏ qua khi lỗi", type: "checkbox", default: false,
    hint: "Bọc try/catch — lỗi không dừng flow", advanced: true },
  { key: "_condition", label: "Điều kiện chạy", type: "text",
    placeholder: "{{ count > 0 }}", hint: "Chỉ chạy khi biểu thức đúng", advanced: true }
];


// ============================================================
// TABLE — DEFAULTS
// ============================================================
export const TABLE_ADVANCED_DEFAULTS = {
  snapshotAtStart: false, syncAfterRun: true, dryRunAll: false,
  logReads: true, logWrites: true, logReadValues: false, logWriteValues: false,
  maxCells: 100000, timeoutMs: 30000, strictWrite: false,
};


export const READ_BINDING_DEFAULTS = {
  id: "", enabled: true, name: "newRead", as: "data", sheet: "Sheet1",
  mode: "cell", addr: "A1", range: "", filter: "", sortBy: "", sortDir: "asc",
  limit: 0, columns: [], defaultValue: null
};


export const WRITE_BINDING_DEFAULTS = {
  id: "", enabled: true, name: "newWrite", sheet: "Sheet1",
  mode: "setCell", addr: "", range: "", data: "A1 = 100",
  when: "after", dryRun: false
};


// ============================================================
// EXTRACT — CONSTANTS
// ============================================================
export const EXTRACT_MODES = [
  { value: "text",  icon: "📝", label: "Text",  desc: "Lấy text content" },
  { value: "attr",  icon: "🏷", label: "Attr",  desc: "Lấy thuộc tính" },
  { value: "html",  icon: "📄", label: "HTML",  desc: "Lấy HTML thô" },
  { value: "css",   icon: "🎨", label: "CSS",   desc: "Lấy computed style" },
  { value: "list",  icon: "📋", label: "List",  desc: "Mảng từ nhiều element" },
  { value: "table", icon: "📊", label: "Table", desc: "Bảng HTML → object[]" },
  { value: "form",  icon: "📝", label: "Form",  desc: "Form → object" },
  { value: "meta",  icon: "🏷", label: "Meta",  desc: "Title/URL/og:*" }
];


export const EXTRACT_TRANSFORM_TYPES = [
  { value: "trim",       label: "Trim",        desc: "Cắt khoảng trắng đầu/cuối", config: [] },
  { value: "regex",      label: "Regex",       desc: "Khớp regex, lấy group",
    config: [
      { key: "pattern", label: "Pattern", type: "text", placeholder: "\\d+" },
      { key: "group",   label: "Group",   type: "number", default: 0, min: 0 },
      { key: "flags",   label: "Flags",   type: "text", placeholder: "i, m, s" }
    ]},
  { value: "replace",    label: "Replace",     desc: "Thay thế chuỗi",
    config: [
      { key: "find",    label: "Tìm",       type: "text" },
      { key: "replace", label: "Thay bằng", type: "text" },
      { key: "all",     label: "Tất cả",    type: "checkbox", default: true },
      { key: "regex",   label: "Dùng regex", type: "checkbox", default: false }
    ]},
  { value: "split",      label: "Split",       desc: "Tách thành mảng",
    config: [
      { key: "sep",  label: "Dấu phân cách", type: "text", default: "," },
      { key: "trim", label: "Trim mỗi phần", type: "checkbox", default: true }
    ]},
  { value: "join",       label: "Join",        desc: "Nối mảng thành chuỗi",
    config: [{ key: "sep", label: "Dấu nối", type: "text", default: ", " }]},
  { value: "number",     label: "Number",      desc: "Chuyển thành số",
    config: [{ key: "parseInt", label: "Số nguyên", type: "checkbox", default: false }]},
  { value: "date",       label: "Date",        desc: "Parse ngày tháng",
    config: [{ key: "outType", label: "Kiểu output", type: "select",
      options: ["Date", "timestamp", "iso", "year", "month", "day"], default: "timestamp" }]},
  { value: "json",       label: "JSON.parse",  desc: "Parse JSON", config: [] },
  { value: "upper",      label: "UPPER",       desc: "Chữ HOA",    config: [] },
  { value: "lower",      label: "lower",       desc: "Chữ thường", config: [] },
  { value: "htmlDecode", label: "HTML decode", desc: "Giải mã &amp; → &", config: [] }
];


export const EXTRACT_BINDING_DEFAULTS = {
  id: "", enabled: true, name: "newExtract", as: "data", mode: "text", selector: "",
  index: 1, indexMode: "first", attr: "", htmlType: "inner", cssProp: "",
  listObjectMode: false, listFields: [],
  tableOptions: { headerRow: -1, skipEmptyRows: true, maxRows: 0, trim: true, columns: [] },
  formOptions: { includeEmpty: false, includeDisabled: false, trim: true },
  metaFields: ["title", "url"], transforms: [], defaultValue: null, required: false
};


// ============================================================
// IF — CONSTANTS
// ============================================================
export const IF_COND_MODES = [
  { value: "expression", icon: "⌨️", label: "Expression", desc: "Gõ trực tiếp {{ }}" },
  { value: "preset",     icon: "📋", label: "Preset",     desc: "Chọn từ 12 template" },
  { value: "visual",     icon: "🎯", label: "Trực quan",   desc: "Bảng rows + AND/OR" }
];


export const IF_PRESET_TYPES = [
  { value: "hasValue", label: "Biến có giá trị", desc: "Kiểm tra biến không null và không rỗng",
    params: [{ key: "var", label: "Tên biến", type: "text", required: true }] },
  { value: "isEmpty", label: "Biến rỗng", desc: "Kiểm tra biến null hoặc rỗng",
    params: [{ key: "var", label: "Tên biến", type: "text", required: true }] },
  { value: "gtZero", label: "Biến > 0", desc: "Biến lớn hơn 0 (số)",
    params: [{ key: "var", label: "Tên biến", type: "text", required: true }] },
  { value: "gte", label: "Biến >= N", desc: "Biến lớn hơn hoặc bằng N",
    params: [
      { key: "var", label: "Tên biến", type: "text", required: true },
      { key: "value", label: "Giá trị N", type: "text", required: true }
    ]},
  { value: "eq", label: "Biến == N", desc: "Biến bằng N",
    params: [
      { key: "var", label: "Tên biến", type: "text", required: true },
      { key: "value", label: "Giá trị N", type: "text", required: true }
    ]},
  { value: "arrayNotEmpty", label: "Mảng có phần tử", desc: "Array.length > 0",
    params: [{ key: "var", label: "Tên biến (array)", type: "text", required: true }] },
  { value: "arrayEmpty", label: "Mảng rỗng", desc: "Array.length === 0",
    params: [{ key: "var", label: "Tên biến (array)", type: "text", required: true }] },
  { value: "contains", label: "Chuỗi chứa X", desc: "String.includes(X)",
    params: [
      { key: "var", label: "Tên biến (string)", type: "text", required: true },
      { key: "value", label: "Chuỗi con X", type: "text", required: true }
    ]},
  { value: "startsWith", label: "Chuỗi bắt đầu bằng X", desc: "String.startsWith(X)",
    params: [
      { key: "var", label: "Tên biến (string)", type: "text", required: true },
      { key: "value", label: "Chuỗi X", type: "text", required: true }
    ]},
  { value: "endsWith", label: "Chuỗi kết thúc bằng X", desc: "String.endsWith(X)",
    params: [
      { key: "var", label: "Tên biến (string)", type: "text", required: true },
      { key: "value", label: "Chuỗi X", type: "text", required: true }
    ]},
  { value: "matches", label: "Chuỗi khớp regex", desc: "Regex.test(String)",
    params: [
      { key: "var",     label: "Tên biến (string)", type: "text", required: true },
      { key: "pattern", label: "Regex pattern",     type: "text", required: true }
    ]},
  { value: "isTrue", label: "Boolean true", desc: "Biến === true",
    params: [{ key: "var", label: "Tên biến (boolean)", type: "text", required: true }] }
];


export const IF_OPERATOR_TYPES = [
  { value: "==",         label: "Bằng (==)",       needsValue: true,  kind: "compare" },
  { value: "!=",         label: "Khác (!=)",       needsValue: true,  kind: "compare" },
  { value: ">",          label: "Lớn hơn (>)",     needsValue: true,  kind: "compare" },
  { value: "<",          label: "Nhỏ hơn (<)",     needsValue: true,  kind: "compare" },
  { value: ">=",         label: "Lớn hơn/bằng (≥)",needsValue: true,  kind: "compare" },
  { value: "<=",         label: "Nhỏ hơn/bằng (≤)",needsValue: true,  kind: "compare" },
  { value: "contains",   label: "Chứa chuỗi",      needsValue: true,  kind: "string"  },
  { value: "startsWith", label: "Bắt đầu bằng",    needsValue: true,  kind: "string"  },
  { value: "endsWith",   label: "Kết thúc bằng",   needsValue: true,  kind: "string"  },
  { value: "matches",    label: "Khớp regex",      needsValue: true,  kind: "regex"   },
  { value: "isEmpty",    label: "Rỗng",            needsValue: false, kind: "check"   },
  { value: "isNotEmpty", label: "Không rỗng",      needsValue: false, kind: "check"   }
];


export const IF_BRANCH_DEFAULTS = { id: "", cond: "true" };

export const IF_DEFAULTS = {
  condMode: "expression", cond: "true",
  condVisual: { logic: "and", rows: [] },
  condPreset: { type: "", params: {} }
};


// ============================================================
// WAIT — CONSTANTS
// ============================================================
export const WAIT_MODES = [
  { value: "element", icon: "⏳", label: "Phần tử",       desc: "Chờ element xuất hiện" },
  { value: "nav",     icon: "🚦", label: "Tải trang",     desc: "Chờ page load xong" },
  { value: "net",     icon: "📡", label: "API",           desc: "Chờ request HTTP" },
  { value: "any",     icon: "🔔", label: "Nhiều selector", desc: "Chờ 1 trong N selector" }
];


export const WAIT_ELEMENT_STATES = [
  { value: "visible",  label: "Hiển thị",       desc: "Element tồn tại + visible" },
  { value: "attached", label: "Trong DOM",      desc: "Element tồn tại trong DOM (dù ẩn)" },
  { value: "hidden",   label: "Ẩn",             desc: "Element ẩn hoặc không visible" },
  { value: "detached", label: "Mất khỏi DOM",   desc: "Element không còn trong DOM" }
];


export const WAIT_NAV_STATES = [
  { value: "load",             label: "load",             desc: "Chờ load event (đầy đủ resource)" },
  { value: "domcontentloaded", label: "domcontentloaded", desc: "Chờ DOM sẵn sàng" },
  { value: "networkidle",      label: "networkidle",      desc: "Chờ network im lặng" }
];


export const WAIT_NET_METHODS = ["any", "GET", "POST", "PUT", "DELETE", "PATCH"];


export const WAIT_STRATEGY_TYPES = [
  { value: "first",    label: "Đầu tiên", desc: "Theo thứ tự trong mảng" },
  { value: "priority", label: "Ưu tiên",  desc: "Sắp xếp theo priority (số nhỏ trước)" }
];


export const WAIT_SELECTOR_DEFAULTS = { selector: "", label: "", priority: 0 };


export const WAIT_DEFAULTS = {
  mode: "element", selector: "", index: 1, state: "visible",
  waitUntil: "load", urlPattern: "", method: "any", statusCode: "",
  selectors: [], interval: 150, requireVisible: true, strategy: "first",
  as: "matched", asLabel: "matchedLabel", defaultValue: null, timeout: 10000
};


export const WAITANY_STRATEGY_TYPES = WAIT_STRATEGY_TYPES;

export const WAITANY_SELECTOR_DEFAULTS = WAIT_SELECTOR_DEFAULTS;


// ============================================================
// CLICK — CONSTANTS (v3.14.1 nested)
// ============================================================
export const CLICK_MODES = [
  { value: "simple",      icon: "👆", label: "Cơ bản",        desc: "Click thông thường" },
  { value: "conditional", icon: "🎯", label: "Có điều kiện",  desc: "Pre-check + wait after" },
  { value: "sequence",    icon: "🎬", label: "Chuỗi",         desc: "Nhiều click liên tiếp" }
];


export const CLICK_MODIFIERS = [
  { key: "ctrl",  label: "Ctrl",  hint: "Ctrl+click → mở tab mới" },
  { key: "shift", label: "Shift", hint: "Shift+click → chọn range" },
  { key: "alt",   label: "Alt",   hint: "Alt+click → download trực tiếp" },
  { key: "meta",  label: "Meta",  hint: "Cmd trên Mac" }
];


export const CLICK_BUTTONS = [
  { value: "left",   label: "Chuột trái" },
  { value: "right",  label: "Chuột phải" },
  { value: "middle", label: "Chuột giữa" }
];


export const CLICK_PRE_STATES = [
  { value: "visible",  label: "Hiển thị",     desc: "Element phải visible" },
  { value: "attached", label: "Trong DOM",    desc: "Chỉ cần có trong DOM" },
  { value: "enabled",  label: "Enabled",      desc: "Không bị disabled" },
  { value: "disabled", label: "Disabled",     desc: "Bị disabled" }
];


export const CLICK_WAIT_KINDS = [
  { value: "none",    label: "Không chờ",      icon: "∅" },
  { value: "time",    label: "Thời gian (ms)", icon: "⏱" },
  { value: "element", label: "Element",        icon: "⏳" },
  { value: "nav",     label: "Page load",      icon: "🚦" },
  { value: "net",     label: "Request HTTP",   icon: "📡" }
];


export const CLICK_PRESETS = [
  { label: "Double click", icon: "2️⃣", sequence: [{ selector: "", index: 1, button: "left", clickCount: 2, modifiers: [], delayBefore: 0, delayAfter: 100 }] },
  { label: "Triple click", icon: "3️⃣", sequence: [{ selector: "", index: 1, button: "left", clickCount: 3, modifiers: [], delayBefore: 0, delayAfter: 100 }] },
  { label: "Ctrl+click",   icon: "🔵", sequence: [{ selector: "", index: 1, button: "left", clickCount: 1, modifiers: ["ctrl"], delayBefore: 0, delayAfter: 100 }] },
  { label: "Shift+click",  icon: "🟣", sequence: [{ selector: "", index: 1, button: "left", clickCount: 1, modifiers: ["shift"], delayBefore: 0, delayAfter: 100 }] },
  { label: "Right click",  icon: "🖱️", sequence: [{ selector: "", index: 1, button: "right", clickCount: 1, modifiers: [], delayBefore: 0, delayAfter: 100 }] },
  { label: "Double+Ctrl",  icon: "⚡", sequence: [{ selector: "", index: 1, button: "left", clickCount: 2, modifiers: ["ctrl"], delayBefore: 0, delayAfter: 100 }] }
];


export const CLICK_SIMPLE_DEFAULTS = {
  selector: "", index: 1, button: "left", clickCount: 1,
  modifiers: [], fallback: [], scrollIntoView: true, trusted: false
};


export const CLICK_CONDITIONAL_DEFAULTS = {
  selector: "", index: 1, button: "left", clickCount: 1,
  modifiers: [], fallback: [], scrollIntoView: true, trusted: false,
  preCondition: { state: "visible", textMatch: "" },
  waitAfter: {
    kind: "none", time: 0, selector: "", state: "visible",
    waitUntil: "load", urlPattern: "", method: "any"
  }
};


export const CLICK_SEQ_STEP_DEFAULTS = {
  selector: "", index: 1, button: "left", clickCount: 1,
  modifiers: [], delayBefore: 0, delayAfter: 100
};


export const CLICK_SEQUENCE_DEFAULTS = { selector: "", index: 1, items: [] };

export const CLICK_SEQ_DEFAULTS = CLICK_SEQ_STEP_DEFAULTS;


export const CLICK_DEFAULTS = {
  mode: "simple",
  simple: { ...CLICK_SIMPLE_DEFAULTS },
  conditional: {
    ...CLICK_CONDITIONAL_DEFAULTS,
    preCondition: { ...CLICK_CONDITIONAL_DEFAULTS.preCondition },
    waitAfter: { ...CLICK_CONDITIONAL_DEFAULTS.waitAfter }
  },
  sequence: { selector: "", index: 1, items: [] }
};


// ============================================================
// INPUT — CONSTANTS (v3.14.1 nested)
// ============================================================
export const INPUT_MODES = [
  { value: "text",     icon: "📝", label: "Text",     desc: "Gõ văn bản" },
  { value: "sequence", icon: "⌨️", label: "Sequence", desc: "Tổ hợp phím" },
  { value: "mixed",    icon: "🎯", label: "Mixed",    desc: "Text + hotkey" }
];


export const INPUT_TEXT_DEFAULTS = { selector: "", index: 1, value: "", clear: true };

export const INPUT_SEQUENCE_DEFAULTS = { selector: "", index: 1, sequence: [] };

export const INPUT_MIXED_DEFAULTS = { selector: "", index: 1, text: "", parseMacros: true };

export const INPUT_SHARED_DEFAULTS = {
  typeDelay: 0, humanLike: false, pressEnter: false, blurAfter: false, trusted: false
};


export const INPUT_DEFAULTS = {
  mode: "text",
  text: { ...INPUT_TEXT_DEFAULTS },
  sequence: { selector: "", index: 1, sequence: [] },
  mixed: { ...INPUT_MIXED_DEFAULTS },
  ...INPUT_SHARED_DEFAULTS
};


// ============================================================
// SET — CONSTANTS
// ============================================================
export const SET_MODES = [
  { value: "value",      icon: "📝", label: "Giá trị",    desc: "Gán giá trị đơn" },
  { value: "multi",      icon: "📋", label: "Nhiều biến", desc: "Gán nhiều biến cùng lúc" },
  { value: "from",       icon: "📤", label: "Từ nguồn",   desc: "Lấy từ workbook/JSON/array" },
  { value: "expression", icon: "🧮", label: "Biểu thức",  desc: "Gán biểu thức {{ }}" }
];


export const SET_VALUE_TYPES = [
  { value: "string",     label: "Chuỗi",         icon: "A" },
  { value: "number",     label: "Số",            icon: "#" },
  { value: "boolean",    label: "Bool",          icon: "✓" },
  { value: "null",       label: "Null",          icon: "∅" },
  { value: "json",       label: "JSON",          icon: "{ }" },
  { value: "expression", label: "Biểu thức {{ }}", icon: "ƒ" }
];


export const SET_PRESETS = [
  { key: "now",   label: "now()",   icon: "🕒", value: "{{ now() }}",  valueType: "expression" },
  { key: "uuid",  label: "uuid()",  icon: "🔑", value: "{{ uuid() }}", valueType: "expression" },
  { key: "empty", label: "empty",   icon: "∅",  value: "",             valueType: "string" },
  { key: "zero",  label: "0",       icon: "0️⃣", value: 0,              valueType: "number" },
  { key: "true",  label: "true",    icon: "✓",  value: true,           valueType: "boolean" },
  { key: "false", label: "false",   icon: "✗",  value: false,          valueType: "boolean" },
  { key: "null",  label: "null",    icon: "∅",  value: null,           valueType: "null" }
];


export const SET_SOURCE_KINDS = [
  { value: "workbook",      label: "Từ bảng tính", desc: "cell / row / col / range", fields: ["expr"] },
  { value: "json_path",     label: "Đường dẫn JSON", desc: "a.b.c hoặc obj.field", fields: ["expr"] },
  { value: "array_index",   label: "Phần tử mảng [i]", desc: "Lấy items[i]", fields: ["expr", "index"] },
  { value: "array_length",  label: "Độ dài mảng", desc: "items.length", fields: ["expr"] },
  { value: "object_keys",   label: "Keys của object", desc: "Object.keys(obj)", fields: ["expr"] },
  { value: "object_values", label: "Values của object", desc: "Object.values(obj)", fields: ["expr"] }
];


export const SET_BINDING_DEFAULTS = {
  id: "", var: "", valueType: "string", value: "", scope: "local", transforms: []
};


export const SET_DEFAULTS = {
  mode: "value", var: "myVar", scope: "local", valueType: "string", value: "",
  transforms: [], assignments: [],
  source: { kind: "json_path", expr: "", index: 0 }, expr: ""
};


// ============================================================
// MATH — CONSTANTS
// ============================================================
export const MATH_MODES = [
  { value: "basic",      icon: "➕", label: "Cơ bản",    desc: "Cộng trừ nhân chia" },
  { value: "function",   icon: "🔢", label: "Hàm",       desc: "round/sqrt/pow..." },
  { value: "compare",    icon: "⚖️", label: "So sánh",   desc: "Trả về bool" },
  { value: "expression", icon: "🧮", label: "Biểu thức", desc: "Tự do {{ }}" }
];


export const MATH_BASIC_OPS = [
  { value: "+",  label: "Cộng (+)",        kind: "arith" },
  { value: "-",  label: "Trừ (−)",         kind: "arith" },
  { value: "*",  label: "Nhân (×)",        kind: "arith" },
  { value: "/",  label: "Chia (÷)",        kind: "arith" },
  { value: "%",  label: "Chia dư (%)",     kind: "arith" },
  { value: "**", label: "Lũy thừa (**)",   kind: "arith" },
  { value: "&",  label: "AND bit (&)",     kind: "bitwise" },
  { value: "|",  label: "OR bit (|)",      kind: "bitwise" },
  { value: "^",  label: "XOR bit (^)",     kind: "bitwise" },
  { value: "<<", label: "Dịch trái (<<)",  kind: "bitwise" },
  { value: ">>", label: "Dịch phải (>>)",  kind: "bitwise" }
];


export const MATH_FUNCTIONS = [
  { group: "Làm tròn", items: [
    { value: "round",   label: "round",   params: 1, desc: "Làm tròn" },
    { value: "floor",   label: "floor",   params: 1, desc: "Làm tròn xuống" },
    { value: "ceil",    label: "ceil",    params: 1, desc: "Làm tròn lên" },
    { value: "trunc",   label: "trunc",   params: 1, desc: "Cắt thập phân" },
    { value: "toFixed", label: "toFixed", params: 2, desc: "Fixed decimals" }
  ]},
  { group: "Lũy thừa / Log", items: [
    { value: "sqrt",  label: "sqrt",  params: 1 }, { value: "cbrt",  label: "cbrt",  params: 1 },
    { value: "pow",   label: "pow",   params: 2 }, { value: "exp",   label: "exp",   params: 1 },
    { value: "log",   label: "log",   params: 1 }, { value: "log2",  label: "log2",  params: 1 },
    { value: "log10", label: "log10", params: 1 }
  ]},
  { group: "Lượng giác", items: [
    { value: "sin",   label: "sin",   params: 1 }, { value: "cos",   label: "cos",   params: 1 },
    { value: "tan",   label: "tan",   params: 1 }, { value: "asin",  label: "asin",  params: 1 },
    { value: "acos",  label: "acos",  params: 1 }, { value: "atan",  label: "atan",  params: 1 },
    { value: "atan2", label: "atan2", params: 2 }
  ]},
  { group: "Tập hợp", items: [
    { value: "min", label: "min", params: -1, desc: "Nhỏ nhất (variadic)" },
    { value: "max", label: "max", params: -1 }, { value: "sum", label: "sum", params: -1 },
    { value: "avg", label: "avg", params: -1 }, { value: "abs", label: "abs", params: 1 }
  ]},
  { group: "Ngẫu nhiên", items: [
    { value: "random",    label: "random",    params: 0 },
    { value: "randomInt", label: "randomInt", params: 2 }
  ]}
];


export const MATH_COMPARE_OPS = [
  { value: "==", label: "Bằng (==)" }, { value: "!=", label: "Khác (!=)" },
  { value: "<",  label: "Nhỏ hơn (<)" }, { value: ">",  label: "Lớn hơn (>)" },
  { value: "<=", label: "Nhỏ hơn/bằng (≤)" }, { value: ">=", label: "Lớn hơn/bằng (≥)" }
];


export const MATH_DEFAULTS = {
  mode: "basic", var: "counter", op: "+", value: 1, output: "same",
  fn: "round", args: [""], left: "", right: "", expr: ""
};


// ============================================================
// FOREACH (4 mode)
// ============================================================
export const FOREACH_MODES = [
  { value: "array",  icon: "📋", label: "Mảng",       desc: "Iterate mảng/iterable" },
  { value: "object", icon: "🗂", label: "Object",     desc: "Duyệt key/value" },
  { value: "range",  icon: "🔢", label: "Range số",   desc: "Lặp từ A → B" },
  { value: "times",  icon: "🔁", label: "Lặp N lần",  desc: "Repeat count lần" }
];


export const FOREACH_ARRAY_DEFAULTS = { list: "", as: "item", indexAs: "", filter: "", limit: 0, reverse: false };

export const FOREACH_OBJECT_DEFAULTS = { expr: "", keyAs: "key", valueAs: "value" };

export const FOREACH_RANGE_DEFAULTS = { from: 1, to: 10, step: 1, as: "i" };

export const FOREACH_TIMES_DEFAULTS = { count: 5, as: "n" };


export const FOREACH_DEFAULTS = {
  mode: "array",
  array: { ...FOREACH_ARRAY_DEFAULTS },
  object: { ...FOREACH_OBJECT_DEFAULTS },
  range: { ...FOREACH_RANGE_DEFAULTS },
  times: { ...FOREACH_TIMES_DEFAULTS },
  maxIter: 10000
};


// ============================================================
// WHILE (3 mode)
// ============================================================
export const WHILE_MODES = [
  { value: "condition", icon: "🔂", label: "Điều kiện",  desc: "Check trước, chạy sau" },
  { value: "doWhile",   icon: "🔄", label: "Do-While",   desc: "Chạy 1 lần rồi check" },
  { value: "until",     icon: "⏳", label: "Until",       desc: "Chạy đến khi cond đúng" }
];


export const WHILE_CONDITION_DEFAULTS = { cond: "{{ count < 10 }}", maxIter: 10000, interval: 0, timeout: 0 };

export const WHILE_DOWHILE_DEFAULTS   = { cond: "{{ count < 10 }}", maxIter: 10000, interval: 0, timeout: 0 };

export const WHILE_UNTIL_DEFAULTS     = { cond: "{{ done === true }}", maxIter: 10000, interval: 0, timeout: 0 };


export const WHILE_DEFAULTS = {
  mode: "condition",
  condition: { ...WHILE_CONDITION_DEFAULTS },
  doWhile: { ...WHILE_DOWHILE_DEFAULTS },
  until: { ...WHILE_UNTIL_DEFAULTS }
};


// ============================================================
// BREAK (2 mode)
// ============================================================
export const BREAK_MODES = [
  { value: "simple",      icon: "⛔", label: "Đơn giản",    desc: "Luôn break" },
  { value: "conditional", icon: "❓", label: "Có điều kiện", desc: "Break khi cond đúng" }
];


export const BREAK_SIMPLE_DEFAULTS = {};

export const BREAK_CONDITIONAL_DEFAULTS = { cond: "{{ item.skip === true }}" };

export const BREAK_DEFAULTS = {
  mode: "simple",
  simple: { ...BREAK_SIMPLE_DEFAULTS },
  conditional: { ...BREAK_CONDITIONAL_DEFAULTS }
};


// ============================================================
// CONTINUE (2 mode)
// ============================================================
export const CONTINUE_MODES = [
  { value: "simple",      icon: "⏭", label: "Đơn giản",    desc: "Luôn continue" },
  { value: "conditional", icon: "❓", label: "Có điều kiện", desc: "Continue khi cond đúng" }
];


export const CONTINUE_SIMPLE_DEFAULTS = {};

export const CONTINUE_CONDITIONAL_DEFAULTS = { cond: "{{ item.invalid === true }}" };

export const CONTINUE_DEFAULTS = {
  mode: "simple",
  simple: { ...CONTINUE_SIMPLE_DEFAULTS },
  conditional: { ...CONTINUE_CONDITIONAL_DEFAULTS }
};


// ============================================================
// CALL (4 mode)
// ============================================================
export const CALL_MODES = [
  { value: "simple",   icon: "📞", label: "Đơn giản",   desc: "Gọi 1 scenario" },
  { value: "output",   icon: "📥", label: "Lưu output", desc: "Gọi + lưu return" },
  { value: "chain",    icon: "⛓", label: "Chuỗi",       desc: "Gọi tuần tự N" },
  { value: "parallel", icon: "⚡", label: "Song song",  desc: "Promise.all N" }
];


export const CALL_SIMPLE_DEFAULTS = { scenario: "", inputs: {} };

export const CALL_OUTPUT_DEFAULTS = { scenario: "", inputs: {}, as: "result" };

export const CALL_CHAIN_DEFAULTS = { steps: [], stopOnError: true };

export const CALL_PARALLEL_DEFAULTS = { calls: [], as: "results", failFast: true };

export const CALL_CHAIN_STEP_DEFAULTS = { scenario: "", inputs: {}, as: "" };

export const CALL_PARALLEL_CALL_DEFAULTS = { scenario: "", inputs: {} };


export const CALL_DEFAULTS = {
  mode: "simple",
  simple: { ...CALL_SIMPLE_DEFAULTS },
  output: { ...CALL_OUTPUT_DEFAULTS },
  chain: { steps: [], stopOnError: true },
  parallel: { calls: [], as: "results", failFast: true }
};


// ============================================================
// RETURN (4 mode)
// ============================================================
export const RETURN_MODES = [
  { value: "empty",       icon: "∅",   label: "Rỗng",         desc: "Return undefined" },
  { value: "value",       icon: "1️⃣",  label: "Giá trị đơn",  desc: "Return 1 giá trị" },
  { value: "object",      icon: "{ }", label: "Object",        desc: "Return object" },
  { value: "conditional", icon: "❓",   label: "Có điều kiện",  desc: "Return theo cond" }
];


export const RETURN_VALUE_TYPES = [
  { value: "string",     label: "Chuỗi",         icon: "A" },
  { value: "number",     label: "Số",            icon: "#" },
  { value: "boolean",    label: "Bool",          icon: "✓" },
  { value: "null",       label: "Null",          icon: "∅" },
  { value: "json",       label: "JSON",          icon: "{ }" },
  { value: "expression", label: "Biểu thức {{ }}", icon: "ƒ" }
];


export const RETURN_EMPTY_DEFAULTS = {};

export const RETURN_VALUE_DEFAULTS = { valueType: "string", value: "" };

export const RETURN_OBJECT_DEFAULTS = { fields: [] };

export const RETURN_CONDITIONAL_DEFAULTS = {
  cond: "{{ error != null }}",
  then: { valueType: "json", value: {} },
  else: { valueType: "json", value: {} }
};

export const RETURN_FIELD_DEFAULTS = { key: "", valueType: "string", value: "" };


export const RETURN_DEFAULTS = {
  mode: "empty",
  empty: {},
  value: { ...RETURN_VALUE_DEFAULTS },
  object: { fields: [] },
  conditional: {
    cond: RETURN_CONDITIONAL_DEFAULTS.cond,
    then: { valueType: "json", value: {} },
    else: { valueType: "json", value: {} }
  }
};


// ============================================================
// THROW (3 mode)
// ============================================================
export const THROW_MODES = [
  { value: "message",    icon: "💬", label: "Message",    desc: "Throw message" },
  { value: "structured", icon: "📦", label: "Structured", desc: "Throw code+meta" },
  { value: "preset",     icon: "⚡", label: "Preset",     desc: "Throw error code có sẵn" }
];


export const THROW_PRESETS = [
  { value: "timeout",    label: "Timeout",    code: "E_TIMEOUT" },
  { value: "selector",   label: "Selector",   code: "E_SELECTOR" },
  { value: "nav",        label: "Navigation", code: "E_NAV" },
  { value: "data",       label: "Data",       code: "E_DATA" },
  { value: "net",        label: "Network",    code: "E_NET" },
  { value: "user",       label: "User",       code: "E_USER" },
  { value: "validation", label: "Validation", code: "E_USER" },
  { value: "internal",   label: "Internal",   code: "E_INTERNAL" }
];


export const THROW_MESSAGE_DEFAULTS = { error: "Lỗi không xác định" };

export const THROW_STRUCTURED_DEFAULTS = { code: "E_USER", message: "", meta: {} };

export const THROW_PRESET_DEFAULTS = { preset: "user", message: "", meta: {} };


export const THROW_DEFAULTS = {
  mode: "message",
  message: { ...THROW_MESSAGE_DEFAULTS },
  structured: { ...THROW_STRUCTURED_DEFAULTS },
  preset: { ...THROW_PRESET_DEFAULTS }
};


// ============================================================
// TRY (4 mode)
// ============================================================
export const TRY_MODES = [
  { value: "simple",      icon: "🛡",  label: "Đơn giản",    desc: "Try + Catch" },
  { value: "withFinally", icon: "🧹",  label: "Có Finally",  desc: "Try + Catch + Finally" },
  { value: "multiCatch",  icon: "🎯",  label: "Multi-Catch", desc: "Nhiều catch theo code" },
  { value: "retryCatch",  icon: "🔃",  label: "Retry-Catch", desc: "Retry tự động trước catch" }
];


export const TRY_SIMPLE_DEFAULTS = { catchAs: "error" };

export const TRY_WITH_FINALLY_DEFAULTS = { catchAs: "error", runFinallyOnSuccess: true };

export const TRY_MULTI_CATCH_DEFAULTS = { catchers: [] };

export const TRY_RETRY_CATCH_DEFAULTS = { retryTimes: 3, retryDelay: 1000, catchAs: "finalError" };

export const TRY_CATCHER_DEFAULTS = { id: "", matchCode: "*", as: "error" };


export const TRY_DEFAULTS = {
  mode: "simple",
  simple: { ...TRY_SIMPLE_DEFAULTS },
  withFinally: { ...TRY_WITH_FINALLY_DEFAULTS },
  multiCatch: { catchers: [] },
  retryCatch: { ...TRY_RETRY_CATCH_DEFAULTS }
};


// ============================================================
// RETRY (4 mode)
// ============================================================
export const RETRY_MODES = [
  { value: "fixed",       icon: "🔁", label: "Cố định",     desc: "Delay cố định" },
  { value: "exponential", icon: "📈", label: "Exponential", desc: "Backoff + jitter" },
  { value: "custom",      icon: "📋", label: "Tùy chỉnh",   desc: "Mảng delay" },
  { value: "until",       icon: "⏳", label: "Until",       desc: "Retry đến khi cond" }
];


export const RETRY_FIXED_DEFAULTS = { times: 3, delay: 500 };

export const RETRY_EXPONENTIAL_DEFAULTS = {
  times: 5, baseDelay: 500, backoff: 1.5, maxDelay: 30000, jitter: 0.2
};

export const RETRY_CUSTOM_DEFAULTS = { delays: [0, 1000, 2000, 5000, 10000], stopOnSuccess: true };

export const RETRY_UNTIL_DEFAULTS = {
  cond: "{{ result !== null }}", maxAttempts: 30, interval: 500, timeout: 60000
};


export const RETRY_DEFAULTS = {
  mode: "fixed",
  fixed: { ...RETRY_FIXED_DEFAULTS },
  exponential: { ...RETRY_EXPONENTIAL_DEFAULTS },
  custom: { delays: [0, 1000, 2000, 5000, 10000], stopOnSuccess: true },
  until: { ...RETRY_UNTIL_DEFAULTS },
  retryIf: "",
  onRetry: []
};


// ============================================================
// ⭐ v3.16.0 — NAVIGATE (3 mode)
// ============================================================
export const NAVIGATE_MODES = [
  { value: "simple",   icon: "🔗", label: "URL",       desc: "Điều hướng URL đầy đủ" },
  { value: "relative", icon: "🔀", label: "Tương đối", desc: "Resolve từ base + path" },
  { value: "history",  icon: "⬅️", label: "History",   desc: "back / forward / reload" }
];


export const NAVIGATE_HISTORY_ACTIONS = [
  { value: "back",       label: "Quay lại (back)",       icon: "◀" },
  { value: "forward",    label: "Tiến tới (forward)",    icon: "▶" },
  { value: "reload",     label: "Tải lại (reload)",      icon: "↻" },
  { value: "reloadHard", label: "Tải lại xóa cache",      icon: "⚡" }
];


export const NAVIGATE_SIMPLE_DEFAULTS = { url: "", waitUntil: "load" };

export const NAVIGATE_RELATIVE_DEFAULTS = { base: "", path: "", waitUntil: "load" };

export const NAVIGATE_HISTORY_DEFAULTS = { action: "back" };


export const NAVIGATE_DEFAULTS = {
  mode: "simple",
  simple: { ...NAVIGATE_SIMPLE_DEFAULTS },
  relative: { ...NAVIGATE_RELATIVE_DEFAULTS },
  history: { ...NAVIGATE_HISTORY_DEFAULTS },
  waitAfter: {
    kind: "none", time: 0, selector: "", state: "visible",
    waitUntil: "load", urlPattern: "", method: "any"
  }
};


// ============================================================
// ⭐ v3.16.0 — SELECT (4 mode)
// ============================================================
export const SELECT_MODES = [
  { value: "value",       icon: "🔤", label: "Theo value",    desc: "Chọn theo attribute value" },
  { value: "label",       icon: "📝", label: "Theo label",    desc: "Chọn theo option text" },
  { value: "optionIndex", icon: "🔢", label: "Theo vị trí",   desc: "Chọn option theo index" },
  { value: "multi",       icon: "📋", label: "Nhiều option",  desc: "Multi-select" }
];


export const SELECT_VALUE_DEFAULTS = { selector: "", index: 1, value: "" };

export const SELECT_LABEL_DEFAULTS = { selector: "", index: 1, label: "" };

export const SELECT_OPTION_INDEX_DEFAULTS = { selector: "", index: 1, optionIndex: 0 };

export const SELECT_MULTI_DEFAULTS = { selector: "", index: 1, values: [] };


export const SELECT_DEFAULTS = {
  mode: "value",
  value: { ...SELECT_VALUE_DEFAULTS },
  label: { ...SELECT_LABEL_DEFAULTS },
  optionIndex: { ...SELECT_OPTION_INDEX_DEFAULTS },
  multi: { ...SELECT_MULTI_DEFAULTS }
};


// ============================================================
// ⭐ v3.16.0 — CHECK (2 mode)
// ============================================================
export const CHECK_MODES = [
  { value: "simple", icon: "☑️", label: "Đơn",   desc: "1 checkbox" },
  { value: "group",  icon: "📋", label: "Nhóm",  desc: "N checkbox" }
];


export const CHECK_ACTIONS = [
  { value: "check",   label: "Tick (bật)",  icon: "✓" },
  { value: "uncheck", label: "Bỏ tick",     icon: "✗" },
  { value: "toggle",  label: "Đảo trạng thái", icon: "⇄" }
];


export const CHECK_SIMPLE_DEFAULTS = { selector: "", index: 1, action: "check" };

export const CHECK_GROUP_DEFAULTS = { checkboxes: [] };

export const CHECK_ITEM_DEFAULTS = { selector: "", index: 1, action: "check" };


export const CHECK_DEFAULTS = {
  mode: "simple",
  simple: { ...CHECK_SIMPLE_DEFAULTS },
  group: { checkboxes: [] }
};


// ============================================================
// ⭐ v3.16.0 — HOVER (3 mode)
// ============================================================
export const HOVER_MODES = [
  { value: "simple",      icon: "🖱️", label: "Cơ bản",       desc: "Hover 1 lần" },
  { value: "conditional", icon: "🎯", label: "Có điều kiện", desc: "Pre-check + wait after" },
  { value: "sequence",    icon: "🎬", label: "Chuỗi",        desc: "Menu nav chuỗi" }
];


export const HOVER_SIMPLE_DEFAULTS = { selector: "", index: 1 };

export const HOVER_CONDITIONAL_DEFAULTS = {
  selector: "", index: 1,
  preCondition: { state: "visible", textMatch: "" },
  waitAfter: {
    kind: "none", time: 0, selector: "", state: "visible",
    waitUntil: "load", urlPattern: "", method: "any"
  }
};

export const HOVER_SEQUENCE_DEFAULTS = { items: [] };

export const HOVER_SEQ_ITEM_DEFAULTS = {
  selector: "", index: 1, delayBefore: 0, delayAfter: 100
};


export const HOVER_DEFAULTS = {
  mode: "simple",
  simple: { ...HOVER_SIMPLE_DEFAULTS },
  conditional: {
    ...HOVER_CONDITIONAL_DEFAULTS,
    preCondition: { ...HOVER_CONDITIONAL_DEFAULTS.preCondition },
    waitAfter: { ...HOVER_CONDITIONAL_DEFAULTS.waitAfter }
  },
  sequence: { items: [] }
};


// ============================================================
// ⭐ v3.16.0 — SCROLL (3 mode)
// ============================================================
export const SCROLL_MODES = [
  { value: "element",  icon: "🎯", label: "Đến element",  desc: "Scroll đến element" },
  { value: "page",     icon: "📄", label: "Trang",        desc: "Scroll page" },
  { value: "infinite", icon: "♾️", label: "Vô hạn",       desc: "Scroll lazy-load" }
];


export const SCROLL_TO_TYPES = [
  { value: "top",     label: "Đầu (top)" },
  { value: "center",  label: "Giữa (center)" },
  { value: "bottom",  label: "Cuối (bottom)" },
  { value: "nearest", label: "Gần nhất (nearest)" }
];


export const SCROLL_BEHAVIORS = [
  { value: "instant", label: "Tức thời" },
  { value: "smooth",  label: "Mượt" }
];


export const SCROLL_PAGE_ACTIONS = [
  { value: "top",    label: "Về đầu trang", icon: "⬆" },
  { value: "bottom", label: "Xuống cuối",   icon: "⬇" },
  { value: "by",     label: "Cuộn N px",    icon: "↕" }
];


export const SCROLL_ELEMENT_DEFAULTS = {
  selector: "", index: 1, to: "center", behavior: "instant"
};

export const SCROLL_PAGE_DEFAULTS = {
  action: "bottom", amount: 500, axis: "y", behavior: "instant"
};

export const SCROLL_INFINITE_DEFAULTS = {
  containerSelector: "", maxScrolls: 50, waitTime: 500,
  stopCond: "", scrollAmount: 800
};


export const SCROLL_DEFAULTS = {
  mode: "element",
  element: { ...SCROLL_ELEMENT_DEFAULTS },
  page: { ...SCROLL_PAGE_DEFAULTS },
  infinite: { ...SCROLL_INFINITE_DEFAULTS }
};


// ============================================================
// ⭐ v3.16.0 — UPLOAD (3 mode)
// ============================================================
export const UPLOAD_MODES = [
  { value: "file",   icon: "📎", label: "1 file",       desc: "Upload 1 file" },
  { value: "multi",  icon: "📚", label: "Nhiều file",   desc: "Upload N file" },
  { value: "base64", icon: "🔢", label: "Base64 inline", desc: "Payload inline" }
];


export const UPLOAD_FILE_DEFAULTS = { selector: "", index: 1, path: "" };

export const UPLOAD_MULTI_DEFAULTS = { selector: "", index: 1, paths: [] };

export const UPLOAD_BASE64_DEFAULTS = {
  selector: "", index: 1, filename: "",
  mime: "application/octet-stream", base64: ""
};


export const UPLOAD_DEFAULTS = {
  mode: "file",
  file: { ...UPLOAD_FILE_DEFAULTS },
  multi: { ...UPLOAD_MULTI_DEFAULTS },
  base64: { ...UPLOAD_BASE64_DEFAULTS }
};


// ============================================================
// ⭐ v3.16.0 — SCREENSHOT (5 mode)
// ============================================================
export const SCREENSHOT_MODES = [
  { value: "viewport", icon: "🖼️", label: "Viewport",  desc: "Chụp vùng hiển thị" },
  { value: "fullpage", icon: "📄", label: "Full page", desc: "Chụp toàn trang (CDP)" },
  { value: "element",  icon: "🎯", label: "Element",   desc: "Chụp 1 element (CDP)" },
  { value: "region",   icon: "⛶", label: "Vùng",      desc: "Chụp vùng rect (CDP)" },
  { value: "sequence", icon: "🎬", label: "Chuỗi",     desc: "Chụp N element (CDP)" }
];


export const SCREENSHOT_FORMATS = [
  { value: "png",  label: "PNG (chất lượng cao)" },
  { value: "jpeg", label: "JPEG (nhỏ hơn)" }
];


export const SCREENSHOT_VIEWPORT_DEFAULTS = { as: "screenshot", format: "png", quality: 80 };

export const SCREENSHOT_FULLPAGE_DEFAULTS = { as: "screenshot", format: "png", quality: 80 };

export const SCREENSHOT_ELEMENT_DEFAULTS = {
  selector: "", index: 1, as: "screenshot", format: "png", quality: 80
};

export const SCREENSHOT_REGION_DEFAULTS = {
  x: 0, y: 0, w: 400, h: 300, as: "screenshot", format: "png", quality: 80
};

export const SCREENSHOT_SEQUENCE_DEFAULTS = { items: [] };

export const SCREENSHOT_SEQ_ITEM_DEFAULTS = {
  selector: "", index: 1, as: "shot", format: "png", quality: 80
};


export const SCREENSHOT_DEFAULTS = {
  mode: "viewport",
  viewport: { ...SCREENSHOT_VIEWPORT_DEFAULTS },
  fullpage: { ...SCREENSHOT_FULLPAGE_DEFAULTS },
  element: { ...SCREENSHOT_ELEMENT_DEFAULTS },
  region: { ...SCREENSHOT_REGION_DEFAULTS },
  sequence: { items: [] }
};


// ============================================================
// ⭐ v3.16.0 — SLEEP (3 mode)
// ============================================================
export const SLEEP_MODES = [
  { value: "fixed",  icon: "⏱️", label: "Cố định",  desc: "Chờ N ms" },
  { value: "random", icon: "🎲", label: "Ngẫu nhiên", desc: "Chờ random trong khoảng" },
  { value: "until",  icon: "⏳", label: "Đến khi",    desc: "Polling đến khi cond" }
];


export const SLEEP_FIXED_DEFAULTS = { ms: 1000 };

export const SLEEP_RANDOM_DEFAULTS = { min: 500, max: 2000 };

export const SLEEP_UNTIL_DEFAULTS = {
  cond: "{{ true }}", maxMs: 30000, interval: 500
};


export const SLEEP_DEFAULTS = {
  mode: "fixed",
  fixed: { ...SLEEP_FIXED_DEFAULTS },
  random: { ...SLEEP_RANDOM_DEFAULTS },
  until: { ...SLEEP_UNTIL_DEFAULTS }
};


// ============================================================
// ⭐ v3.16.0 — LOG (3 mode)
// ============================================================
export const LOG_MODES = [
  { value: "message",    icon: "💬", label: "Message",    desc: "Log 1 message" },
  { value: "structured", icon: "📦", label: "Structured", desc: "Log object JSON" },
  { value: "table",      icon: "📊", label: "Table",      desc: "Log mảng objects" }
];


export const LOG_LEVELS = [
  { value: "debug", label: "Debug", icon: "·" },
  { value: "info",  label: "Info",  icon: "•" },
  { value: "warn",  label: "Warn",  icon: "⚠" },
  { value: "error", label: "Error", icon: "✗" }
];


export const LOG_MESSAGE_DEFAULTS = { level: "info", message: "" };

export const LOG_STRUCTURED_DEFAULTS = { level: "info", label: "", data: {} };

export const LOG_TABLE_DEFAULTS = { level: "info", label: "", data: [] };


export const LOG_DEFAULTS = {
  mode: "message",
  message: { ...LOG_MESSAGE_DEFAULTS },
  structured: { ...LOG_STRUCTURED_DEFAULTS },
  table: { ...LOG_TABLE_DEFAULTS }
};


// ============================================================
// ⭐ v3.17.0 — DIALOG (5 mode) — Tương tác người dùng
// ============================================================

/**
 * 5 mode dialog:
 *   · notify  — non-blocking toast/banner
 *   · alert   — blocking, 1 nút OK
 *   · confirm — blocking, OK/Cancel trả bool
 *   · prompt  — blocking, input + OK/Cancel
 *   · custom  — blocking, N nút (≤ 5) + input optional
 */
export const DIALOG_MODES = [
  { value: "notify",  icon: "🔔", label: "Thông báo",  desc: "Toast không chặn", blocking: false },
  { value: "alert",   icon: "🚨", label: "Cảnh báo",   desc: "Message + OK",     blocking: true },
  { value: "confirm", icon: "❓", label: "Xác nhận",   desc: "OK/Cancel → bool", blocking: true },
  { value: "prompt",  icon: "✏️", label: "Nhập liệu",  desc: "Input + OK/Cancel", blocking: true },
  { value: "custom",  icon: "🎛️", label: "Tùy chỉnh", desc: "N nút + input",    blocking: true }
];


/**
 * Surface = nơi hiển thị dialog.
 * v3.17.0 chỉ support "page" (overlay trong content script).
 * "extension" để dành cho tương lai — không dùng cho v1.
 */
export const DIALOG_SURFACES = [
  { value: "page", label: "Tab đích", desc: "Overlay trên content script" }
];


/**
 * Kind của button — quyết định style + role.
 *   · ok     — nút chính (xanh dương)
 *   · cancel — nút phụ (xám)
 *   · danger — nút nguy hiểm (đỏ)
 */
export const DIALOG_BUTTON_KINDS = [
  { value: "ok",     label: "Chính (OK)",    variant: "primary" },
  { value: "cancel", label: "Phụ (Cancel)",  variant: "" },
  { value: "danger", label: "Nguy hiểm",     variant: "danger" }
];


/**
 * Kind của toast cho mode notify — khớp với notify.js.
 */
export const DIALOG_NOTIFY_KINDS = ["ok", "info", "warn", "error", "busy"];


/**
 * Default button cho mode custom — không có button nào, user tự thêm.
 */
export const DIALOG_BUTTON_DEFAULTS = {
  id: "btn",
  label: "OK",
  kind: "ok",
  value: ""
};


export const DIALOG_INPUT_DEFAULTS = {
  enabled: false,
  placeholder: "",
  initialValue: "",
  password: false
};


/**
 * Shared defaults — áp dụng cho cả 5 mode (top-level params).
 */
export const DIALOG_SHARED_DEFAULTS = {
  surface: "page",
  timeout: 60000,        // 0 = vô hạn (cẩn thận); blocking chỉ định
  as: "dialogResult",
  asAction: "dialogAction",
  defaultValue: null
};


/**
 * Per-mode defaults — nested trong params.<modeName>.
 */

// --- notify (non-blocking) ---
export const DIALOG_NOTIFY_DEFAULTS = {
  kind: "info",            // ok | info | warn | error | busy
  title: "",
  message: "",
  icon: "",                // "" = dùng icon mặc định theo kind
  duration: 5000,          // ms; 0 = persistent (phải tự đóng)
  actions: []              // Array<{ label, kind, value? }> — ≤ 5
};


// --- alert (blocking, 1 nút) ---
export const DIALOG_ALERT_DEFAULTS = {
  title: "",
  message: "",
  icon: "",
  okLabel: "OK"
};


// --- confirm (blocking, 2 nút) ---
export const DIALOG_CONFIRM_DEFAULTS = {
  title: "",
  message: "",
  icon: "",
  okLabel: "Đồng ý",
  cancelLabel: "Hủy",
  okKind: "ok",            // ok | danger
  cancelKind: "cancel"
};


// --- prompt (blocking, input + 2 nút) ---
export const DIALOG_PROMPT_DEFAULTS = {
  title: "",
  message: "",
  icon: "",
  placeholder: "",
  initialValue: "",
  password: false,         // che ký tự (input type=password)
  okLabel: "Đồng ý",
  cancelLabel: "Hủy"
};


// --- custom (blocking, N nút + input optional) ---
export const DIALOG_CUSTOM_DEFAULTS = {
  title: "",
  message: "",
  icon: "",
  buttons: [],             // Array<{ id, label, kind, value? }> — 1..5, id unique
  input: { ...DIALOG_INPUT_DEFAULTS },
  closeOnEsc: true         // ESC đóng → resolve null
};


/**
 * Full defaults — dùng bởi createBlock().
 */
export const DIALOG_DEFAULTS = {
  mode: "alert",
  ...DIALOG_SHARED_DEFAULTS,
  notify:  { ...DIALOG_NOTIFY_DEFAULTS, actions: [] },
  alert:   { ...DIALOG_ALERT_DEFAULTS },
  confirm: { ...DIALOG_CONFIRM_DEFAULTS },
  prompt:  { ...DIALOG_PROMPT_DEFAULTS },
  custom:  {
    ...DIALOG_CUSTOM_DEFAULTS,
    buttons: [],
    input: { ...DIALOG_INPUT_DEFAULTS }
  }
};


// ============================================================
// ⭐ v3.112.0 — SCRIPT (3 mode) — Thực thi JS / TS / App-Game
// ============================================================
export const SCRIPT_MODES = [
  { value: "js",  icon: "📜", label: "JavaScript",  desc: "Chạy JS, trả giá trị" },
  { value: "ts",  icon: "🔷", label: "TypeScript",  desc: "Bỏ type rồi chạy" },
  { value: "app", icon: "🎮", label: "App / Game",  desc: "HTML + CSS + JS overlay" }
];

export const SCRIPT_WORLDS = [
  { value: "auto",     label: "Tự động",  desc: "CDP nếu có · fallback isolated" },
  { value: "page",     label: "Page",     desc: "Main world (CDP) — bỏ qua CSP" },
  { value: "isolated", label: "Isolated", desc: "Content script — không cần CDP" }
];

export const SCRIPT_MOUNTS = [
  { value: "overlay", label: "Overlay toàn màn hình", desc: "Shadow DOM phủ trang" },
  { value: "element", label: "Bên trong element",     desc: "Shadow DOM trong selector" },
  { value: "body",    label: "Thay body",             desc: "Xoá nội dung trang (nguy hiểm)" }
];

export const SCRIPT_JS_DEFAULTS = {
  code: "", args: "{}", as: "result", await: true, world: "auto"
};

export const SCRIPT_TS_DEFAULTS = {
  code: "", args: "{}", as: "result", await: true, world: "auto"
};

export const SCRIPT_APP_DEFAULTS = {
  html: "", css: "", code: "", args: "{}", as: "app",
  mount: "overlay", selector: "", keepAlive: false, world: "page"
};

export const SCRIPT_DEFAULTS = {
  mode: "js",
  js:  { ...SCRIPT_JS_DEFAULTS },
  ts:  { ...SCRIPT_TS_DEFAULTS },
  app: { ...SCRIPT_APP_DEFAULTS }
};

export const SCRIPT_SNIPPETS = {
  js: `const titles = [...document.querySelectorAll("h2")].map(h => h.textContent.trim());
ctx.log("Tìm thấy", titles.length, "tiêu đề");
return { count: titles.length, titles, args };`,
  ts: `interface Product { name: string; price: number }

const items: Product[] = [
  { name: "A", price: 10 },
  { name: "B", price: 25 }
];

const total: number = items.reduce((s: number, p: Product) => s + p.price, 0);
return { count: items.length, total };`,
  app: `// Game mini: bấm để ghi điểm
const wrap = document.createElement("div");
wrap.style.cssText = "padding:24px;font-family:system-ui;text-align:center";
wrap.innerHTML = '<h2 style="margin:0 0 8px">Bấm vào ô vuông!</h2>' +
  '<div id="pad" style="width:220px;height:220px;margin:16px auto;background:#2563eb;' +
  'border-radius:16px;display:flex;align-items:center;justify-content:center;' +
  'font-size:42px;color:#fff;cursor:pointer;user-select:none">0</div>';
ctx.root.appendChild(wrap);

let score = 0;
const pad = wrap.querySelector("#pad");
pad.addEventListener("click", () => { score++; pad.textContent = String(score); });
ctx.onCleanup(() => ctx.log("[game] đã dọn"));
return { mounted: ctx.id };`
};


// ============================================================
// HELPERS
// ============================================================
function countSheets(wb) {
  if (!wb || !Array.isArray(wb.sheets)) return 0;
  return wb.sheets.filter(s => !s.isDoc).length;
}

function countRows(wb) {
  if (!wb || !Array.isArray(wb.sheets) || !wb.sheets.length) return 0;
  const s = wb.sheets.find(x => x.name === wb.activeSheet && !x.isDoc)
         || wb.sheets.find(x => !x.isDoc) || wb.sheets[0];
  return s?.rows || 0;
}

function countCols(wb) {
  if (!wb || !Array.isArray(wb.sheets) || !wb.sheets.length) return 0;
  const s = wb.sheets.find(x => x.name === wb.activeSheet && !x.isDoc)
         || wb.sheets.find(x => !x.isDoc) || wb.sheets[0];
  return s?.cols || 0;
}

function countFilled(wb) {
  if (!wb || !Array.isArray(wb.sheets)) return 0;
  let n = 0;
  for (const s of wb.sheets) { if (s.isDoc) continue; n += Object.keys(s.cells || {}).length; }
  return n;
}

function countReadBindings(p) { return (p?.readBindings || []).filter(r => r.enabled).length; }

function countWriteBindings(p) { return (p?.writeBindings || []).filter(w => w.enabled).length; }


// ============================================================
// BLOCK_DEFS
// ============================================================
export const BLOCK_DEFS = {
  // ============================================================
  // WEB
  // ============================================================
  navigate: {
    group: "Web", icon: "🌐", label: "Điều hướng",
    fields: [],
    summary: (p) => {
      const mode = p.mode || "simple";
      switch (mode) {
        case "simple":   return p.simple?.url || "(chưa có URL)";
        case "relative": {
          const base = String(p.relative?.base || "").slice(0, 30);
          const path = p.relative?.path || "?";
          return base ? `${base} + ${path}` : path;
        }
        case "history":  return `history · ${p.history?.action || "back"}`;
        default:         return "?";
      }
    }
  },

  click: {
    group: "Web", icon: "👆", label: "Click", fields: [],
    summary: (p) => {
      const mode = p.mode || "simple";
      if (mode === "sequence") {
        const seq = p.sequence && typeof p.sequence === "object" ? p.sequence : {};
        const n = Array.isArray(seq.items) ? seq.items.length : 0;
        const fb = seq.selector ? ` · fb:${seq.selector}` : "";
        return `${n} click${n !== 1 ? "s" : ""} liên tiếp${fb}`;
      }
      const sub = (p[mode] && typeof p[mode] === "object" && !Array.isArray(p[mode])) ? p[mode] : {};
      const sel = sub.selector || "?";
      const idx = sub.index > 1 ? ` [${sub.index}]` : "";
      if (mode === "conditional") {
        const w = sub.waitAfter?.kind && sub.waitAfter.kind !== "none" ? ` · wait:${sub.waitAfter.kind}` : "";
        return `${sel}${idx}${w}`;
      }
      const mods = Array.isArray(sub.modifiers) && sub.modifiers.length ? ` · ${sub.modifiers.join("+")}` : "";
      const cnt = sub.clickCount > 1 ? ` ×${sub.clickCount}` : "";
      return `${sel}${idx}${mods}${cnt}`;
    }
  },

  input: {
    group: "Web", icon: "⌨️", label: "Nhập liệu / Hotkey", fields: [],
    summary: (p) => {
      const mode = p.mode || "text";
      const sub = (p[mode] && typeof p[mode] === "object" && !Array.isArray(p[mode])) ? p[mode] : {};
      const sel = sub.selector || "(focus)";
      const idx = sub.index > 1 ? ` [${sub.index}]` : "";
      if (mode === "sequence") {
        const n = Array.isArray(sub.sequence) ? sub.sequence.length : 0;
        return `${sel}${idx} · ${n} phím`;
      }
      if (mode === "mixed") {
        const t = String(sub.text || "").trim().slice(0, 40);
        return `${sel}${idx} · ${t || "(trống)"}${t.length >= 40 ? "…" : ""}`;
      }
      return `${sel}${idx} = ${sub.value || "?"}`;
    }
  },

  select: {
    group: "Web", icon: "📋", label: "Chọn dropdown",
    fields: [],
    summary: (p) => {
      const mode = p.mode || "value";
      const sub = (p[mode] && typeof p[mode] === "object" && !Array.isArray(p[mode])) ? p[mode] : {};
      const sel = sub.selector || "?";
      const idx = sub.index > 1 ? ` [${sub.index}]` : "";
      switch (mode) {
        case "value":       return `${sel}${idx} = ${sub.value ?? "?"}`;
        case "label":       return `${sel}${idx} → "${sub.label ?? "?"}"`;
        case "optionIndex": return `${sel}${idx} · option#${sub.optionIndex ?? 0}`;
        case "multi":       return `${sel}${idx} · ${(sub.values || []).length} values`;
        default:            return sel;
      }
    }
  },

  check: {
    group: "Web", icon: "☑️", label: "Tick checkbox",
    fields: [],
    summary: (p) => {
      const mode = p.mode || "simple";
      if (mode === "group") {
        const list = Array.isArray(p.group?.checkboxes) ? p.group.checkboxes : [];
        return `${list.length} checkbox`;
      }
      const sub = p.simple || {};
      const sel = sub.selector || "?";
      const idx = sub.index > 1 ? ` [${sub.index}]` : "";
      return `${sel}${idx} · ${sub.action || "check"}`;
    }
  },

  hover: {
    group: "Web", icon: "🖱️", label: "Hover",
    fields: [],
    summary: (p) => {
      const mode = p.mode || "simple";
      if (mode === "sequence") {
        const n = Array.isArray(p.sequence?.items) ? p.sequence.items.length : 0;
        return `${n} hover${n !== 1 ? "s" : ""} liên tiếp`;
      }
      const sub = (p[mode] && typeof p[mode] === "object" && !Array.isArray(p[mode])) ? p[mode] : {};
      const sel = sub.selector || "?";
      const idx = sub.index > 1 ? ` [${sub.index}]` : "";
      if (mode === "conditional") {
        const w = sub.waitAfter?.kind && sub.waitAfter.kind !== "none" ? ` · wait:${sub.waitAfter.kind}` : "";
        return `${sel}${idx}${w}`;
      }
      return `${sel}${idx}`;
    }
  },

  scroll: {
    group: "Web", icon: "📜", label: "Cuộn",
    fields: [],
    summary: (p) => {
      const mode = p.mode || "element";
      switch (mode) {
        case "element": {
          const sub = p.element || {};
          const sel = sub.selector || "?";
          const idx = sub.index > 1 ? ` [${sub.index}]` : "";
          return `${sel}${idx} · ${sub.to || "center"}`;
        }
        case "page": {
          const sub = p.page || {};
          const act = sub.action || "bottom";
          if (act === "by") return `page · ${sub.axis || "y"}=${sub.amount || 0}px`;
          return `page · ${act}`;
        }
        case "infinite": {
          const sub = p.infinite || {};
          const cont = sub.containerSelector ? ` · ${sub.containerSelector.slice(0, 25)}` : "";
          return `∞ · ${sub.maxScrolls || 50} scrolls${cont}`;
        }
        default: return "?";
      }
    }
  },

  wait: {
    group: "Web", icon: "⏱️", label: "Chờ",
    fields: [{ key: "_waitUI", label: "Cấu hình wait", type: "waitUI" }],
    summary: (p) => {
      const mode = p.mode || "element";
      switch (mode) {
        case "element": {
          const s = p.selector || "?";
          const st = p.state || "visible";
          const idx = p.index > 1 ? ` [${p.index}]` : "";
          return `${s}${idx} · ${st}`;
        }
        case "nav":   return `page · ${p.waitUntil || "load"}`;
        case "net":   return `${p.method || "any"} ${p.urlPattern || "?"}`;
        case "any": {
          const sels = Array.isArray(p.selectors) ? p.selectors : [];
          const n = sels.length;
          if (n === 0) return "(chưa có selector)";
          const t = Number(p.timeout) || 5000;
          const tStr = t >= 1000 ? `${(t / 1000).toFixed(1)}s` : `${t}ms`;
          const labels = sels.slice(0, 2).map(s => s.label || s.selector || "?").filter(Boolean);
          const preview = labels.join(", ");
          const more = n > 2 ? ` +${n - 2}` : "";
          return `${n} selector · ${tStr}${preview ? ` · ${preview}${more}` : ""}`;
        }
        default: return "?";
      }
    }
  },

  waitFor: {
    group: "Web", icon: "⏳", label: "Chờ phần tử", hidden: true,
    fields: [
      { key: "selector", label: "Selector", type: "text", required: true },
      INDEX_FIELD,
      { key: "state", label: "Trạng thái", type: "select",
        options: ["visible","attached","hidden","detached"], default: "visible" },
      { key: "timeout", label: "Timeout (ms)", type: "number", default: 10000 }
    ],
    summary: (p) => `${p.selector || "?"}${p.index > 1 ? ` [${p.index}]` : ""}`
  },
  waitNav: {
    group: "Web", icon: "🚦", label: "Chờ tải trang", hidden: true,
    fields: [{ key: "timeout", label: "Timeout (ms)", type: "number", default: 30000 }],
    summary: (p) => `${p.timeout || 30000}ms`
  },
  waitNet: {
    group: "Web", icon: "📡", label: "Chờ API", hidden: true,
    fields: [
      { key: "urlPattern", label: "URL pattern (regex)", type: "text", required: true },
      { key: "method", label: "Method", type: "select",
        options: ["any","GET","POST","PUT","DELETE","PATCH"], default: "any" },
      { key: "statusCode", label: "Status code (regex)", type: "text" },
      { key: "timeout", label: "Timeout (ms)", type: "number", default: 30000 }
    ],
    summary: (p) => `${p.method || "any"} ${p.urlPattern || "?"}`
  },
  waitAny: {
    group: "Web", icon: "🔔", label: "Chờ nhiều selector", hidden: true,
    fields: [{ key: "_waitAnyUI", label: "Selectors", type: "waitAnyUI" }],
    summary: (p) => {
      const sels = Array.isArray(p.selectors) ? p.selectors : [];
      const n = sels.length;
      if (n === 0) return "(chưa có selector)";
      const t = Number(p.timeout) || 5000;
      const tStr = t >= 1000 ? `${(t / 1000).toFixed(1)}s` : `${t}ms`;
      const labels = sels.slice(0, 2).map(s => s.label || s.selector || "?").filter(Boolean);
      const preview = labels.join(", ");
      const more = n > 2 ? ` +${n - 2}` : "";
      return `${n} selector · ${tStr}${preview ? ` · ${preview}${more}` : ""}`;
    }
  },

  extract: {
    group: "Web", icon: "📥", label: "Trích xuất",
    fields: [{ key: "_extractUI", label: "Bindings", type: "extractUI" }],
    summary: (p) => {
      const bindings = Array.isArray(p.extractBindings) ? p.extractBindings : [];
      const enabled = bindings.filter(b => b.enabled !== false);
      const n = enabled.length;
      if (n === 0) return "(chưa có binding)";
      const names = enabled.slice(0, 3).map(b => b.as).filter(Boolean);
      const preview = names.join(", ");
      const more = n > 3 ? ` +${n - 3}` : "";
      return `${n} binding${n !== 1 ? "s" : ""}${preview ? ` → {{ ${preview}${more} }}` : ""}`;
    }
  },

  upload: {
    group: "Web", icon: "📎", label: "Upload file",
    fields: [],
    summary: (p) => {
      const mode = p.mode || "file";
      const sub = (p[mode] && typeof p[mode] === "object" && !Array.isArray(p[mode])) ? p[mode] : {};
      const sel = sub.selector || "?";
      const idx = sub.index > 1 ? ` [${sub.index}]` : "";
      switch (mode) {
        case "file":   return `${sel}${idx} ← ${sub.path || "?"}`;
        case "multi":  return `${sel}${idx} ← ${(sub.paths || []).length} file`;
        case "base64": return `${sel}${idx} ← ${sub.filename || "(inline)"}`;
        default:       return sel;
      }
    }
  },

  screenshot: {
    group: "Web", icon: "📸", label: "Chụp ảnh",
    fields: [],
    summary: (p) => {
      const mode = p.mode || "viewport";
      switch (mode) {
        case "viewport": return `viewport → {{ ${p.viewport?.as || "screenshot"} }}`;
        case "fullpage": return `full page → {{ ${p.fullpage?.as || "screenshot"} }} ⚠CDP`;
        case "element":  return `${p.element?.selector || "?"} → {{ ${p.element?.as || "screenshot"} }} ⚠CDP`;
        case "region":   return `${p.region?.w || 0}×${p.region?.h || 0} @ (${p.region?.x || 0},${p.region?.y || 0}) ⚠CDP`;
        case "sequence": {
          const n = Array.isArray(p.sequence?.items) ? p.sequence.items.length : 0;
          return `${n} element ⚠CDP`;
        }
        default: return "?";
      }
    }
  },

  // ============================================================
  // DATA
  // ============================================================
  set: {
    group: "Data", icon: "📝", label: "Gán biến",
    fields: [{ key: "_setUI", label: "Cấu hình gán", type: "setUI" }],
    summary: (p) => {
      const mode = p.mode || "value";
      const scope = p.scope === "global" ? " (global)" : "";
      switch (mode) {
        case "multi": {
          const n = Array.isArray(p.assignments) ? p.assignments.length : 0;
          return `${n} biến${scope}`;
        }
        case "from": {
          const v = p.var || "?";
          const k = p.source?.kind || "?";
          return `${v} ← ${k}${scope}`;
        }
        case "expression": {
          const v = p.var || "?";
          const e = String(p.expr || "").slice(0, 30);
          return `${v} = ${e}${e.length >= 30 ? "…" : ""}${scope}`;
        }
        default: {
          const v = p.var || "?";
          const t = p.valueType || "string";
          const val = p.value == null ? "null"
            : typeof p.value === "object" ? JSON.stringify(p.value).slice(0, 25)
            : String(p.value).slice(0, 25);
          return `${v} = ${val}${scope} · ${t}`;
        }
      }
    }
  },

  math: {
    group: "Data", icon: "🧮", label: "Tính toán",
    fields: [{ key: "_mathUI", label: "Cấu hình tính toán", type: "mathUI" }],
    summary: (p) => {
      const mode = p.mode || "basic";
      const v = p.var || "?";
      switch (mode) {
        case "function": {
          const fn = p.fn || "round";
          const n = Array.isArray(p.args) ? p.args.length : 0;
          return `${v} = ${fn}(${n} arg${n !== 1 ? "s" : ""})`;
        }
        case "compare": {
          const l = String(p.left || "?").slice(0, 12);
          const r = String(p.right || "?").slice(0, 12);
          return `${v} = ${l} ${p.op || "=="} ${r}`;
        }
        case "expression": {
          const e = String(p.expr || "").slice(0, 35);
          return `${v} = ${e}${e.length >= 35 ? "…" : ""}`;
        }
        default: {
          const out = p.output === "new" ? " → new" : "";
          return `${v} ${p.op || "+"}= ${p.value ?? "?"}${out}`;
        }
      }
    }
  },

  table: {
    group: "Data", icon: "📊", label: "Bảng tính",
    fields: [
      { key: "as", label: "Lưu vào biến", type: "text", required: true, default: "table",
        placeholder: "table",
        hint: "Biến chứa workbook. Truy xuất qua helper: cell(), row(), col(), range(), dataRows()" },
      { key: "_sheetUI", label: "Nội dung bảng tính", type: "sheetUI",
        hint: "Bấm nút để mở trình soạn bảng tính (đa sheet, copy/paste từ Excel)" }
    ],
    summary: (p) => {
      const sheets = countSheets(p.workbook);
      const cells = countFilled(p.workbook);
      const rows = countRows(p.workbook);
      const cols = countCols(p.workbook);
      const r = countReadBindings(p);
      const w = countWriteBindings(p);
      const badges = [];
      if (r > 0) badges.push(`${r}R`);
      if (w > 0) badges.push(`${w}W`);
      const badgeStr = badges.length ? " · " + badges.join(" ") : "";
      return `${p.as || "?"} · ${sheets} sheet · ${rows}×${cols} · ${cells} ô${badgeStr}`;
    }
  },

  // ============================================================
  // CONTROL
  // ============================================================
  if: {
    group: "Control", icon: "❓", label: "If", endLabel: "End If",
    containers: [
      { path: "branches", kind: "list", itemLabelPrefix: "Else if",
        itemBodyKey: "do", addLabel: "Thêm Else if", minItems: 1 },
      { path: "default", label: "Else (default)" }
    ],
    fields: [
      { key: "_ifUI", label: "Điều kiện", type: "ifUI",
        hint: "Editor điều kiện — render qua panel if.js" }
    ],
    summary: (p) => {
      const branches = Array.isArray(p.branches) ? p.branches : [];
      const n = branches.length;
      if (n === 0) return "(chưa có điều kiện)";
      if (n === 1) {
        const c = branches[0].cond || "?";
        return c.length > 60 ? c.slice(0, 60) + "…" : c;
      }
      const first = branches[0].cond || "?";
      const firstShort = first.length > 40 ? first.slice(0, 40) + "…" : first;
      return `${n} branches · if: ${firstShort}`;
    }
  },

  forEach: {
    group: "Control", icon: "🔁", label: "For Each", endLabel: "End For",
    containers: [{ path: "do", label: "Body" }],
    fields: [],
    summary: (p) => {
      const mode = p.mode || "array";
      switch (mode) {
        case "array": {
          const a = p.array || {};
          const as = a.as || "item";
          const list = String(a.list || "?").slice(0, 30);
          const idx = a.indexAs ? `, ${a.indexAs}` : "";
          const flt = a.filter ? " · filter" : "";
          return `${as}${idx} in ${list}${flt}`;
        }
        case "object": {
          const o = p.object || {};
          return `${o.keyAs || "key"}, ${o.valueAs || "value"} in ${String(o.expr || "?").slice(0, 30)}`;
        }
        case "range": {
          const r = p.range || {};
          return `${r.as || "i"} in ${r.from ?? 1}..${r.to ?? 10} step ${r.step ?? 1}`;
        }
        case "times": {
          const t = p.times || {};
          return `${t.as || "n"} × ${t.count ?? 5}`;
        }
        default: return "?";
      }
    }
  },

  while: {
    group: "Control", icon: "🔂", label: "While", endLabel: "End While",
    containers: [{ path: "do", label: "Body" }],
    fields: [],
    summary: (p) => {
      const mode = p.mode || "condition";
      const sub = p[mode] || {};
      const c = String(sub.cond || "?").slice(0, 40);
      const interval = Number(sub.interval) || 0;
      const suffix = interval > 0 ? ` · ${interval}ms` : "";
      return `${mode}: ${c}${suffix}`;
    }
  },

  break: {
    group: "Control", icon: "⛔", label: "Break",
    fields: [],
    summary: (p) => {
      const mode = p.mode || "simple";
      if (mode === "conditional") return `if ${String(p.conditional?.cond || "?").slice(0, 40)}`;
      return "break";
    }
  },

  continue: {
    group: "Control", icon: "⏭️", label: "Continue",
    fields: [],
    summary: (p) => {
      const mode = p.mode || "simple";
      if (mode === "conditional") return `if ${String(p.conditional?.cond || "?").slice(0, 40)}`;
      return "continue";
    }
  },

  call: {
    group: "Control", icon: "📞", label: "Call Scenario",
    fields: [],
    summary: (p) => {
      const mode = p.mode || "simple";
      switch (mode) {
        case "simple":   return p.simple?.scenario || "?";
        case "output":   return `${p.output?.scenario || "?"} → {{ ${p.output?.as || "?"} }}`;
        case "chain": {
          const n = Array.isArray(p.chain?.steps) ? p.chain.steps.length : 0;
          return `chain ${n} call${n !== 1 ? "s" : ""}`;
        }
        case "parallel": {
          const n = Array.isArray(p.parallel?.calls) ? p.parallel.calls.length : 0;
          const as = p.parallel?.as || "?";
          return `⚡ ${n} song song → {{ ${as} }}`;
        }
        default: return "?";
      }
    }
  },

  return: {
    group: "Control", icon: "↩️", label: "Return",
    fields: [],
    summary: (p) => {
      const mode = p.mode || "empty";
      switch (mode) {
        case "empty":       return "return";
        case "value": {
          const v = p.value || {};
          const val = v.value == null ? "null"
            : typeof v.value === "object" ? JSON.stringify(v.value).slice(0, 25)
            : String(v.value).slice(0, 25);
          return `return ${val} · ${v.valueType || "string"}`;
        }
        case "object": {
          const n = Array.isArray(p.object?.fields) ? p.object.fields.length : 0;
          return `return {${n} field${n !== 1 ? "s" : ""}}`;
        }
        case "conditional":
          return `return if ${String(p.conditional?.cond || "?").slice(0, 30)}`;
        default: return "return";
      }
    }
  },

  throw: {
    group: "Control", icon: "💥", label: "Throw",
    fields: [],
    summary: (p) => {
      const mode = p.mode || "message";
      switch (mode) {
        case "message":    return String(p.message?.error || "?").slice(0, 50);
        case "structured": return `[${p.structured?.code || "?"}] ${String(p.structured?.message || "").slice(0, 30)}`;
        case "preset":     return `preset:${p.preset?.preset || "?"}`;
        default: return "throw";
      }
    }
  },

  switch: {
    group: "Control", icon: "🔀", label: "Switch", endLabel: "End Switch",
    hidden: true,
    containers: [{ path: "cases", label: "Cases" }],
    fields: [
      { key: "expr", label: "Biểu thức", type: "text", required: true, default: "{{ value }}" },
      { key: "cases", label: "Cases (JSON)", type: "text", default: "[]" }
    ],
    summary: (p) => p.expr || "?"
  },

  // ============================================================
  // EXCEPTION
  // ============================================================
  try: {
    group: "Exception", icon: "🛡️", label: "Try / Catch", endLabel: "End Try",
    containers: [
      { path: "do", label: "Try" },
      { path: "finally", label: "Finally" },
      { path: "catch.do", label: "Catch (simple)" },
      { path: "multiCatch.catchers", kind: "list", itemLabelPrefix: "Catch",
        itemBodyKey: "do", itemCondKey: "matchCode", addLabel: "Thêm Catch", minItems: 0 }
    ],
    fields: [],
    summary: (p) => {
      const mode = p.mode || "simple";
      switch (mode) {
        case "simple":      return `catch → {{ ${p.simple?.catchAs || "error"} }}`;
        case "withFinally": return `catch → {{ ${p.withFinally?.catchAs || "error"} }} + finally`;
        case "multiCatch": {
          const n = Array.isArray(p.multiCatch?.catchers) ? p.multiCatch.catchers.length : 0;
          return `${n} catcher${n !== 1 ? "s" : ""}`;
        }
        case "retryCatch":  return `retry ${p.retryCatch?.retryTimes || 3}x → {{ ${p.retryCatch?.catchAs || "finalError"} }}`;
        default: return "try";
      }
    }
  },

  retry: {
    group: "Exception", icon: "🔃", label: "Retry", endLabel: "End Retry",
    containers: [
      { path: "do", label: "Body" },
      { path: "onRetry", label: "On Retry" }
    ],
    fields: [],
    summary: (p) => {
      const mode = p.mode || "fixed";
      switch (mode) {
        case "fixed":       return `${p.fixed?.times || 3}x · ${p.fixed?.delay || 500}ms`;
        case "exponential": return `${p.exponential?.times || 5}x · backoff ${p.exponential?.backoff || 1.5}`;
        case "custom": {
          const n = Array.isArray(p.custom?.delays) ? p.custom.delays.length : 0;
          return `${n} delay${n !== 1 ? "s" : ""}`;
        }
        case "until":       return `until · ${String(p.until?.cond || "?").slice(0, 30)}`;
        default: return "retry";
      }
    }
  },

  // ============================================================
  // ⭐ v3.17.0 — INTERACTION (dialog master)
  // ============================================================
  dialog: {
    group: "Interaction", icon: "💬", label: "Hộp thoại",
    fields: [],
    summary: (p) => {
      const mode = p.mode || "alert";
      const sub = (p[mode] && typeof p[mode] === "object" && !Array.isArray(p[mode])) ? p[mode] : {};
      const msg = String(sub.message || "").slice(0, 50);
      const msgShort = msg + (String(sub.message || "").length > 50 ? "…" : "");
      switch (mode) {
        case "notify": {
          const kind = sub.kind || "info";
          const n = Array.isArray(sub.actions) ? sub.actions.length : 0;
          const actStr = n > 0 ? ` · ${n} action${n !== 1 ? "s" : ""}` : "";
          return `[${kind}] ${msgShort || "(trống)"}${actStr}`;
        }
        case "alert":   return `alert · ${msgShort || "(trống)"}`;
        case "confirm": return `confirm · ${msgShort || "(trống)"}`;
        case "prompt":  return `prompt · ${msgShort || "(trống)"}`;
        case "custom": {
          const n = Array.isArray(sub.buttons) ? sub.buttons.length : 0;
          const inp = sub.input?.enabled ? " + input" : "";
          return `custom · ${n} nút${inp}${msgShort ? ` · ${msgShort}` : ""}`;
        }
        default: return "?";
      }
    }
  },

  // ============================================================
  // UTILITY
  // ============================================================
  log: {
    group: "Utility", icon: "💬", label: "Ghi log",
    fields: [],
    summary: (p) => {
      const mode = p.mode || "message";
      const sub = (p[mode] && typeof p[mode] === "object" && !Array.isArray(p[mode])) ? p[mode] : {};
      const lvl = sub.level || "info";
      switch (mode) {
        case "message":    return `[${lvl}] ${String(sub.message || "").slice(0, 60)}`;
        case "structured": return `[${lvl}] ${sub.label || "data"}`;
        case "table": {
          const n = Array.isArray(sub.data) ? sub.data.length : 0;
          return `[${lvl}] ${sub.label || "table"} · ${n} row`;
        }
        default: return lvl;
      }
    }
  },

  sleep: {
    group: "Utility", icon: "😴", label: "Chờ (sleep)",
    fields: [],
    summary: (p) => {
      const mode = p.mode || "fixed";
      switch (mode) {
        case "fixed":  return `${p.fixed?.ms || 0}ms`;
        case "random": return `random ${p.random?.min || 0}–${p.random?.max || 0}ms`;
        case "until":  return `until · ${String(p.until?.cond || "?").slice(0, 30)}`;
        default: return "?";
      }
    }
  },

  // ⭐ v3.112.0 — thực thi JS/TS/App-Game trên tab đích
  script: {
    group: "Utility", icon: "🧩", label: "Chạy Script (JS/TS)",
    fields: [],
    summary: (p) => {
      const mode = p.mode || "js";
      if (mode === "app") {
        const sub = p.app || {};
        const parts = [];
        if (sub.html) parts.push("HTML");
        if (sub.css) parts.push("CSS");
        if (sub.code) parts.push("JS");
        const keep = sub.keepAlive ? " · keep" : "";
        return `app · ${sub.mount || "overlay"} · ${parts.join("+") || "rỗng"}${keep}`;
      }
      const sub = p[mode] || {};
      const src = String(sub.code ?? p.code ?? "");
      const first = src.split(/\r?\n/).find(l => l.trim()) || "(rỗng)";
      const t = first.trim();
      return `${mode} · ${t.slice(0, 34)}${t.length > 34 ? "…" : ""}`;
    }
  }
};


// ⭐ v3.20.1 — Generic migration registry (P2 refactor master).
//  · 27 hàm is*/migrate* riêng lẻ GIỮ NGUYÊN (backward-compat).
//  · Bảng này chỉ là index table-driven để code mới gọi 1 cửa:
//      migrateFlatToNested(step) / isNestedStep(step).
//  · Idempotent — ủy thác 100% cho hàm chuyên biệt từng type.

// ============================================================
// FACTORY — BINDINGS
// ============================================================
export function createReadBinding(overrides = {}) {
  return { ...READ_BINDING_DEFAULTS, id: makeId("r"), ...overrides };
}

export function createWriteBinding(overrides = {}) {
  return { ...WRITE_BINDING_DEFAULTS, id: makeId("w"), ...overrides };
}


export function createExtractBinding(overrides = {}) {
  const base = {
    ...EXTRACT_BINDING_DEFAULTS, id: makeId("x"),
    tableOptions: { ...EXTRACT_BINDING_DEFAULTS.tableOptions },
    formOptions: { ...EXTRACT_BINDING_DEFAULTS.formOptions },
    metaFields: [...EXTRACT_BINDING_DEFAULTS.metaFields],
    listFields: [], transforms: []
  };
  return {
    ...base, ...overrides,
    tableOptions: { ...base.tableOptions, ...(overrides.tableOptions || {}) },
    formOptions: { ...base.formOptions, ...(overrides.formOptions || {}) },
    metaFields: Array.isArray(overrides.metaFields) ? overrides.metaFields : base.metaFields,
    listFields: Array.isArray(overrides.listFields) ? overrides.listFields : base.listFields,
    transforms: Array.isArray(overrides.transforms) ? overrides.transforms : base.transforms
  };
}


export function createIfBranch(overrides = {}) {
  return { ...IF_BRANCH_DEFAULTS, id: makeId("br"), ...overrides };
}


export function createWaitSelector(overrides = {}) {
  return { ...WAIT_SELECTOR_DEFAULTS, ...overrides };
}

export const createWaitAnySelector = createWaitSelector;


export function createClickModeDefaults(mode) {
  switch (mode) {
    case "simple":      return JSON.parse(JSON.stringify(CLICK_SIMPLE_DEFAULTS));
    case "conditional": return JSON.parse(JSON.stringify(CLICK_CONDITIONAL_DEFAULTS));
    case "sequence":    return { selector: "", index: 1, items: [] };
    default:            return JSON.parse(JSON.stringify(CLICK_SIMPLE_DEFAULTS));
  }
}


export function createInputModeDefaults(mode) {
  switch (mode) {
    case "text":     return JSON.parse(JSON.stringify(INPUT_TEXT_DEFAULTS));
    case "sequence": return { selector: "", index: 1, sequence: [] };
    case "mixed":    return JSON.parse(JSON.stringify(INPUT_MIXED_DEFAULTS));
    default:         return JSON.parse(JSON.stringify(INPUT_TEXT_DEFAULTS));
  }
}


export function createSetBinding(overrides = {}) {
  return { ...SET_BINDING_DEFAULTS, id: makeId("sb"), ...overrides };
}


export function createClickSeqStep(overrides = {}) {
  return { ...CLICK_SEQ_STEP_DEFAULTS, ...overrides };
}


export function createCallChainStep(overrides = {}) {
  return { ...CALL_CHAIN_STEP_DEFAULTS, ...overrides };
}

export function createCallParallelCall(overrides = {}) {
  return { ...CALL_PARALLEL_CALL_DEFAULTS, ...overrides };
}

export function createReturnField(overrides = {}) {
  return { ...RETURN_FIELD_DEFAULTS, ...overrides };
}

export function createTryCatcher(overrides = {}) {
  return { ...TRY_CATCHER_DEFAULTS, id: makeId("cat"), ...overrides };
}


// ⭐ v3.16.0 — factories cho 9 action
export function createCheckItem(overrides = {}) {
  return { ...CHECK_ITEM_DEFAULTS, ...overrides };
}

export function createHoverSeqItem(overrides = {}) {
  return { ...HOVER_SEQ_ITEM_DEFAULTS, ...overrides };
}

export function createScreenshotSeqItem(overrides = {}) {
  return { ...SCREENSHOT_SEQ_ITEM_DEFAULTS, ...overrides };
}


// ⭐ v3.17.0 — factory cho dialog
export function createDialogButton(overrides = {}) {
  return {
    ...DIALOG_BUTTON_DEFAULTS,
    id: makeId("btn"),
    ...overrides
  };
}
