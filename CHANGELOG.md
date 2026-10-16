================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.29.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.30.0] — Git + tự động hoá cấu hình (version & web_accessible_resources)
================================================================================

GIT · QUẢN LÝ PHIÊN BẢN
  · Khởi tạo repo git + .gitignore (node_modules, log, OS junk) +
    .gitattributes (* text=auto eol=lf — thống nhất xuống dòng LF).
  · Tag phiên bản (v3.30.0) để đối chiếu bản phát hành.
  · CI: .github/workflows/ci.yml — push/PR chạy check-all + toàn bộ test.

TOOL · tools/version.mjs — HẾT SỬA TAY 6 NƠI
  · `node tools/version.mjs`            → in phiên bản hiện tại
  · `node tools/version.mjs check`      → kiểm tra đồng bộ (gate)
  · `node tools/version.mjs set x.y.z`  → đặt phiên bản
  · `node tools/version.mjs bump major|minor|patch`
  · Đồng bộ: manifest.json · package.json · constants.VERSION ·
    namespace.version · README "Phiên bản:" · CHANGELOG "[x.y.z]".

TOOL · tools/check-war.mjs — HẾT QUÊN KHAI BÁO MODULE
  · Đối chiếu manifest.web_accessible_resources với asset phát hành
    (content/*.js · ui/**/*.js · ui/*.html · ui/*.css · offscreen.html).
  · `--write` tự ghi danh sách đầy đủ (đã expand 29 → 83 mục).
  · Thêm module mới mà quên khai báo → gate báo đỏ ngay.

GATE · tools/check-all.mjs
  · Thêm gate: check-war · version check · check-headers (--strict).
  · `npm run verify` = check-all + smoke-ui + test; CI chạy cả ba.

FIX · tools/smoke-ui.mjs
  · DOM stub thiếu `document.documentElement` → sheet.ribbon.js (theme) crash
    giả. Bổ sung stub → smoke-ui xanh trở lại (harness, không phải lỗi SP).

XÁC MINH: check-all PASS · 348/348 test.
BACKWARD COMPAT: không đổi runtime/contract; chỉ thêm tooling + mở rộng
(an toàn) danh sách web_accessible_resources.

================================================================================
[3.29.2] — Toast thông báo (góc trên-phải) + QAT IDE đồng cỡ Designer
================================================================================

TOAST (shared/notify.js) — thiết kế lại
  · Vị trí: neo GÓC TRÊN-PHẢI (right:16px · left:auto · align-items:flex-end).
  · Gọn hơn: grid 22px 1fr auto · padding 8×11 · width 340 · font 12 ·
    icon tròn 22px · radius 8.
  · Màu: nền trung tính #1e293b + viền-trái màu theo kind (ok/warn/error/
    info/busy) thay cho gradient đậm; icon SVG 13px.
  · Theme Sáng: override cho body.theme-light và :root[data-theme="light"]
    (nền trắng · chữ tối · nút neutral).

QAT IDE — đồng cỡ Designer
  · options.html .qat-btn khớp designer.css: min-width 26 · height 26 ·
    padding 0 5px; thêm .qat-btn svg { 16×16 }.
  · → icon Save/Theme IDE đồng cỡ với Designer.

XÁC MINH: check-all PASS · 348/348 test.
BACKWARD COMPAT: không đổi API notify.toast/banner; chỉ đổi CSS + vị trí.

================================================================================
[3.29.1] — IDE: Save lên QAT + bỏ card "Giao diện" khỏi Cài đặt
================================================================================

  · Chuyển nút Lưu (#edSave) lên QAT cạnh nút Theme (thứ tự Save → Theme,
    đồng bộ Designer); bỏ khỏi editor-toolbar (giữ nguyên id → wiring đổi chỗ).
  · Tab Cài đặt: xóa card "Giao diện" (select Theme + Mật độ hiển thị) →
    chỉ còn "Cấu hình chung" + "Thông tin"; gỡ #setTheme/#setDensity khỏi
    options.html và các tham chiếu + listener trong options.js.

XÁC MINH: check-all PASS · 346/346 test.
BACKWARD COMPAT: không đổi id/handler khác; theme chuyển sang nút QAT.

================================================================================
END OF CHANGELOG
================================================================================
