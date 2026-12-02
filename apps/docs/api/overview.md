# Tổng quan API & Xác thực

Backend IncomSG chạy trên **Express 5 + Prisma 7 + MySQL** tại cổng mặc định `http://localhost:3000`.

## Xác thực (Authentication)

- Sử dụng **JWT Access Token** (`Authorization: Bearer <token>`) kết hợp **Refresh Token** lưu qua HttpOnly Cookie.
- Các endpoint chính:
  - `POST /api/auth/login` — Đăng nhập (trả về `accessToken` và thông tin `user` kèm `permissions`, `branches`).
  - `POST /api/auth/refresh` — Làm mới `accessToken` và đồng bộ lại `permissions` mới nhất.
  - `POST /api/auth/logout` — Đăng xuất và thu hồi refresh session.

## Swagger / OpenAPI

Tài liệu API tương tác (Swagger UI) sẽ được tích hợp tại endpoint `/api-docs` trên backend ở Milestone tiếp theo để bạn có thể xem schema và test trực tiếp từng API.
