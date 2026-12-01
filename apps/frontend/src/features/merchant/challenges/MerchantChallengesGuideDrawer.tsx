import * as Dialog from "@radix-ui/react-dialog";
import { Question, X } from "@phosphor-icons/react";

export function MerchantChallengesGuideDrawer({ open, onClose }: { open: boolean; onClose(): void }) {
  return (
    <Dialog.Root open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-[#14251b]/45 backdrop-blur-[2px]" />
        <Dialog.Content className="surface fixed inset-y-0 right-0 z-50 flex w-[min(100vw,38rem)] flex-col overflow-hidden border-l border-[#e3e9e1] shadow-2xl outline-none">
          <header className="flex items-start justify-between gap-4 border-b border-[#edf1ea] p-5 sm:p-6">
            <div>
              <div className="flex items-center gap-2 text-[#315e3d]">
                <Question size={20} weight="bold" />
                <Dialog.Title className="text-lg font-extrabold">Hướng dẫn nhiệm vụ</Dialog.Title>
              </div>
              <Dialog.Description className="mt-1 text-sm leading-5 muted">
                Cách thiết lập mục tiêu, phần thưởng và theo dõi kết quả.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Đóng hướng dẫn"
                className="grid size-9 shrink-0 place-items-center rounded-full text-[#66766b] transition hover:bg-[#edf4e9] hover:text-[#20392a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#91b297]"
              >
                <X size={18} />
              </button>
            </Dialog.Close>
          </header>

          <div className="space-y-5 overflow-y-auto p-5 sm:p-6">
            <section className="rounded-2xl border border-[#dfe9d9] bg-[#f5f8f2] p-4">
              <h2 className="font-bold text-[#304735]">Bắt đầu trong 5 bước</h2>
              <ol className="mt-2 list-inside list-decimal space-y-1.5 text-sm leading-6 text-[#526755]">
                <li>Đặt tên và mô tả nhiệm vụ.</li>
                <li>Chọn loại nhiệm vụ, mục tiêu và phần thưởng cuối.</li>
                <li>Đặt thời hạn, ngân sách điểm và số suất thưởng cuối.</li>
                <li>Thiết lập mốc tiến độ và phần thưởng riêng nếu cần.</li>
                <li>Rà soát, lưu bản nháp rồi kích hoạt khi sẵn sàng.</li>
              </ol>
            </section>

            <section className="space-y-3">
              <h2 className="font-bold text-[#304735]">Cách tính tiến độ</h2>
              <div className="space-y-2 text-sm leading-6 text-[#596b5d]">
                <p>
                  <strong>Số đơn hàng:</strong> tính đơn đã thanh toán trong thời gian nhiệm vụ.
                </p>
                <p>
                  <strong>Điểm danh hằng ngày:</strong> mỗi thành viên điểm danh một lần mỗi ngày theo giờ
                  Việt Nam. Nếu yêu cầu liên tiếp, bỏ lỡ một ngày sẽ bắt đầu lại chuỗi.
                </p>
                <p>
                  <strong>Tổng chi tiêu:</strong> cộng giá trị đơn đã thanh toán; hoàn đơn có thể làm giảm
                  tiến độ và thu hồi phần thưởng liên quan.
                </p>
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="font-bold text-[#304735]">Phần thưởng, ngân sách và số suất</h2>
              <ul className="list-inside list-disc space-y-2 text-sm leading-6 text-[#596b5d]">
                <li>
                  Phần thưởng cuối đặt ở bước Mục tiêu. Ở bước Các mốc, có thể đặt thêm điểm hoặc lượt chơi
                  cho từng mốc. Ô để trống ở mốc cuối dùng mức thưởng đã đặt ở bước Mục tiêu.
                </li>
                <li>
                  Ngân sách tổng dùng cho phần thưởng điểm. Có thể chọn minigame nhận lượt; nếu để trống, hệ
                  thống ưu tiên minigame nổi bật đang hoạt động, sau đó chọn chiến dịch đang hoạt động mới
                  nhất. Cần có minigame đang hoạt động để cấp lượt chơi.
                </li>
                <li>
                  Giới hạn số suất áp dụng cho phần thưởng cuối. Nếu phần thưởng cuối có điểm và ngân sách
                  chưa đủ, thành viên chuyển sang trạng thái Chờ ngân sách.
                </li>
                <li>
                  Khi có giới hạn suất, thành viên đạt mục tiêu trước được xét trước. Trong thời gian hoạt
                  động, tăng số suất có thể đưa người đang Hết suất vào hàng chờ xét thưởng.
                </li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2 className="font-bold text-[#304735]">Trạng thái chiến dịch</h2>
              <ul className="list-inside list-disc space-y-2 text-sm leading-6 text-[#596b5d]">
                <li>
                  <strong>Bản nháp:</strong> đã lưu, chưa nhận tiến độ từ thành viên.
                </li>
                <li>
                  <strong>Đang hoạt động:</strong> nhận hoạt động đủ điều kiện trong thời hạn đã đặt.
                </li>
                <li>
                  <strong>Tạm dừng:</strong> ngừng nhận tiến độ mới; tiến độ và phần thưởng đang chờ được giữ
                  lại.
                </li>
                <li>
                  <strong>Đã kết thúc:</strong> đã hết thời hạn. <strong>Đã lưu trữ:</strong> ngừng nhận tiến
                  độ mới và giữ lịch sử.
                </li>
              </ul>
            </section>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
