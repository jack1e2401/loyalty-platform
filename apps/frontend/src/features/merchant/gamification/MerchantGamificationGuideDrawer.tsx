import { Collapse, Descriptions, Drawer, Tag, Typography } from "antd";
import { Question } from "@phosphor-icons/react";

interface MerchantGamificationGuideDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function MerchantGamificationGuideDrawer({ open, onClose }: MerchantGamificationGuideDrawerProps) {
  return (
    <Drawer
      title={
        <div className="flex items-center gap-2">
          <Question size={20} className="text-rose-600" />
          <span>Hướng dẫn cấu hình Minigame</span>
        </div>
      }
      placement="right"
      width={560}
      open={open}
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
          <div className="mb-1 font-semibold">Bắt đầu nhanh trong 3 bước</div>
          <div>1. Nhập <strong>Tên chiến dịch</strong>, chọn <strong>Loại minigame</strong> và thời gian chạy.</div>
          <div>2. Giữ mặc định <strong>1 lượt miễn phí/ngày</strong> (hoặc bật thêm đổi lượt bằng điểm).</div>
          <div>3. Chỉnh các <strong>Ô giải thưởng</strong> bên Tab 3, bấm <strong>Quay thử</strong> để kiểm tra rồi bấm <strong>Lưu &amp; Kích hoạt</strong>.</div>
        </div>

        <Collapse
          defaultActiveKey={["basic", "turns", "prizes"]}
          items={[
            {
              key: "basic",
              label: "1. Thông tin cơ bản & Hiển thị Storefront",
              children: (
                <Descriptions column={1} size="small" bordered>
                  <Descriptions.Item label="Tên chiến dịch">
                    Tên hiển thị cho khách hàng ở đầu popup minigame.
                  </Descriptions.Item>
                  <Descriptions.Item label="Loại minigame">
                    Chọn <strong>Vòng quay may mắn</strong>, <strong>Thẻ cào</strong> hoặc <strong>Hộp quà bí ẩn</strong>. Sẽ bị khóa sau khi kích hoạt.
                  </Descriptions.Item>
                  <Descriptions.Item label="Bắt đầu / Kết thúc">
                    Khung giờ chiến dịch mở cho khách tham gia. Ngoài khung giờ này, khách không thể quay thưởng.
                  </Descriptions.Item>
                  <Descriptions.Item label={<span>Nút nổi Storefront <Tag>Tùy chọn</Tag></span>}>
                    Hiện nút tròn ở góc trái/phải màn hình cửa hàng để khách mở nhanh minigame.
                  </Descriptions.Item>
                  <Descriptions.Item label={<span>Chiến dịch nổi bật <Tag>Tùy chọn</Tag></span>}>
                    Nếu cửa hàng có nhiều minigame cùng chạy, chiến dịch nổi bật sẽ được mở mặc định khi bấm nút nổi.
                  </Descriptions.Item>
                </Descriptions>
              ),
            },
            {
              key: "turns",
              label: "2. Lượt chơi, Đổi điểm & Xác suất",
              children: (
                <Descriptions column={1} size="small" bordered>
                  <Descriptions.Item label="Lượt miễn phí mỗi ngày">
                    Số lượt tặng miễn phí hằng ngày cho mỗi thành viên khi truy cập chiến dịch.
                  </Descriptions.Item>
                  <Descriptions.Item label={<span>Số điểm đổi 1 lượt <Tag>Tùy chọn</Tag></span>}>
                    Cho phép khách dùng điểm tích lũy đổi thêm lượt chơi. Để trống nếu không cho đổi bằng điểm.
                  </Descriptions.Item>
                  <Descriptions.Item label={<span>Lượt miễn phí khởi tạo <Tag>Nâng cao</Tag></span>}>
                    Số lượt tặng thêm <strong>1 lần duy nhất</strong> khi khách mở chiến dịch lần đầu.
                  </Descriptions.Item>
                  <Descriptions.Item label={<span>Chế độ xác suất <Tag>Nâng cao</Tag></span>}>
                    <div><strong>Theo trọng số:</strong> Tỉ lệ trúng = Trọng số ô / Tổng trọng số các ô còn khả dụng.</div>
                    <div><strong>Theo tồn kho còn lại:</strong> Tự lấy số tồn kho ảo còn lại làm trọng số quay.</div>
                  </Descriptions.Item>
                  <Descriptions.Item label={<span>Bảo hiểm Pity <Tag>Nâng cao</Tag></span>}>
                    Nếu khách quay trượt (<em>Chúc may mắn</em>) liên tiếp đủ N lượt, lượt kế tiếp hệ thống tự động cho trúng một ô có quà. Để trống để tắt.
                  </Descriptions.Item>
                  <Descriptions.Item label={<span>Giới hạn đổi / chơi ngày <Tag>Nâng cao</Tag></span>}>
                    Chặn số lượt tối đa mỗi khách được đổi điểm hoặc được chơi trong 1 ngày để kiểm soát ngân sách.
                  </Descriptions.Item>
                </Descriptions>
              ),
            },
            {
              key: "prizes",
              label: "3. Cơ cấu ô giải thưởng (từ 2 đến 12 ô)",
              children: (
                <Descriptions column={1} size="small" bordered>
                  <Descriptions.Item label="Loại phần thưởng">
                    Gồm <strong>Điểm tích lũy</strong> (cộng thẳng vào ví điểm), <strong>Voucher</strong> / <strong>Quà hiện vật</strong> (lấy từ kho ưu đãi đang hoạt động), hoặc <strong>Chúc may mắn</strong> (ô trượt).
                  </Descriptions.Item>
                  <Descriptions.Item label="Trọng số (Weight)">
                    Độ ưu tiên trúng thưởng tương đối giữa các ô. Hệ thống tự tính và hiện sẵn phần trăm <code>%</code> bên cạnh để bạn dễ căn chỉnh.
                  </Descriptions.Item>
                  <Descriptions.Item label={<span>Tồn kho ảo <Tag>Nâng cao</Tag></span>}>
                    Số lượt trúng tối đa của ô này trong suốt chiến dịch. Khi về 0, ô này sẽ tự động không còn trúng nữa. Để trống = không giới hạn.
                  </Descriptions.Item>
                  <Descriptions.Item label={<span>Giới hạn trúng tối đa <Tag>Nâng cao</Tag></span>}>
                    Trần cứng số giải tối đa được phép phát ra cho ô này (an toàn song song với tồn kho ảo).
                  </Descriptions.Item>
                </Descriptions>
              ),
            },
          ]}
        />

        <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginBottom: 0 }}>
          Lưu ý: Sau khi kích hoạt chiến dịch, các thông số ảnh hưởng trực tiếp tới công bằng (Loại game, Chế độ xác suất, Giá đổi lượt, Lượt miễn phí cơ bản) sẽ được khóa. Bạn vẫn có thể sửa mô tả, thể lệ, nút nổi và gia hạn thời gian kết thúc.
        </Typography.Paragraph>
      </div>
    </Drawer>
  );
}
