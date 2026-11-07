# Screenshot / pixel-diff (P9)

Công cụ chụp giao diện Sheet IDE bằng **Chromium headless (CDP)** và so sánh
pixel với baseline — **zero-dependency** (Node 22+ có `WebSocket`/`fetch`).

## Lệnh

```powershell
# Chụp + so sánh với baseline (tạo screenshots/actual + diff)
node tools/screenshots.mjs

# Cập nhật baseline (sau khi thay đổi UI có chủ đích)
node tools/screenshots.mjs --update

# Chỉ vài màn hình
node tools/screenshots.mjs --only=home,help

# Chế độ CI: fail cả khi thiếu baseline hoặc lệch > 0.5%
node tools/screenshots.mjs --check
```

Hoặc qua npm:

```powershell
npm run shots
npm run shots:update
```

## Kịch bản

| Tên | Trạng thái |
|---|---|
| `home` | tab Home mặc định |
| `backstage` | File → Backstage |
| `help` | F1 → Help dialog |
| `data` | tab Data |
| `styles` | Home → Cell Styles gallery |
| `pagelayout` | Page Layout → Margins menu |
| `review` | Review → Protect Sheet (đang bật) |
| `zoom` | View → hộp thoại Zoom |
| `formulas` | Formulas → Show Formulas (ô `=A1*2`) |
| `comments` | Review → Show Comments pane |
| `charts` | Insert → biểu đồ cột từ vùng dữ liệu |
| `chartgallery` | Insert → gallery chọn loại biểu đồ |
| `picture` | Insert → ảnh nổi trên lưới |
| `link` | Insert → dialog sửa liên kết + ô link |
| `condformat` | Home → 4 quy tắc CF cùng lúc (ô đỏ Đậm, thanh dữ liệu, thang màu, bộ 3 mũi tên) |
| `wbstat` | Review → dialog Workbook Statistics |
| `font` | Home → Times New Roman 20 / Arial 14 / Calibri 11 |
| `filter` | Data → AutoFilter hàng 1 + dropdown cột Vùng |
| `table` | Bảng (Table1) + tab Bảng ngữ cảnh + hàng Total + banded rows + nút lọc |
| `sparkline` | 3 sparkline (Line + markers, Column âm, Win/Loss) + tab Sparkline ngữ cảnh |

## Cơ chế

- Static server nội bộ phục vụ repo; Chromium mở `src/ui/sheet.html`.
- `Page.addScriptToEvaluateOnNewDocument` tiêm stub `chrome.*` tối thiểu
  (tool chạy ngoài extension, không có background/session).
- Sau khi load, tool import `sheet.render.js` + `sheet.core.js` để render lưới
  và đặt status ổn định; dọn toast lỗi khởi tạo trước khi chụp.
- So sánh pixel: decode PNG (zlib + unfilter), đếm pixel lệch > 12/255,
  xuất ảnh diff (pixel đổi = đỏ) vào `screenshots/diff/`.
- Ngưỡng mặc định 0.5% (chỉ fail khi `--check`; chạy thường chỉ báo diff).

## Lưu ý

- Cần Chrome/Chromium. Đặt `CHROME_PATH` nếu không nằm ở đường dẫn mặc định
  (ưu tiên Playwright Chromium trong `%LOCALAPPDATA%\ms-playwright`).
- Baseline được commit trong `screenshots/baseline/` (20 PNG ~ vài chục KB).
  `actual/` và `diff/` bị gitignore.
- Ảnh có thể khác nhau giữa OS/GPU/font — nên cập nhật baseline theo môi trường
  phát hành nếu cần; diff vẫn hữu ích để bắt thay đổi lớn.
