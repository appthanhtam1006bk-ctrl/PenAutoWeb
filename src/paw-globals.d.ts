// ============================================================
// PenAutoWeb — ambient globals (chỉ cho type-check JSDoc; KHÔNG runtime)
// Bổ sung các thuộc tính window do extension tự gắn (content script) và
// typing DOM "nới" cho codebase vanilla-JS (element truy cập động:
// input/checkbox/div dùng chung `$()` → cần .value/.dataset/expando...).
// ============================================================

interface Window {
  /** Namespace content-script (src/content/namespace.js) */
  __PenAutoWeb: any;
  /** Version marker Designer (src/ui/designer.js) */
  __PAW_DESIGNER_VERSION?: string;
  /** Lỗi bắt tạm khi render (nếu có) */
  __pawErr?: any;
  /** Cho phép thuộc tính window tuỳ biến khác (string + symbol keys) */
  [key: string]: any;
  [key: symbol]: any;
}

// ─── DOM: element truy cập động (input/checkbox/div dùng chung) ───
interface Element {
  dataset: any;
  value: any;
  checked: any;
  files: any;
  defaultValue: any;
  style: any;
  onclick: any;
  hidden: any;
  disabled: any;
  title: any;
  innerText: any;
  focus(options?: any): void;
  blur(): void;
  click(): void;
  /** Expando: đánh dấu đã gắn listener (UI Designer/Sheet) */
  _pawBound?: any;
  /** Expando: timer debounce gắn trên element */
  _timer?: any;
  /** Expando: id nội bộ (notify) */
  _id?: any;
  /** Expando: state popup Borders */
  _bdState?: any;
  _renderBdPreview?: any;
  _renderBdStyleList?: any;
}

interface EventTarget {
  closest: any;
  matches: any;
  files: any;
  value: any;
}

interface Event {
  key: any;
}

interface Node {
  tagName: any;
  innerText: any;
}

interface Document {
  id: any;
  tagName: any;
}

interface Error {
  code?: any;
}

interface ErrorConstructor {
  captureStackTrace(target: any, ctor?: any): void;
}
