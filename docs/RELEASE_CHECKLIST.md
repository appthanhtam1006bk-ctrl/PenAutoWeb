# PenAutoWeb — Release checklist (kiểm thủ công trên Chrome thật)

  Chạy sau khi `node --test "tests/**/*.test.mjs"` đã xanh 100%.
  Unit test không phủ: CDP/debugger thật, offscreen/download, CSS/layout,
  flow end-to-end trên tab thật → checklist này bù lại.

  ## 0. Nạp extension
    [ ] chrome://extensions → Developer mode → Load unpacked (thư mục gốc)
    [ ] Không có error/warning đỏ ở trang extensions
    [ ] Ghim extension lên toolbar

  ## 1. Designer mở + render
    [ ] Mở Designer (action icon) — 3 cột palette/step/panel hiện đủ
    [ ] Palette đủ 27 master, 6 nhóm (Web/Data/Control/Exception/Interaction/Utility)
    [ ] Ctrl+K search palette, Enter thêm block vào step table
    [ ] Tab Chi tiết render đúng panel theo từng mode (thử click/input/dialog)
    [ ] Tab Biến runtime: phân tích declare/dùng/orphan hiển thị
    [ ] Tab Thông tin: stats + health check không báo sai

  ## 2. Scenario mẫu end-to-end (mở tab đích https://example.com)
    [ ] navigate → wait element → input → click → extract → log
    [ ] F9 chạy: log pane realtime, step highlight, không treo
    [ ] F10 dừng giữa flow → dừng thật
    [ ] Ctrl+S save → reload Designer → scenario còn nguyên (nested shape)

  ## 3. Legacy backward-compat
    [ ] Import scenario flat cũ (v3.14: click/input top-level, if then/else,
        waitFor, switch) → decompile đúng, save/run không lỗi
    [ ] return/select/screenshot/log flat giữ đúng dữ liệu (fix v3.20.2)

  ## 4. Dialog + Vault + Files + Sheet
    [ ] dialog confirm/prompt/custom hiện trên tab đích, timeout 60s hoạt động
    [ ] Vault: unlock → thêm credential → lock → reload IDE vẫn khóa
    [ ] Files: upload/download/preview 1 file CSV
    [ ] Sheet IDE: mở từ Designer, sửa ô, Ctrl+S cập nhật về Designer

  ## 5. Runtime bền (MV3)
    [ ] Flow dài (>1 phút, có sleep) không bị SW kill giữa chừng
    [ ] CDP screenshot fullpage cần trusted:true hoạt động
    [ ] Reload extension giữa flow dở → resume từ checkpoint

  ## 6. Sau release
    [ ] Bump version manifest/constants/namespace + đồng bộ test version
    [ ] Ghi CHANGELOG (giữ đúng 3 phiên bản gần nhất) + README mục 19
