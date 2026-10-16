// ============================================================
// PenAutoWeb — ambient globals (chỉ cho type-check JSDoc; KHÔNG runtime)
// Bổ sung các thuộc tính window do extension tự gắn (content script).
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
