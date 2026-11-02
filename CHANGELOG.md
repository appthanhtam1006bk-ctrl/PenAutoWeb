================================================================================
PenAutoWeb — CHANGELOG
================================================================================

Ghi chú:
  · Chỉ giữ 3 phiên bản gần nhất để file gọn, dễ tra cứu.
  · Phiên bản cũ hơn (≤ v3.97.0) đã được lược bỏ — tham khảo git history
    nếu cần chi tiết.

================================================================================
[3.98.2] — Tooling: coverage ratchet + smoke-chrome trong CI
================================================================================

TOOLING · CI / Quality gates
  · Thêm `tools/check-coverage.mjs` — **ratchet gate** độ phủ test: chạy
    toàn bộ test với `--experimental-test-coverage`, chặn nếu line/branch/
    funcs giảm quá baseline `tools/coverage-baseline.json` (khởi tạo
    73.98 / 62.30 / 60.48). `--update` để nâng baseline.
  · `npm run verify` giờ kết thúc bằng `coverage` (thay cho test trần — test
    vẫn chạy trong bước coverage, không tăng thời gian đáng kể). Thêm
    script `npm run coverage`.
  · CI (`.github/workflows/ci.yml`): thêm bước **smoke trên Chrome thật
    (headless)** `node tools/smoke-chrome.mjs --headless`; bước test thay
    bằng coverage ratchet. `smoke-chrome.mjs` thêm `--no-sandbox` +
    `--disable-dev-shm-usage` khi chạy trong CI (GitHub runner).
  · Docs: STANDARDS §9 · STRUCTURE (tools) · CONTRIBUTING §3 ·
    DEFINITION_OF_DONE · RELEASE_CADENCE §4.
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 · check-types OK (0) ·
coverage OK · **1165/1165 test**.

================================================================================
[3.98.1] — Fix: đồng bộ version cả package-lock
================================================================================

BUGFIX · Version tooling
  · `package-lock.json` bị kẹt ở **3.30.1** trong khi 6 nơi chính đã 3.98.0.
    Đã đồng bộ top-level và `packages[""].version` lên **3.98.1**.
  · `tools/version.mjs` giờ đọc/ghi/check cả `package-lock.json` (xem chung
    “package” trong 6 nơi) → bump sau này không thể tái lệch lockfile.
  · Không thay đổi tính năng IDE bảng tính; không đổi screenshot.
XÁC MINH: `version check` OK (6 nơi + lock) · check-all PASS · smoke-ui PASS ·
eslint 0 · check-types OK (0) · **1165/1165 test** · shots 17/17.

================================================================================
[3.98.0] — Excel 2021 AutoFilter trên ô/vùng bất kỳ + status bar gọn
================================================================================

FEATURE · AutoFilter (Data ▸ Lọc / Ctrl+Shift+L)
  · Lọc được **ô hoặc vùng bất kỳ**: chọn range → lọc đúng range đó; chọn 1 ô
    → tự lấy **Current Region** liền kề; chọn cả hàng (vd hàng 1) → header là
    hàng đó, cột theo vùng dữ liệu; chọn cả cột cũng được.
  · Một AutoFilter/sheet: bật lại ở vùng mới sẽ reset điều kiện cũ; bấm Lọc
    lần nữa để tắt (xóa arrows + filter). Chỉ hàng nằm trong range bị ẩn;
    hàng ngoài range giữ nguyên.
  · Nút funnel nằm **trong ô header** (không còn trên chữ cột), active màu
    xanh; dropdown Excel 2021: header tên cột, Sắp xếp A→Z/Z→A, Xóa bộ lọc
    khỏi cột, Bộ lọc văn bản/số, tìm giá trị, (Chọn tất cả), (trống),
    Hủy/OK. Sort trong dropdown chỉ sort trong vùng lọc.
  · Menu Lọc (Data) có thêm **Lọc theo giá trị ô đang chọn**; nút Lọc trên
    ribbon active khi AutoFilter đang bật.
  · Lưu `sheet.filterRange {r1,c1,r2,c2}` + `autoFilter`; normalize clamp,
    tương thích filters cũ (tự suy ra range). Context menu “Lọc theo giá trị ô”
    cũng tự bật AutoFilter nếu chưa bật.
  · **Status bar**: `SHEET_READY_TEXT = "Sẵn sàng"` (bỏ dòng “— paste từ
    Excel (Ctrl+V)…”).
TEST
  · `tests/sheet.filter.test.mjs` (8) + scenario screenshot `filter`
    (17 ảnh baseline).
XÁC MINH: check-all PASS · smoke-ui PASS · eslint 0 (0 warning) · check-types OK
(0) · **1165/1165 test** · shots 17/17 OK (0.00%).

================================================================================
END OF CHANGELOG
================================================================================
