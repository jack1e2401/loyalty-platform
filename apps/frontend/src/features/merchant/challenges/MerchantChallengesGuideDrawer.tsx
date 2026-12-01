import { Drawer, Tag, Typography } from "antd";
import { Question } from "@phosphor-icons/react";

export function MerchantChallengesGuideDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose(): void;
}) {
  return (
    <Drawer
      title={
        <span className="flex items-center gap-2">
          <Question size={18} weight="bold" className="text-[#315e3d]" />
          <span>Hướng dẫn nhiệm vụ &amp; điểm danh</span>
        </span>
      }
      open={open}
      onClose={onClose}
      size="large"
    >
      <div className="space-y-5">
        <div className="rounded-lg border border-stone-200 bg-stone-50 p-4">
          <Typography.Text strong className="block text-stone-800">
            Quy trình 3 bước nhanh
          </Typography.Text>
          <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-stone-600">
            <li>
              <strong>Chọn loại nhiệm vụ</strong>: Số đơn hàng, Tổng chi tiêu, hoặc Điểm danh hằng ngày
              (có thể bật yêu cầu liên tiếp).
            </li>
            <li>
              <strong>Đặt phần thưởng &amp; mốc tiến độ</strong>: Thưởng điểm, lượt chơi minigame (tự động
              hoặc gắn 1 minigame cụ thể), hoặc cả hai.
            </li>
            <li>
              <strong>Đặt ngân sách &amp; kích hoạt</strong>: Hệ thống tự kiểm soát ngân sách điểm an toàn
              và xếp hàng FIFO nếu hết ngân sách tạm thời.
            </li>
          </ol>
        </div>

        <div className="space-y-3 text-xs leading-relaxed text-stone-600">
          <Typography.Title level={5} style={{ margin: 0 }}>
            Giải thích các loại &amp; quy tắc
          </Typography.Title>
          <div>
            <Tag color="green">Số đơn hàng</Tag>
            <span>Đếm số đơn hàng hợp lệ đã thanh toán trong thời gian diễn ra chiến dịch.</span>
          </div>
          <div>
            <Tag color="blue">Tổng chi tiêu</Tag>
            <span>Cộng dồn giá trị chi tiêu (VND) từ các đơn hàng hợp lệ.</span>
          </div>
          <div>
            <Tag color="gold">Điểm danh hằng ngày</Tag>
            <span>
              Thành viên bấm điểm danh mỗi ngày tại mục Săn thưởng; có thể bật chế độ{" "}
              <strong>Điểm danh liên tiếp</strong>.
            </span>
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
            <strong>Lưu ý khóa chỉnh sửa:</strong> Sau khi nhiệm vụ đã được kích hoạt hoặc có hội viên tham
            gia, các trường cấu trúc (loại, mục tiêu, phần thưởng cuối, ngày bắt đầu) sẽ bị khóa; bạn vẫn có
            thể tăng ngân sách, tăng số suất hoặc gia hạn ngày kết thúc.
          </div>
        </div>
      </div>
    </Drawer>
  );
}
