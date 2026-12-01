import type { ReactNode } from "react";
import { Card, Steps, Typography } from "antd";

export const challengeEditorSteps = [
  { title: "Thông tin", hint: "Tên và mô tả" },
  { title: "Mục tiêu & điểm cuối", hint: "Điều kiện và thưởng cuối" },
  { title: "Thời hạn & ngân sách", hint: "Lịch chạy chiến dịch" },
  { title: "Các mốc", hint: "Hành trình tiến độ" },
  { title: "Rà soát", hint: "Kiểm tra trước khi lưu" },
] as const;

export function ChallengeEditorStep({
  activeStep,
  title,
  description,
  children,
}: {
  activeStep: number;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4">
      <Card size="small">
        <nav aria-label="Các bước tạo nhiệm vụ">
          <Steps
            current={activeStep}
            size="small"
            items={challengeEditorSteps.map((step) => ({
              title: step.title,
              content: <span className="hidden lg:inline">{step.hint}</span>,
            }))}
          />
        </nav>
      </Card>

      <Card size="small">
        <section aria-labelledby="challenge-editor-step-title" className="space-y-4">
          <div>
            <Typography.Title level={4} id="challenge-editor-step-title" style={{ margin: 0 }}>
              {title}
            </Typography.Title>
            <Typography.Text type="secondary" className="text-sm">
              {description}
            </Typography.Text>
          </div>
          <div className="space-y-4">{children}</div>
        </section>
      </Card>
    </div>
  );
}
