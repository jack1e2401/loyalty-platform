# Tổng quan hệ thống

**IncomSG** giúp cửa hàng của bạn vận hành bán hàng kết hợp **chăm sóc khách hàng thân thiết (Loyalty)** trên một hệ thống thống nhất.

## Hai khu vực chính

1. **Trang Quản trị Cửa hàng (`/merchant`)** — Dành cho Chủ cửa hàng và Nhân viên:
   - Thiết lập thông tin cửa hàng, chi nhánh và phân quyền nhân viên.
   - Xây dựng chính sách tích điểm, hạng thành viên và theo dõi lịch sử điểm của khách.
   - Quản lý sản phẩm, tồn kho, đơn hàng, hoàn tiền, voucher, quà tặng và chương trình tương tác.
2. **Trang Mua sắm & Thành viên (`/member`)** — Dành cho Khách hàng:
   - Mua sản phẩm, đặt đơn hàng và áp dụng mã giảm giá.
   - Theo dõi số điểm hiện có, hạng thành viên và quá trình thăng hạng.
   - Đổi điểm lấy voucher/quà tặng, làm nhiệm vụ, chơi minigame và tham gia sự kiện.

## Nguyên tắc vận hành

- **Mọi số liệu đều được đối soát chặt chẽ:** Điểm thưởng, hạng thành viên, tồn kho và trạng thái đơn hàng luôn được cập nhật đồng bộ sau mỗi giao dịch.
- **Lưu vết thay đổi chính sách:** Mỗi lần bạn chỉnh sửa và phát hành chính sách tích điểm mới, hệ thống giữ lại bản cũ để tiện tra cứu, không làm sai lệch lịch sử của khách hàng.
- **Xác nhận trước khi lưu:** Các thao tác thay đổi dữ liệu quan trọng đều có hộp thoại xác nhận để tránh bấm nhầm.
