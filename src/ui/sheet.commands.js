// ============================================================
// PenAutoWeb — Sheet IDE: Command Registry (v3.62.0 · P7 seed)
// Một nguồn lệnh duy nhất: { id, label, icon, excelTab, excelGroup,
// order, keytip, shortcut, handler } → render ribbon từ dữ liệu.
// Module thuần (không chạm DOM toàn cục) để test được bằng Node.
// ============================================================

const SVG = (body) =>
  '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" ' +
  'stroke="currentColor" stroke-width="1.3" stroke-linecap="round" ' +
  'stroke-linejoin="round">' + body + "</svg>";

const ICON = {
  import: SVG('<path d="M8 2v7M5.5 6.5L8 9l2.5-2.5"/><path d="M2 11v2h12v-2"/>'),
  sortAsc: SVG('<path d="M4 13V3M2 5l2-2 2 2"/><path d="M9 5h5M9 8h4M9 11h3"/>'),
  filter: SVG('<path d="M2 3h12l-4.5 5.5V14L6.5 12V8.5L2 3z"/>'),
  textToCols: SVG('<rect x="1" y="3" width="5" height="10"/><path d="M8 8h5M11 5l3 3-3 3"/>'),
  removeDupes: SVG('<rect x="2" y="2" width="8" height="3" rx="1"/><rect x="2" y="9" width="8" height="3" rx="1"/><path d="M12 10l3 3M15 10l-3 3"/>'),
  validation: SVG('<path d="M8 1.5l5 2v4c0 3.2-2.1 5.9-5 7-2.9-1.1-5-3.8-5-7v-4l5-2z"/><path d="M5.5 8l1.8 1.8L10.5 6"/>'),
  flashFill: SVG('<path d="M9 1L3 9h4l-1 6 6-8H8l1-6z"/>'),
  save: SVG('<path d="M2 2h9l3 3v9H2z"/><path d="M5 2h5v3H5z"/><rect x="4" y="8" width="8" height="6"/>'),
  reload: SVG('<path d="M13.5 8a5.5 5.5 0 11-1.6-3.9"/><path d="M13.5 2v3h-3"/>'),
  revert: SVG('<path d="M8 2a6 6 0 11-6 6"/><path d="M2 2v4h4"/>'),
  info: SVG('<circle cx="8" cy="8" r="6"/><path d="M8 7v4M8 5v.1"/>'),
  help: SVG('<path d="M3 2.5h7l3 3v8H3z"/><path d="M10 2.5v3h3"/><path d="M8 8.2v3M8 6.6v.1"/>'),
  keyboard: SVG('<rect x="2" y="5" width="12" height="7" rx="1"/><path d="M4 7h.1M6 7h.1M8 7h.1M10 7h.1M12 7h.1M4.5 9.5h7"/>')
};

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

// ─── Context (UI thật được tiêm từ sheet.js) ─────────────────
let ctx = { $: null, openHelp: null, openBackstage: null, doFlashFill: null };

/** Tiêm phụ thuộc UI để handler không import vòng. */
export function setCommandContext(next) {
  ctx = { ...ctx, ...(next || {}) };
}

// ─── Registry ────────────────────────────────────────────────
const registry = new Map();
const menus = new Map();

/** Đăng ký builder cho một context menu (name → fn(ctx) → items). */
export function registerMenu(name, builder) {
  if (!name || typeof builder !== "function") {
    throw new Error("Menu cần tên + builder");
  }
  menus.set(name, builder);
}

/** Dựng items cho context menu từ registry. */
export function buildMenu(name, ctx) {
  const builder = menus.get(name);
  if (!builder) return [];
  return builder(ctx || {});
}

/** Đăng ký 1 lệnh; id phải duy nhất. */
export function registerCommand(cmd) {
  if (!cmd || typeof cmd.id !== "string" || !cmd.id) {
    throw new Error("Command cần id");
  }
  if (registry.has(cmd.id)) {
    throw new Error("Command trùng id: " + cmd.id);
  }
  registry.set(cmd.id, Object.freeze({
    label: cmd.id,
    icon: "",
    excelTab: "",
    excelGroup: "Chung",
    order: 100,
    keytip: "",
    shortcut: "",
    title: "",
    handler: null,
    ...cmd
  }));
}

/** Đăng ký nhiều lệnh. */
export function registerCommands(list) {
  (list || []).forEach(registerCommand);
}

/** Tất cả lệnh đã đăng ký. */
export function getAllCommands() {
  return [...registry.values()];
}

/** Lấy lệnh theo id (null nếu không có). */
export function getCommand(id) {
  return registry.get(id) || null;
}

/** Lệnh của 1 tab, đã sắp theo order rồi label. */
export function getTabCommands(tab) {
  return [...registry.values()]
    .filter((c) => c.excelTab === tab)
    .sort((a, b) => (a.order - b.order) || a.label.localeCompare(b.label));
}

/** Gom lệnh theo nhóm, giữ thứ tự nhóm theo order nhỏ nhất. */
export function groupTabCommands(tab) {
  const groups = new Map();
  for (const c of getTabCommands(tab)) {
    if (!groups.has(c.excelGroup)) {
      groups.set(c.excelGroup, { group: c.excelGroup, items: [] });
    }
    groups.get(c.excelGroup).items.push(c);
  }
  return [...groups.values()];
}

/** Chạy lệnh; trả false nếu không có/không có handler. */
export function runCommand(id, arg) {
  const cmd = getCommand(id);
  if (!cmd || typeof cmd.handler !== "function") return false;
  cmd.handler(arg);
  return true;
}

/** Render mini toolbar (excelTab="mini") — nhóm ngăn bằng `.mini-sep`. */
export function renderMiniToolbar(container) {
  if (!container || typeof container.querySelectorAll !== "function") return [];
  const cmds = getTabCommands("mini");
  const html = [];
  let lastGroup = "";
  for (const c of cmds) {
    if (lastGroup && c.excelGroup !== lastGroup) html.push('<span class="mini-sep"></span>');
    lastGroup = c.excelGroup;
    const cls = ["mini-btn"];
    if (c.miniText) cls.push("mini-text");
    if (c.bar) cls.push("mini-stack");
    html.push(
      '<button type="button" class="' + cls.join(" ") + '" data-mini="' + esc(c.id) +
      '" title="' + esc(c.title || c.label) + '">' +
      c.icon +
      (c.bar ? '<span class="mini-bar" data-mini-bar="' + esc(c.bar) + '"></span>' : "") +
      "</button>"
    );
  }
  container.innerHTML = html.join("");
  return cmds;
}

/** HTML 1 nút ribbon (icon SVG + nhãn). */
export function commandButtonHtml(cmd) {
  const hint = cmd.shortcut ? cmd.label + " (" + cmd.shortcut + ")" : cmd.label;
  return (
    '<button type="button" class="rg-btn rg-btn-stack" data-cmd="' + esc(cmd.id) + '"' +
    ' title="' + esc(cmd.title || hint) + '">' +
    cmd.icon +
    '<span class="rg-btn-label">' + esc(cmd.label) + "</span>" +
    "</button>"
  );
}

/** Render toàn bộ tab từ registry vào container. */
export function renderTab(container, tab) {
  if (!container || typeof container.querySelectorAll !== "function") return [];
  const groups = groupTabCommands(tab);
  container.innerHTML = groups
    .map((g) =>
      '<div class="ribbon-group"><div class="rg-row">' +
        g.items.map(commandButtonHtml).join("") +
      '</div><div class="rg-label">' + esc(g.group) + "</div></div>"
    )
    .join("");
  container.querySelectorAll("[data-cmd]").forEach((btn) => {
    btn.addEventListener("click", () => runCommand(btn.dataset.cmd));
  });
  return groups;
}

// ─── Lệnh: Data (Excel 2021) ─────────────────────────────────
registerCommands([
  {
    id: "data.import",
    label: "Nhập dữ liệu",
    title: "Nhập workbook từ tệp .xlsx",
    icon: ICON.import,
    excelTab: "data",
    excelGroup: "Nhập dữ liệu",
    order: 10,
    keytip: "I",
    handler: () => ctx.$ && ctx.$("btnImportXLSX") && ctx.$("btnImportXLSX").click()
  },
  {
    id: "data.sort",
    label: "Sắp xếp",
    title: "Sắp xếp dữ liệu (hộp thoại)",
    icon: ICON.sortAsc,
    excelTab: "data",
    excelGroup: "Sắp xếp & lọc",
    order: 20,
    keytip: "S",
    handler: () => ctx.$ && ctx.$("btnSort") && ctx.$("btnSort").click()
  },
  {
    id: "data.filter",
    label: "Lọc",
    title: "Bật/tắt lọc",
    icon: ICON.filter,
    excelTab: "data",
    excelGroup: "Sắp xếp & lọc",
    order: 30,
    keytip: "F",
    shortcut: "Ctrl+Shift+L",
    handler: () => ctx.$ && ctx.$("btnFilter") && ctx.$("btnFilter").click()
  },
  {
    id: "data.textToCols",
    label: "Tách cột",
    title: "Text to Columns",
    icon: ICON.textToCols,
    excelTab: "data",
    excelGroup: "Công cụ dữ liệu",
    order: 40,
    keytip: "T",
    handler: () => ctx.$ && ctx.$("btnTextToCols") && ctx.$("btnTextToCols").click()
  },
  {
    id: "data.removeDupes",
    label: "Xóa trùng",
    title: "Xóa dòng trùng lặp",
    icon: ICON.removeDupes,
    excelTab: "data",
    excelGroup: "Công cụ dữ liệu",
    order: 50,
    keytip: "D",
    handler: () => ctx.$ && ctx.$("btnRemoveDupes") && ctx.$("btnRemoveDupes").click()
  },
  {
    id: "data.validation",
    label: "Kiểm tra dữ liệu",
    title: "Data Validation",
    icon: ICON.validation,
    excelTab: "data",
    excelGroup: "Công cụ dữ liệu",
    order: 60,
    keytip: "V",
    handler: () => ctx.$ && ctx.$("btnRevValidation") && ctx.$("btnRevValidation").click()
  },
  {
    id: "data.flashFill",
    label: "Flash Fill",
    title: "Điền nhanh theo mẫu",
    icon: ICON.flashFill,
    excelTab: "data",
    excelGroup: "Công cụ dữ liệu",
    order: 70,
    keytip: "E",
    shortcut: "Ctrl+E",
    handler: () => ctx.doFlashFill && ctx.doFlashFill()
  }
]);

// ─── Lệnh: PenAutoWeb (RPA — không thuộc tab Excel) ──────────
registerCommands([
  {
    id: "pw.save",
    label: "Lưu",
    title: "Lưu vào kịch bản Designer",
    icon: ICON.save,
    excelTab: "penautoweb",
    excelGroup: "Kịch bản",
    order: 10,
    keytip: "S",
    shortcut: "Ctrl+S",
    handler: () => ctx.$ && ctx.$("btnSave") && ctx.$("btnSave").click()
  },
  {
    id: "pw.reload",
    label: "Tải lại",
    title: "Tải lại từ scenario",
    icon: ICON.reload,
    excelTab: "penautoweb",
    excelGroup: "Kịch bản",
    order: 20,
    keytip: "R",
    shortcut: "Ctrl+Shift+R",
    handler: () => ctx.$ && ctx.$("btnReload") && ctx.$("btnReload").click()
  },
  {
    id: "pw.revert",
    label: "Khôi phục",
    title: "Khôi phục bản đầu của session",
    icon: ICON.revert,
    excelTab: "penautoweb",
    excelGroup: "Kịch bản",
    order: 30,
    keytip: "K",
    handler: () => ctx.$ && ctx.$("btnRevert") && ctx.$("btnRevert").click()
  },
  {
    id: "pw.info",
    label: "Thông tin",
    title: "Thông tin kịch bản & bảng tính",
    icon: ICON.info,
    excelTab: "penautoweb",
    excelGroup: "Trợ giúp",
    order: 40,
    keytip: "I",
    handler: () => ctx.openBackstage && ctx.openBackstage("info")
  },
  {
    id: "pw.help",
    label: "Hướng dẫn",
    title: "Hướng dẫn sử dụng",
    icon: ICON.help,
    excelTab: "penautoweb",
    excelGroup: "Trợ giúp",
    order: 50,
    keytip: "H",
    shortcut: "F1",
    handler: () => ctx.openHelp && ctx.openHelp()
  },
  {
    id: "pw.shortcuts",
    label: "Phím tắt",
    title: "Danh sách phím tắt",
    icon: ICON.keyboard,
    excelTab: "penautoweb",
    excelGroup: "Trợ giúp",
    order: 60,
    keytip: "P",
    handler: () => ctx.openHelp && ctx.openHelp("phim-tat")
  }
]);

export { ICON as COMMAND_ICONS };
