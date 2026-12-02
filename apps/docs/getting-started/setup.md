# Cài đặt & Chạy Local

## Yêu cầu môi trường

- **Node.js** `>= 22.12`
- **MySQL** (đang chạy local hoặc Docker)

## Các bước cài đặt

### 1. Cài đặt dependencies

Chạy tại thư mục gốc của monorepo:

```bash
npm ci
```

### 2. Cấu hình biến môi trường

Mỗi ứng dụng (`apps/backend`, `apps/frontend`) sử dụng file `.env` riêng theo mẫu `.env.example`.

### 3. Khởi tạo Database & Seed dữ liệu

```bash
# Chạy Prisma migration
npm run db:migrate:deploy -w apps/backend

# Seed cửa hàng, Owner, chính sách Loyalty và nhóm quyền mặc định
npm run db:seed -w apps/backend

# (Tùy chọn) Seed dữ liệu demo Staff, RBAC & Chi nhánh
npm run db:seed:rbac -w apps/backend
```

### 4. Chạy ứng dụng

```bash
# Chạy đồng thời Frontend (5173) và Backend (3000)
npm run dev

# Chạy trang tài liệu VitePress
npm run docs:dev
```
