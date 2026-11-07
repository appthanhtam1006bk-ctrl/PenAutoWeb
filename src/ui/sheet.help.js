// ============================================================
// PenAutoWeb — Sheet IDE: Help (dialog hướng dẫn, thay cho doc-sheet)
// ⭐ v3.60.0 — không còn dùng worksheet "Hướng dẫn"; mở từ tab Help / F1.
// ============================================================

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[c]));

const ICON_BOOK = '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2.5h7l3 3v8H3z"/><path d="M10 2.5v3h3"/><path d="M8 8.2v3M8 6.6v.1"/></svg>';

// ─── Nội dung hướng dẫn (static, HTML an toàn) ────────────────
export const HELP_SECTIONS = [
  {
    id: "bat-dau",
    title: "Bắt đầu & giao diện",
    body: `
      <h4>Giao diện</h4>
      <ul>
        <li><b>Ribbon</b> (Home/Insert/Page Layout/Formulas/Data/Review/View/Help) chứa các lệnh theo nhóm.</li>
        <li><b>Name Box</b> (trái thanh công thức) hiển thị địa chỉ ô/vùng; <b>fx</b> mở chèn hàm.</li>
        <li><b>Vùng lưới</b>: tiêu đề cột/hàng, thanh cuộn, fill handle (ô vuông góc dưới-phải vùng chọn).</li>
        <li><b>Sheet tab</b> (dưới lưới): chuyển/thêm/đổi tên/đổi màu sheet.</li>
        <li><b>Status bar</b>: trạng thái, thống kê vùng chọn, zoom.</li>
      </ul>
      <h4>Theme</h4>
      <p>Nút Sáng/Tối trên thanh Quick Access. Lựa chọn được ghi nhớ cho lần mở sau.</p>`,
  },
  {
    id: "nhap-lieu",
    title: "Nhập liệu & điều hướng",
    body: `
      <ul>
        <li>Gõ trực tiếp để nhập; <kbd>Enter</kbd> xuống dòng, <kbd>Tab</kbd> sang phải, <kbd>Esc</kbd> huỷ.</li>
        <li><kbd>F2</kbd> hoặc nháy đúp để sửa ô; <kbd>Delete</kbd> xoá nội dung.</li>
        <li>Chọn vùng: kéo chuột, <kbd>Shift</kbd>+click, hoặc <kbd>Ctrl</kbd>+click để chọn rời.</li>
        <li>Fill handle: kéo để sao chép/điền chuỗi; menu tuỳ chọn hiện sau khi thả.</li>
        <li>Double-click viền ô để nhảy tới biên vùng dữ liệu (giống Excel).</li>
      </ul>`,
  },
  {
    id: "dinh-dang",
    title: "Định dạng ô",
    body: `
      <ul>
        <li><b>Font</b>: đậm/nghiêng/gạch chân/gạch ngang, cỡ chữ, màu chữ, màu nền.</li>
        <li><b>Alignment</b>: căn ngang/dọc, xuống dòng (Wrap), gộp ô (Merge), thụt lề.</li>
        <li><b>Number</b>: định dạng số, %, tiền tệ, tăng/giảm số thập phân.</li>
        <li><b>Borders</b>: chọn nét/màu, preset, hoặc kéo vẽ viền (Draw Border).</li>
        <li><b>Format Painter</b>: click 1 lần để dùng 1 lần, nháy đúp để giữ chế độ.</li>
        <li>Định dạng có điều kiện: Home → Conditional Formatting — 9 kiểu (so sánh, chứa chuỗi, công thức, Top/Bottom, trên/dưới trung bình, trùng/duy nhất, <b>thanh dữ liệu</b>, <b>thang màu</b>, <b>bộ biểu tượng</b>). Chọn <b>Manage Rules</b> để xem/sửa/đổi thứ tự ưu tiên và <b>Dừng nếu đúng</b>.</li>
      </ul>`,
  },
  {
    id: "cong-thuc",
    title: "Công thức & hàm",
    body: `
      <ul>
        <li>Bắt đầu bằng <kbd>=</kbd>. Ví dụ: <code>=SUM(A1:A10)</code>, <code>=IF(B2&gt;0,"OK","Lỗi")</code>.</li>
        <li>Nhóm hàm thường dùng: Math (SUM/AVERAGE/ROUND…), Logic (IF/AND/OR/IFERROR…),
          Lookup (VLOOKUP/HLOOKUP/INDEX/MATCH…), Text (LEFT/RIGHT/MID/UPPER/TRIM…), Date (TODAY/NOW…).</li>
        <li><b>fx</b> hoặc <kbd>Shift</kbd>+<kbd>F3</kbd>: xem danh sách hàm và chèn nhanh.</li>
        <li>Tham chiếu vùng <code>A1:C10</code>, sheet khác <code>Sheet2!A1</code>; tuyệt đối <code>$A$1</code>.</li>
        <li>Tên sheet có khoảng dấu cách thì bọc nháy đơn: <code>'Bán hàng'!A1</code>.</li>
        <li>Vùng 3-D qua nhiều sheet: <code>=SUM(Thang1:Thang3!A1:A9)</code> hoặc <code>=SUM(Sheet1!A1:Sheet3!A1)</code>.</li>
        <li>Đang nhập công thức mà click tab khác rồi chọn ô → tham chiếu chéo sheet được chèn vào; <kbd>Enter</kbd> chốt và quay lại sheet gốc.</li>
        <li>Lỗi hiển thị dạng <code>#DIV/0!</code>, <code>#REF!</code>, <code>#VALUE!</code>, <code>#NAME?</code>,
          <code>#N/A</code>, <code>#CIRCULAR!</code>.</li>
      </ul>`,
  },
  {
    id: "du-lieu",
    title: "Bảng & dữ liệu",
    body: `
      <ul>
        <li><b>Bảng (Table)</b>: <kbd>Ctrl</kbd>+<kbd>T</kbd> hoặc Insert → Bảng; tham chiếu có cấu trúc
          <code>=SUM(Table1[Cột])</code>, <code>Table1[#Totals]</code>, <code>[@Cột]</code>; hàng Total,
          banded rows, tab <b>Bảng</b> ngữ cảnh; lưu/đọc lại trong XLSX.</li>
        <li><b>Sparklines</b>: Insert → Sparklines (Đường / Cột / Được-Thua) — biểu đồ mini trong ô;
          chọn ô có sparkline → tab <b>Sparkline</b>: điểm cao/thấp/đầu/cuối/âm, markers, trục,
          màu, sửa dữ liệu, xoá; lưu/đọc lại trong XLSX.</li>
        <li><b>Sort / Filter</b>: Data → Sort, hoặc mũi tên trên tiêu đề cột.</li>
        <li><b>Validation</b>: giới hạn giá trị ô (danh sách, số, ngày…).</li>
        <li><b>Conditional Formatting</b>: tô màu, thanh dữ liệu, thang màu, bộ biểu tượng theo điều kiện; rule mới luôn nhận ưu tiên cao nhất.</li>
        <li><b>Remove Duplicates</b>, <b>Text to Columns</b>, <b>Flash Fill</b> (<kbd>Ctrl</kbd>+<kbd>E</kbd>).</li>
        <li><b>Freeze Panes</b>: giữ tiêu đề khi cuộn.</li>
        <li><b>Merge</b>: gộp ô; bỏ gộp bằng lệnh tương ứng.</li>
      </ul>`,
  },
  {
    id: "nhap-xuat",
    title: "Nhập / Xuất dữ liệu",
    body: `
      <ul>
        <li><b>Import XLSX</b>: nạp workbook từ file Excel.</li>
        <li><b>Export</b>: XLSX / CSV / TSV (tab Data hiện tại; sẽ chuyển về File theo chuẩn Excel).</li>
        <li>Copy/paste tương thích Excel qua clipboard (Ctrl+C/Ctrl+V).</li>
      </ul>`,
  },
  {
    id: "phim-tat",
    title: "Phím tắt",
    body: `
      <table class="help-table">
        <tr><td><kbd>F1</kbd></td><td>Mở hướng dẫn này</td></tr>
        <tr><td><kbd>Alt</kbd></td><td>Hiện KeyTips trên các tab (gõ chữ cái để mở tab)</td></tr>
        <tr><td><kbd>F2</kbd></td><td>Sửa ô</td></tr>
        <tr><td><kbd>Shift</kbd>+<kbd>F3</kbd></td><td>Chèn hàm</td></tr>
        <tr><td><kbd>Ctrl</kbd>+<kbd>S</kbd></td><td>Lưu</td></tr>
        <tr><td><kbd>Ctrl</kbd>+<kbd>T</kbd></td><td>Tạo bảng (Table) từ vùng chọn</td></tr>
        <tr><td><kbd>Ctrl</kbd>+<kbd>Z</kbd> / <kbd>Ctrl</kbd>+<kbd>Y</kbd></td><td>Hoàn tác / Làm lại</td></tr>
        <tr><td><kbd>Ctrl</kbd>+<kbd>B</kbd>/<kbd>I</kbd>/<kbd>U</kbd></td><td>Đậm / Nghiêng / Gạch chân</td></tr>
        <tr><td><kbd>Ctrl</kbd>+<kbd>X</kbd> / <kbd>C</kbd> / <kbd>V</kbd></td><td>Cắt / Sao chép / Dán</td></tr>
        <tr><td><kbd>Ctrl</kbd>+<kbd>F</kbd></td><td>Tìm &amp; thay thế</td></tr>
        <tr><td><kbd>Ctrl</kbd>+<kbd>L</kbd></td><td>Bật/tắt lọc</td></tr>
        <tr><td><kbd>Ctrl</kbd>+<kbd>D</kbd> / <kbd>Ctrl</kbd>+<kbd>R</kbd></td><td>Điền xuống / Điền sang phải</td></tr>
        <tr><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>M</kbd></td><td>Gộp ô</td></tr>
        <tr><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>K</kbd></td><td>Chèn/sửa ghi chú</td></tr>
        <tr><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>L</kbd></td><td>Kiểm tra dữ liệu</td></tr>
        <tr><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Q</kbd></td><td>Định dạng có điều kiện</td></tr>
        <tr><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>O</kbd></td><td>Quản lý tên vùng</td></tr>
        <tr><td><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>B</kbd></td><td>Hộp thoại viền</td></tr>
        <tr><td><kbd>Ctrl</kbd>+<kbd>PageUp</kbd>/<kbd>PageDown</kbd></td><td>Chuyển sheet</td></tr>
      </table>`,
  },
  {
    id: "penautoweb",
    title: "Tích hợp PenAutoWeb",
    body: `
      <h4>Block <code>table</code> — 4 tab con</h4>
      <ul>
        <li><b>Workbook</b>: xem/sửa bảng tính (mở Sheet IDE này).</li>
        <li><b>Đọc (Read)</b>: khai báo phép đọc dữ liệu → biến.
          Kiểu: Ô / Hàng / Cột / Vùng / Data rows; hỗ trợ Filter, Sort, Limit.</li>
        <li><b>Ghi (Write)</b>: ghi vào Ô / Vùng / Thêm dòng; chọn thời điểm before/after/on-success.</li>
        <li><b>Nâng cao</b>: runtime, giới hạn, logging, strict write.</li>
      </ul>
      <h4>Sau khi block chạy</h4>
      <ul>
        <li>Biến <code>as</code> (VD <code>tbl</code>) chứa toàn bộ workbook.</li>
        <li>Biến từ Read binding chứa dữ liệu đã đọc (dùng <code>{{ tên }}</code>).</li>
        <li>Write binding ghi dữ liệu trở lại workbook.</li>
      </ul>
      <p>Chi tiết cấu hình: mở panel <b>Chi tiết</b> của block <code>table</code>.</p>`,
  },
  {
    id: "faq",
    title: "FAQ / Sự cố",
    body: `
      <ul>
        <li><b>Công thức không tính?</b> Kiểm tra dấu <code>=</code>, tên hàm và dấu phân cách tham số.</li>
        <li><b>Hiện <code>#CIRCULAR!</code>?</b> Công thức tham chiếu vòng (ô tham chiếu chính nó).</li>
        <li><b>Dữ liệu chưa lưu?</b> Nhấn <kbd>Ctrl</kbd>+<kbd>S</kbd> hoặc nút Lưu; kiểm tra chấm trạng thái.</li>
        <li><b>Không thấy sheet?</b> Dùng nút cuộn tab ◀ ▶ hoặc menu chuột phải trên tab sheet.</li>
        <li><b>Nhập file lớn?</b> Có thể chậm; trình duyệt sẽ cảnh báo khi vượt ngưỡng an toàn.</li>
      </ul>`,
  },
  {
    id: "about",
    title: "Phiên bản & About",
    body: `
      <p><b>PenAutoWeb — Sheet IDE</b></p>
      <ul>
        <li>Mô phỏng giao diện Microsoft Excel 2021 (đang nâng cấp dần độ trung thực).</li>
        <li>Dùng SVG đơn sắc cho icon, hỗ trợ theme Sáng/Tối.</li>
        <li>Xem <code>CHANGELOG.md</code> trong repo để biết phiên bản và thay đổi.</li>
      </ul>`,
  },
];

/** Lọc section theo từ khoá (title + text). */
export function filterHelpSections(query, sections = HELP_SECTIONS) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return sections.slice();
  return sections.filter((s) => {
    const text = (s.title + " " + s.body.replace(/<[^>]+>/g, " ")).toLowerCase();
    return text.includes(q);
  });
}

function ensureHelpDialog() {
  if (document.getElementById("helpDialog")) return;
  const dlg = document.createElement("div");
  dlg.className = "dialog";
  dlg.id = "helpDialog";
  dlg.hidden = true;
  dlg.innerHTML =
    '<div class="dialog-card help-dialog">' +
      '<div class="help-head">' +
        '<span class="help-head-icon">' + ICON_BOOK + '</span>' +
        '<span class="help-head-title">Hướng dẫn sử dụng</span>' +
        '<input class="help-search" id="helpSearch" type="text" placeholder="Tìm trong hướng dẫn…" autocomplete="off" spellcheck="false">' +
        '<button type="button" class="tb-btn" id="helpClose">Đóng</button>' +
      '</div>' +
      '<div class="help-layout">' +
        '<nav class="help-toc" id="helpToc"></nav>' +
        '<div class="help-content" id="helpContent"></div>' +
      '</div>' +
    '</div>';
  document.body.appendChild(dlg);

  dlg.addEventListener("click", (e) => { if (e.target === dlg) closeHelp(); });
  document.getElementById("helpClose").addEventListener("click", closeHelp);
  document.getElementById("helpSearch").addEventListener("input", (e) => {
    const list = filterHelpSections(e.target.value);
    renderToc(list);
    if (list.length) selectSection(list[0].id);
    else document.getElementById("helpContent").innerHTML =
      '<p class="help-empty">Không tìm thấy nội dung phù hợp.</p>';
  });
  dlg.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); closeHelp(); } });
}

function renderToc(list) {
  const toc = document.getElementById("helpToc");
  if (!toc) return;
  toc.innerHTML = list.map((s) =>
    '<button type="button" class="help-toc-item" data-help-id="' + esc(s.id) + '">' + esc(s.title) + "</button>"
  ).join("");
  toc.querySelectorAll("[data-help-id]").forEach((btn) => {
    btn.addEventListener("click", () => selectSection(btn.dataset.helpId));
  });
}

function selectSection(id) {
  const sec = HELP_SECTIONS.find((s) => s.id === id) || HELP_SECTIONS[0];
  document.querySelectorAll("#helpToc [data-help-id]").forEach((b) =>
    b.classList.toggle("active", b.dataset.helpId === sec.id));
  document.getElementById("helpContent").innerHTML =
    "<h3>" + esc(sec.title) + "</h3>" + sec.body;
  document.getElementById("helpContent").scrollTop = 0;
}

/** Mở hộp thoại hướng dẫn; `topicId` để nhảy thẳng tới 1 mục. */
export function openHelp(topicId) {
  ensureHelpDialog();
  const dlg = document.getElementById("helpDialog");
  const search = document.getElementById("helpSearch");
  if (search) search.value = "";
  renderToc(HELP_SECTIONS);
  selectSection(topicId || HELP_SECTIONS[0].id);
  dlg.hidden = false;
  if (search) search.focus();
}

/** Đóng hộp thoại hướng dẫn. */
export function closeHelp() {
  const dlg = document.getElementById("helpDialog");
  if (dlg) dlg.hidden = true;
}
