# RoomMate · Frontend

React 19, TypeScript, Vite. Giao diện bám theo các màn đã thiết kế trên canvas (phong cách kính sáng).
Backend: `D:\FPTStudy\Backend-RoomMate` (ASP.NET Core, PostgreSQL + PostGIS). Kiểu dữ liệu và endpoint ở FE khớp code backend ngày 01/12/2026.

## Chạy trên máy

Cần **Node.js 20.19 trở lên** (hoặc 22.12 trở lên). Kiểm tra bằng `node -v`.

Mở terminal ở thư mục project (PowerShell, hoặc trong VS Code: menu Terminal → New Terminal), gõ từng lệnh:

```bash
npm install
```

```bash
npm run dev
```

Mở http://localhost:5173. Dừng bằng `Ctrl + C`.

`npm install` chạy lần đầu, và chạy lại mỗi khi `package.json` có thư viện mới (ví dụ sau khi `git pull` code của bạn khác). Thiếu thư viện thì `npm run dev` báo lỗi kiểu `Failed to resolve import "leaflet"`.

| Lệnh | Việc |
| --- | --- |
| `npm run dev` | Chạy để code, sửa file là trang tự cập nhật |
| `npm run build` | Kiểm tra kiểu TypeScript rồi đóng gói vào `dist/` |
| `npm run preview` | Chạy thử bản đã đóng gói |
| `npm run lint` | Kiểm tra code bằng oxlint |

Code trên GitHub: https://github.com/TranMinh0903/Roommate-FE-

## Cấu trúc thư mục

```
src/
  api/              Gọi backend. Mỗi file ghi sẵn endpoint ở đầu file
    client.ts       Hàm request() dùng chung: địa chỉ API, token, bóc { content } và đổi lỗi thành ApiError
    errors.ts       Câu báo lỗi tiếng Việt theo error.code của backend
    catalog.ts      Trường, tiện ích (GET /api/campuses, /api/amenities)
    rooms.ts        Tìm phòng, ghim bản đồ (GET /api/rooms, /api/rooms/map)
    mock/           Dữ liệu giả và bản giả của tìm kiếm, dùng khi chưa nối backend
  components/
    ui/             Button, Badge, Icon, Photo, Accordion, Pill, Segmented, FieldSelect
    layout/         Thanh menu, chân trang, khung trang, nền màu
    room/           Thẻ phòng: RoomCard (trang chủ), RoomResultCard (trang tìm kiếm)
  features/
    landing/        Trang chủ: sections/ là từng khối, content.ts là phần chữ
    search/         Trang tìm kiếm: searchState.ts (bộ lọc ↔ URL ↔ tham số API), bản đồ, bộ lọc, phân trang
  hooks/            useAsync (gọi API, theo dõi đang tải và lỗi), useMediaQuery
  lib/              Định dạng tiền, khoảng cách, thời gian; chữ tiếng Việt cho giá trị của backend; giới hạn lấy từ SRS
  pages/            Trang giữ chỗ cho màn chưa code, trang 404
  styles/           tokens.css (màu, bo góc, bóng), global.css
  types/            Kiểu dữ liệu, khớp DTO của backend
  routes.ts         Đường dẫn các trang
  App.tsx           Khai báo route
public/images/      Ảnh minh họa
```

## Quy ước

- Mỗi component gồm `TenComponent.tsx` và `TenComponent.module.css` đặt cạnh nhau.
- Màu, bo góc, bóng lấy từ biến trong `src/styles/tokens.css` (ví dụ `var(--primary)`).
- Import qua alias `@/`, ví dụ `import { Button } from '@/components/ui/Button'`.
- Chữ hiển thị viết tiếng Việt; tên biến, hàm, file viết tiếng Anh.
- Đường dẫn trang lấy từ `paths` trong `src/routes.ts`, không gõ tay chuỗi URL.
- Con số giới hạn (độ dài tiêu đề, số ảnh, bán kính, số phút...) lấy từ `src/lib/rules.ts`.
- Backend chỉ trả tiếng Anh (loại phòng, tên tiện ích, mã lỗi). Chữ tiếng Việt nằm ở `src/lib/labels.ts` và `src/api/errors.ts`.

## Nối backend thật

Mặc định app lấy dữ liệu giả trong `src/api/mock`, không cần backend.

1. Chạy backend: trong `D:\FPTStudy\Backend-RoomMate` gõ `dotnet run --project RoomMate.Presentation` (chạy ở http://localhost:5163).
2. Chép `.env.example` thành `.env.local` (file này không đẩy lên git). Nội dung chính:

```
VITE_USE_MOCK=false
VITE_API_PROXY=http://localhost:5163
```

3. Chạy lại `npm run dev`. Vite chuyển tiếp mọi request `/api/...` và `/hubs/...` (SignalR) sang backend nên không vướng CORS.

Backend luôn trả `{ statusCode, message, content, error }`. `request()` trong `src/api/client.ts` tự lấy `content`; khi lỗi thì ném `ApiError` có `code` (ví dụ `INVALID_CREDENTIALS`), `fieldErrors` theo từng ô và `message` tiếng Việt để hiện luôn.

## Bản đồ

Màn Tìm kiếm dùng **Leaflet** với ô bản đồ của **OpenStreetMap** (miễn phí, không cần khóa). Ghim gom cụm bằng `supercluster`.
Máy chủ ô bản đồ của OpenStreetMap chỉ cho dùng ít (đồ án, chạy thử) và bắt buộc ghi nguồn ở góc bản đồ. Khi chạy thật thì đổi nhà cung cấp bằng `VITE_MAP_TILE_URL` và `VITE_MAP_ATTRIBUTION` trong `.env.local`, không phải sửa code.

## Các trang

| Đường dẫn | Màn | Trạng thái |
| --- | --- | --- |
| `/` | Trang chủ | Đã code |
| `/tim-phong` | Tìm kiếm | Đã code (danh sách, bộ lọc, bản đồ, phân trang) |
| `/phong/:id` | Chi tiết phòng | Có thiết kế, chưa code |
| `/dang-nhap` | Đăng nhập, đăng ký | Có thiết kế, chưa code |
| `/da-luu` | Phòng đã lưu | Có thiết kế, chưa code |
| `/lich-hen` | Lịch hẹn xem phòng | Có thiết kế, chưa code |
| `/tin-nhan` | Tin nhắn | Có thiết kế, chưa code |
| `/chu-tro/day-tro` | Dãy trọ của tôi | Có thiết kế, chưa code |
| `/chu-tro/dang-phong` | Đăng phòng | Có thiết kế, chưa code |
| `/chu-tro/lich-xem` | Lịch xem phòng | Có thiết kế, chưa code |

### Tham số trên URL của trang Tìm kiếm

Bộ lọc nằm trên URL nên tải lại trang, bấm Quay lại hay gửi link đều giữ nguyên. Chi tiết ở `src/features/search/searchState.ts`.

| Tham số | Ví dụ | Ý nghĩa |
| --- | --- | --- |
| `truong` | mã cơ sở trường | Lọc quanh một cơ sở trường |
| `pham-vi` | `km-3`, `xe-may-15`, `xe-dap-10`, `di-bo-20` | Bán kính hoặc thời gian đi tới trường (cần `truong`) |
| `gia` | `duoi-2`, `duoi-3`, `3-5`, `tren-5` | Mức giá |
| `loai` | `BoardingRoom,Dormitory` | Loại phòng |
| `dien-tich`, `so-nguoi`, `gioi-tinh`, `tien-ich` | `15-25`, `2`, `nu`, `1,4` | Bộ lọc khác |
| `gio-tu-do`, `khong-chung-chu`, `thu-cung` | `1` | Quy định |
| `q` | `to hien thanh` | Từ khóa |
| `khu` | `ly-thuong-kiet` | Khu chọn từ trang chủ (đổi thành khung bản đồ) |
| `vung` | `bắc,nam,đông,tây` | Khung bản đồ sau khi bấm "Tìm trong khu vực này" |
| `sap-xep` | `gia-tang`, `gia-giam`, `gan`, `danh-gia` | Sắp xếp, mặc định mới cập nhật |
| `trang` | `2` | Trang |
| `che-do` | `ban-do`, `danh-sach` | Bật hoặc tắt bản đồ |

## Ảnh

Ảnh trong `public/images` là ảnh minh họa từ Unsplash (ghi nguồn ở chân trang). Thay bằng ảnh thật khi có.
