# RoomMate · Frontend

React 19, TypeScript, Vite. Giao diện bám theo các màn đã thiết kế trên canvas (phong cách kính sáng).
Backend: `D:\FPTStudy\Backend-RoomMate` (ASP.NET Core, PostgreSQL + PostGIS). Kiểu dữ liệu và endpoint ở FE khớp code backend ngày 02/12/2026.
Giao diện song ngữ Việt - Anh (nút VI | EN trên thanh menu).

## Chạy trên máy

Cần **Node.js 22.12 trở lên** (thư viện song ngữ i18next đòi bản này). Kiểm tra bằng `node -v`; máy đang dùng Node 20 thì cài bản LTS mới ở https://nodejs.org rồi mở lại terminal.

Mở terminal ở thư mục project (PowerShell, hoặc trong VS Code: menu Terminal → New Terminal), gõ từng lệnh:

```bash
npm install
```

```bash
npm run dev
```

Mở http://localhost:5173. Dừng bằng `Ctrl + C`.

`npm install` chạy lần đầu, và chạy lại mỗi khi `package.json` có thư viện mới (ví dụ sau khi `git pull` code của bạn khác, hoặc bản này vừa thêm `i18next`, `react-i18next`). Thiếu thư viện thì `npm run dev` báo lỗi kiểu `Failed to resolve import "react-i18next"`.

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
    client.ts       Hàm request() dùng chung: địa chỉ API, gắn token, mã thiết bị, bóc { content }, đổi lỗi thành ApiError, gặp 401 thì làm mới token rồi gửi lại
    errors.ts       Câu báo lỗi theo error.code của backend (chữ nằm ở i18n/locales, mục errors)
    auth.ts         Đăng ký, OTP, đăng nhập (mật khẩu, Google, Facebook), làm mới token, đăng xuất, quên và đổi mật khẩu
    catalog.ts      Trường, tiện ích, tỉnh và xã/phường (GET /api/campuses, /api/amenities, /api/locations/...)
    rooms.ts        Tìm phòng, bản đồ, chi tiết phòng, hiện số, ước tính chi phí, đánh giá, đặt lịch, mở chat
    saved.ts        Tin đã lưu, phòng đã xem
    appointments.ts Lịch hẹn của người thuê; lịch của chủ trọ (lọc theo trạng thái, khoảng ngày), xác nhận, từ chối, hủy lịch
    chat.ts         Hội thoại, tin nhắn, đã xem, chặn
    realtime.ts     Kết nối SignalR /hubs/realtime: tin mới, "đã xem", thông báo mới, tự nối lại
    notifications.ts Trung tâm thông báo: danh sách (mới nhất trước, tải thêm), số chưa đọc, đánh dấu đã đọc
    reports.ts      Báo cáo tin phòng, cuộc trò chuyện, hồ sơ ở ghép
    roommates.ts    Tìm bạn ở ghép: hồ sơ, bật/tắt, gợi ý, chi tiết kèm điểm, lời mời, ẩn hồ sơ
    listings.ts     Dãy trọ và phòng của chủ trọ: thêm, sửa, xóa dãy; phòng của tôi, đổi trạng thái, xác nhận còn trống, xóa, thống kê 7/30 ngày
    ai.ts           AI viết mô tả tin đăng (POST /api/ai/listing-description)
    tenancies.ts    Lượt thuê đang hoạt động của chủ trọ (phòng nào đang có người thuê)
    users.ts        Hồ sơ (GET/PUT /api/users/me), đổi email bằng mã xác nhận, tài khoản nhận tiền, xóa tài khoản
    uploads.ts      Tải ảnh: xin chữ ký, nén ảnh, gửi thẳng lên Cloudinary (ảnh đại diện, ảnh chat, ảnh phòng)
    mock/           Dữ liệu giả (tài khoản, phòng, tin đã lưu...), dùng khi chưa nối backend; landlord.ts: dãy trọ, phòng của chủ trọ (listingSeed.ts: dữ liệu ban đầu)
  auth/             Phiên đăng nhập (session.ts), chặn trang theo vai trò (RequireAuth.tsx), tải thư viện Google, Facebook (socialProviders.ts)
  i18n/             Song ngữ: index.ts khởi tạo, locales/vi.ts (bản gốc) và locales/en.ts
  components/
    ui/             Button, Badge, Icon, Photo, Accordion, Pill, Segmented, FieldSelect, Dialog, Toaster (thông báo nhỏ)
    form/           Ô nhập có nhãn và báo lỗi, ô mật khẩu (kèm quy tắc), ô mã OTP, ô số tiền (AmountField)
    layout/         Thanh menu, chân trang, khung trang, nền màu
    room/           Thẻ phòng: RoomCard (trang chủ), RoomResultCard (trang tìm kiếm)
    nav/            Link, NavLink, useAppNavigate: bản có hiệu ứng chuyển trang của react-router
  features/
    landing/        Trang chủ: sections/ là từng khối, content.ts là phần chữ
    search/         Trang tìm kiếm: searchState.ts (bộ lọc ↔ URL ↔ tham số API), bản đồ, bộ lọc, phân trang
    auth/           Đăng nhập, đăng ký (chọn vai trò → thông tin → OTP), quên mật khẩu; social/ là nút Google, Facebook
    account/        Tài khoản: sửa hồ sơ (ProfileForm), đổi email (EmailChangeDialog), đổi mật khẩu, tài khoản nhận tiền (PayoutAccountCard), xóa tài khoản (DeleteAccountSection), thanh tab của khu tài khoản
    room/           Chi tiết phòng: ảnh, liên hệ, các khối thông tin, ước tính chi phí, đánh giá, đặt lịch, báo cáo
    saved/          Phòng đã lưu và đã xem; useSavedRooms.ts dùng chung cho mọi nút tim
    appointments/   Lịch hẹn xem phòng của người thuê: thẻ lịch, hộp hủy lịch
    properties/     Dãy trọ của tôi: danh sách dãy, hàng phòng (RoomRow), form dãy trọ kèm ghim bản đồ (PropertyForm, LocationPicker), hộp thêm/sửa/xóa dãy
    listing/        Đăng phòng 4 bước: ListingWizard, từng bước (Step*.tsx), thẻ xem trước và danh sách điều kiện, bản nháp lưu ở trình duyệt (drafts.ts), hàng bản nháp ở Dãy trọ của tôi
    viewings/       Lịch xem phòng của chủ trọ: thẻ yêu cầu, lịch tuần, thanh chi tiết, hộp từ chối / hủy kèm lý do
    messages/       Tin nhắn: danh sách hội thoại, khung chat, ô soạn tin; useChat.ts giữ trạng thái và nghe realtime
    notifications/  Thông báo: màn danh sách, dựng câu theo ngôn ngữ và link theo loại, số chưa đọc dùng chung (chuông, tab)
    roommates/      Tìm bạn ở ghép: 4 mục (gợi ý, lời mời, hồ sơ của tôi, đã ẩn), thẻ gợi ý, chi tiết hồ sơ, hộp mời
  hooks/            useAsync (gọi API, theo dõi đang tải và lỗi, nhớ kết quả gần đây), useMediaQuery
  lib/              Định dạng tiền, khoảng cách, thời gian theo ngôn ngữ; chữ cho giá trị của backend; kiểm tra ô nhập; giới hạn lấy từ SRS; danh sách ngân hàng VietQR (banks.ts); hiệu ứng chuyển trang (viewTransition.ts)
  pages/            Trang giữ chỗ cho màn chưa code, trang 404
  styles/           tokens.css (màu, bo góc, bóng), global.css, transitions.css (hiệu ứng chuyển trang)
  types/            Kiểu dữ liệu, khớp DTO của backend
  routes.ts         Đường dẫn các trang
  App.tsx           Khai báo route
public/images/      Ảnh minh họa
```

## Quy ước

- Mỗi component gồm `TenComponent.tsx` và `TenComponent.module.css` đặt cạnh nhau.
- Màu, bo góc, bóng lấy từ biến trong `src/styles/tokens.css` (ví dụ `var(--primary)`).
- Import qua alias `@/`, ví dụ `import { Button } from '@/components/ui/Button'`.
- Không viết chữ hiển thị thẳng trong JSX. Thêm khóa vào `src/i18n/locales/vi.ts` và `en.ts`, rồi dùng `t('khoa')` (xem mục Song ngữ). Tên biến, hàm, file viết tiếng Anh; chú thích trong code viết tiếng Việt.
- Đường dẫn trang lấy từ `paths` trong `src/routes.ts`, không gõ tay chuỗi URL.
- Con số giới hạn (độ dài tiêu đề, số ảnh, bán kính, số phút...) lấy từ `src/lib/rules.ts`.
- Backend chỉ trả tiếng Anh (loại phòng, tên tiện ích, mã lỗi). `src/lib/labels.ts` và `src/api/errors.ts` đổi chúng thành chữ theo ngôn ngữ đang chọn.
- Gọi API trong component qua `useAsync` (đang tải, lỗi, thử lại). Báo nhanh "Đã lưu", "Đã chép đường dẫn" bằng `toast()` trong `src/components/ui/toast.ts`.

## Song ngữ (react-i18next)

- Chữ nằm ở `src/i18n/locales/vi.ts` (bản gốc) và `en.ts`. `en.ts` khai báo kiểu theo `vi.ts`, nên thiếu khóa hay gõ sai tên khóa thì `npm run build` báo lỗi ngay.
- Trong component: `const { t } = useTranslation()` rồi `t('auth.login.title')`. Chèn giá trị: `t('search.heading.all', { count: 12 })` với chữ `'{{count}} phòng đang cho thuê'`.
- Khóa có số đếm viết hai bản `_one` và `_other` ở cả hai file (tiếng Anh cần số ít, số nhiều).
- Ngoài component (hàm định dạng, câu báo lỗi): `import i18n from '@/i18n'` rồi `i18n.t(...)`. Tiền, số, ngày tự định dạng theo ngôn ngữ (`src/lib/format.ts`).
- Ngôn ngữ chọn được lưu ở trình duyệt (`roommate.lang`). Lần đầu vào thì theo ngôn ngữ của trình duyệt. Backend chưa lưu ngôn ngữ theo tài khoản (ghi trong BAN_GIAO.md).

## Đăng nhập và phiên

- Đăng nhập xong, cặp token và thông tin người dùng lưu ở `localStorage` (`roommate.session`). Mọi request tự gắn `Authorization: Bearer ...` và `X-Device-Id`.
- Access token sống 15 phút. Còn dưới 30 giây thì FE làm mới trước khi gửi. Backend vẫn trả 401 thì làm mới một lần rồi gửi lại đúng một lần.
- Backend đổi refresh token mỗi lần làm mới, và coi việc dùng lại token cũ là bị lộ (đăng xuất mọi thiết bị). Vì vậy chỉ một nơi được làm mới tại một thời điểm: các request cùng lúc dùng chung một lần làm mới, các tab dùng khóa `navigator.locks`. Tab này đăng nhập, đăng xuất hay làm mới thì tab khác cập nhật theo.
- Làm mới thất bại (hết hạn, bị thu hồi, tài khoản bị khóa): xóa phiên, trang đang cần đăng nhập tự chuyển về `/dang-nhap?tiep=<trang cũ>` kèm câu "Phiên đăng nhập đã hết".
- Bọc route bằng `<RequireAuth roles={['Tenant']}>` để chặn khách và sai vai trò (xem `src/App.tsx`).
- Trong component: `useUser()` lấy người đang đăng nhập (null nếu là khách); `logout()`, `logoutEverywhere()`, `endDeletedSession()` (sau khi xóa tài khoản) trong `src/auth/session.ts`.

### Đăng nhập bằng Google, Facebook (FR-AUTH-10)

- Nút Google, Facebook nằm dưới form đăng nhập và ở bước chọn vai trò của trang đăng ký. Code ở `src/features/auth/social/`.
- Bấm nút → lấy token từ Google/Facebook → gửi `POST /api/auth/google` (ID token) hoặc `/api/auth/facebook` (access token).
  Đã gắn tài khoản, hoặc email trùng một tài khoản đã xác minh: đăng nhập luôn (tài khoản đó được gắn thêm Google/Facebook, mật khẩu cũ vẫn dùng được).
  Lần đầu, chưa có tài khoản: backend trả `REGISTRATION_REQUIRED`, thẻ form đổi sang bước **Tạo tài khoản mới** (vai trò, số điện thoại bắt buộc với Chủ trọ, đồng ý điều khoản) rồi gửi lại cùng token. Không cần mã OTP.
- Xong thì giống đăng nhập bằng mật khẩu: lưu phiên, quay lại `?tiep=` hoặc trang theo vai trò. Lỗi (email chưa xác minh, Facebook không chia sẻ email, email đã gắn tài khoản Google khác, tài khoản bị khóa, backend chưa cấu hình...) hiện ngay dưới hai nút.
- Tài khoản tạo bằng Google/Facebook chưa có mật khẩu; muốn đăng nhập bằng mật khẩu thì dùng Quên mật khẩu.
- Thư viện của Google (`accounts.google.com/gsi/client`) và Facebook (`connect.facebook.net/.../sdk.js`) chỉ tải khi trang có nút này mở ra.
- Google chỉ cấp ID token qua nút do chính Google vẽ, nên nút đó được vẽ trong suốt đè lên nút Google của RoomMate (xem `GoogleButton` trong `SocialButtons.tsx`).
- **Dữ liệu giả:** không gọi Google/Facebook. Bấm nút thì mở hộp chọn tài khoản demo (ghi rõ "Bản demo"): tài khoản trùng email tài khoản mẫu (gắn và đăng nhập), tài khoản mới (hỏi vai trò), email chưa xác minh (bị từ chối), Facebook có ô bỏ chia sẻ email, và ô tự nhập tài khoản khác. Mock chạy đúng các quy tắc của `AuthService.ExternalLoginAsync`.

Cấu hình khi nối backend thật (thiếu mã nào thì ẩn nút đó):

1. Google: vào https://console.cloud.google.com/auth/clients, tạo (hoặc mở) client loại **Web application**, thêm `http://localhost:5173` vào **Authorized JavaScript origins**. Chép Client ID vào `VITE_GOOGLE_CLIENT_ID` trong `.env.local`; backend dùng đúng mã này ở `GoogleAuth:WebClientId`.
2. Facebook: vào https://developers.facebook.com/apps, tạo app có sản phẩm **Facebook Login**, bật quyền `email`. Chép App ID vào `VITE_FACEBOOK_APP_ID`; backend cần `FacebookAuth:AppId` và `FacebookAuth:AppSecret` (App Secret chỉ để ở backend).
   Facebook chỉ cho đăng nhập trên trang **https** (kể cả khi chạy ở máy): mở web qua https (ví dụ một đường hầm như ngrok, cloudflared, hoặc thêm `@vitejs/plugin-basic-ssl`) và khai báo địa chỉ đó trong cấu hình Facebook Login. Mở bằng http thì nút báo lỗi này.
3. Chạy lại `npm run dev` (Vite chỉ đọc `.env.local` lúc khởi động).

Chế độ dữ liệu giả có sẵn tài khoản (mật khẩu đều là `Matkhau@123`, mã OTP luôn là `123456`):

| Tài khoản | Vai trò |
| --- | --- |
| `sinhvien@roommate.vn` hoặc `0901 234 567` | Người thuê (đã lưu sẵn 6 tin; lần đầu mở Lịch hẹn có sẵn 7 lịch đủ các trạng thái, một lịch đang chờ ở phòng của chủ trọ mẫu; Tin nhắn có sẵn 2 cuộc trò chuyện) |
| `chutro@roommate.vn` hoặc `0912 345 678` | Chủ trọ (chủ hai dãy "Cô Lan" gần ĐH KHTN, 9 phòng đủ các trạng thái: đã duyệt, chờ duyệt, bị từ chối, tự ẩn, quá 30 ngày chưa xác nhận, đang có lượt thuê, sắp trống; Lịch xem phòng có sẵn lịch đủ các trạng thái, Tin nhắn có sẵn 2 cuộc trò chuyện) |

Hai tài khoản dùng chung dữ liệu giả: người thuê mẫu đặt lịch hay nhắn tin ở phòng của chủ trọ mẫu thì đăng nhập chủ trọ mẫu sẽ thấy; chủ trọ xác nhận, từ chối thì Lịch hẹn của người thuê đổi theo. Dãy trọ và phòng của chủ trọ nằm trong dữ liệu giả (`src/api/mock/landlord.ts`, dữ liệu ban đầu ở `listingSeed.ts`): chủ trọ sửa, đổi trạng thái, xóa hay thêm phòng thì tìm kiếm, chi tiết phòng, đặt lịch, tin nhắn đổi theo (phòng Đã duyệt còn trống mới tìm thấy, phòng Chờ duyệt hay Ẩn thì không).

Dữ liệu giả lưu ở trình duyệt (key `roommate.mock.db`). Muốn làm lại từ đầu: mở Console của trình duyệt (F12) gõ `resetMockDb()` rồi tải lại trang. Xóa thử một tài khoản mẫu thì tài khoản đó không đăng nhập được, email và số điện thoại của nó không đăng ký lại được trong 24 giờ giống backend; `resetMockDb()` trả lại tài khoản mẫu.

## Nối backend thật

Mặc định app lấy dữ liệu giả trong `src/api/mock`, không cần backend.

1. Chạy backend: trong `D:\FPTStudy\Backend-RoomMate` gõ `dotnet run --project RoomMate.Presentation` (chạy ở http://localhost:5163).
2. Chép `.env.example` thành `.env.local` (file này không đẩy lên git). Nội dung chính:

```
VITE_USE_MOCK=false
VITE_API_PROXY=http://localhost:5163
```

3. Chạy lại `npm run dev`. Vite chuyển tiếp mọi request `/api/...` và `/hubs/...` (SignalR) sang backend nên không vướng CORS.

Backend luôn trả `{ statusCode, message, content, error }`. `request()` trong `src/api/client.ts` tự lấy `content`; khi lỗi thì ném `ApiError` có `code` (ví dụ `INVALID_CREDENTIALS`), `fieldErrors` theo từng ô và `message` theo ngôn ngữ đang chọn để hiện luôn.

## Hiệu ứng chuyển trang

Dùng View Transition API có sẵn của trình duyệt (Chrome, Edge, Safari 18+); trình duyệt chưa hỗ trợ hoặc người dùng bật "giảm chuyển động" thì đổi trang bình thường.

- Đổi trang: trang mới hiện trong một ô cửa nở ra từ đúng chỗ vừa bấm, trang cũ lùi ra sau. Quay lại thì ô cửa khép về chỗ cũ.
- Bấm thẻ phòng: ảnh trên thẻ bay vào khung ảnh lớn của trang chi tiết; Quay lại thì ảnh bay về đúng thẻ, cuộn về đúng chỗ.
- Đổi VI | EN: chữ mới loang ra từ nút như vệt mực.
- Đăng nhập ↔ đăng ký ↔ quên mật khẩu: khung ảnh đứng yên, thẻ form đổi dáng; các bước đăng ký trượt qua lại; gửi sai thì thẻ lắc nhẹ.

Trong code: dùng `Link`, `NavLink` từ `@/components/nav/AppLink` và `useAppNavigate()` thay cho bản của react-router để có hiệu ứng. Logic ở `src/lib/viewTransition.ts`, CSS ở `src/styles/transitions.css`.

## Bản đồ

Màn Tìm kiếm dùng **Leaflet** với ô bản đồ của **OpenStreetMap** (miễn phí, không cần khóa). Ghim gom cụm bằng `supercluster`.
Máy chủ ô bản đồ của OpenStreetMap chỉ cho dùng ít (đồ án, chạy thử) và bắt buộc ghi nguồn ở góc bản đồ. Khi chạy thật thì đổi nhà cung cấp bằng `VITE_MAP_TILE_URL` và `VITE_MAP_ATTRIBUTION` trong `.env.local`, không phải sửa code.

## Các trang

| Đường dẫn | Màn | Trạng thái |
| --- | --- | --- |
| `/` | Trang chủ | Đã code |
| `/tim-phong` | Tìm kiếm | Đã code (danh sách, bộ lọc, bản đồ, phân trang) |
| `/phong/:id` | Chi tiết phòng | Đã code (ảnh, hiện số, chat, đặt lịch, bảng giá, ước tính chi phí, đánh giá, phòng tương tự, báo cáo) |
| `/dang-nhap` | Đăng nhập | Đã code (mật khẩu, Google, Facebook). `?tiep=/da-luu`: đăng nhập xong quay lại trang đó |
| `/dang-ky` | Đăng ký (vai trò → thông tin → OTP, hoặc Google, Facebook) | Đã code. `?vai-tro=chu-tro` chọn sẵn Chủ trọ |
| `/quen-mat-khau` | Quên mật khẩu (OTP + mật khẩu mới) | Đã code |
| `/tai-khoan/doi-mat-khau` | Tài khoản: sửa hồ sơ, đổi email (mã xác nhận), đổi mật khẩu, tài khoản nhận tiền, xóa tài khoản | Đã code, cần đăng nhập |
| `/da-luu` | Phòng đã lưu | Đã code, chỉ Người thuê |
| `/da-xem` | Phòng đã xem | Đã code, chỉ Người thuê |
| `/lich-hen` | Lịch hẹn xem phòng | Đã code, chỉ Người thuê (lọc theo trạng thái, hủy lịch kèm lý do, nhắn chủ trọ, đặt lịch khác). `?loc=sap-toi`, `da-ket-thuc`, `cho-xac-nhan`, `da-xac-nhan`, `da-dien-ra`, `bi-tu-choi`, `da-huy`, `het-han` |
| `/o-ghep` | Tìm bạn ở ghép | Đã code, chỉ Người thuê (gợi ý kèm % hợp nhau, chi tiết 8 tiêu chí, mời, chấp nhận/từ chối/hủy lời mời, hồ sơ của tôi, bật/tắt, ẩn, chặn, báo cáo). `?muc=loi-moi` (`&hop=da-gui`), `ho-so`, `da-an`; `?nguoi=<userId>` mở sẵn hồ sơ một người |
| `/tin-nhan` | Tin nhắn | Đã code, cần đăng nhập (realtime, đã xem, số chưa đọc, chặn, báo cáo). `?hoi-thoai=<id>` mở thẳng một cuộc trò chuyện |
| `/thong-bao` | Thông báo | Đã code, cần đăng nhập (mọi vai trò): danh sách theo ngày, lọc chưa đọc, đánh dấu đã đọc hết, thông báo mới tới qua realtime; chuông có số chưa đọc trên thanh menu |
| `/chu-tro/day-tro` | Dãy trọ của tôi | Đã code, chỉ Chủ trọ (thêm, sửa, xóa dãy; đổi nhanh trạng thái phòng, xác nhận còn trống, xóa phòng, thống kê 7/30 ngày, lịch xem sắp tới). `?day=<mã dãy>`, `loc=dang-hien-thi`, `cho-duyet`, `can-sua`, `khong-hien-thi`, `ky=30` |
| `/chu-tro/dang-phong` | Đăng phòng | Đã code, chỉ Chủ trọ (4 bước, tạo dãy mới ngay ở bước 1, tải ảnh, AI viết mô tả, xem trước, tự lưu bản nháp; sửa và gửi duyệt lại tin đã gửi). `?day=<mã dãy>` đăng vào dãy đó, `?nhap=<mã nháp>` tiếp tục bản nháp, `?phong=<mã phòng>` sửa tin |
| `/chu-tro/lich-xem` | Lịch xem phòng | Đã code, chỉ Chủ trọ (Cần xác nhận / Sắp tới / Đã qua, lịch tuần, xác nhận, từ chối, hủy kèm lý do, nhắn người thuê). `?loc=sap-toi`, `da-qua` |

### Tin nhắn

- Danh sách và tin nhắn tải qua REST (`src/api/chat.ts`); tin mới và "đã xem" của người kia tới qua SignalR `/hubs/realtime` (`src/api/realtime.ts`), token gửi qua query `access_token` như backend yêu cầu. Kết nối mở khi đã đăng nhập (chuông thông báo trên thanh menu cũng nghe kênh này).
- Mất kết nối thì tự nối lại và báo trên khung chat; nối lại xong thì tải lại danh sách và tin mới nhất để không sót tin.
- Đang mở một cuộc trò chuyện và tab đang hiện thì tự đánh dấu đã xem (`POST /read`). Tiêu đề tab có số tin chưa đọc.
- Enter để gửi, Shift + Enter xuống dòng; đang gõ dấu bằng bộ gõ (IME) thì Enter không gửi.
- Gửi ảnh: nút ảnh cạnh ô nhập (hoặc dán ảnh), tối đa 5 ảnh mỗi tin (BR-31). Ảnh tải lên Cloudinary ngay khi chọn, có tiến độ trên từng ảnh; nút Gửi chờ ảnh tải xong. Tin chỉ có ảnh cũng gửi được.
- Chế độ dữ liệu giả: tin đầu tiên bạn gửi trong một cuộc trò chuyện, chủ trọ giả "xem" sau 2 giây và trả lời sau 4 giây, để thử được phần realtime.

### Thông báo

- Không có tấm thiết kế riêng: dựng theo kiểu các màn Đã lưu, Lịch hẹn (thẻ kính, Segmented). Chuông trên thanh menu và tab "Thông báo"
  trong thanh tài khoản có số chưa đọc (`src/features/notifications/unread.ts`, dùng chung một số).
- Backend lưu tiêu đề, nội dung bằng tiếng Anh; `data.args` có giá trị gốc (tên người, tên phòng, giờ UTC, lý do...) nên web dựng lại câu
  theo ngôn ngữ đang chọn (`notificationView.ts`, chữ ở `notifications.types` trong i18n). Thông báo cũ không có `args` thì tiêu đề vẫn
  dịch theo loại, nội dung giữ câu tiếng Anh của backend.
- Bấm một thông báo: đánh dấu đã đọc rồi mở đúng màn hình (lịch hẹn hoặc lịch xem phòng, sửa tin bị từ chối, Dãy trọ của tôi, lời mời ở ghép,
  cuộc trò chuyện...). Loại chưa có màn hình trên web (lượt thuê, hóa đơn, chi chung) ghi "Xem chi tiết trong ứng dụng RoomMate trên điện thoại".
- Thông báo mới tới qua SignalR (sự kiện `notification`): chuông tăng số, hiện báo nhỏ kèm nút Xem, màn Thông báo thêm lên đầu danh sách.
  Vì chuông nằm trên thanh menu, người đã đăng nhập luôn giữ một kết nối realtime (trước đây chỉ mở ở màn Tin nhắn).
- Dữ liệu giả: chủ trọ mẫu và người thuê mẫu có sẵn vài thông báo; đặt lịch, xác nhận, từ chối, hủy lịch, mời và chấp nhận ở ghép tạo
  thông báo cho bên kia giống backend (`src/api/mock/notifications.ts`).

### Tài khoản nhận tiền

- Ngân hàng, số tài khoản, tên chủ tài khoản để sinh mã VietQR (FR-AUTH-07). Chủ trọ cần có trước khi gửi hóa đơn (backend báo `PAYOUT_ACCOUNT_REQUIRED`); Người thuê khai báo nếu muốn bạn cùng phòng chuyển tiền chia chung qua mã QR. Cả hai vai trò đều thấy thẻ này.
- Backend không có danh sách ngân hàng, chỉ nhận mã BIN 6 số và tên ngân hàng. FE giữ danh sách ở `src/lib/banks.ts` (mã BIN theo VietQR). Tài khoản đã lưu với ngân hàng ngoài danh sách (lưu từ app) vẫn hiện và sửa được.
- Số tài khoản 6 đến 19 chữ số (khoảng trắng, dấu chấm, gạch được bỏ đi). Tên chủ tài khoản được đổi thành chữ in hoa không dấu như trên thẻ (`toBankName` trong `src/lib/validate.ts`, giống `UserValidator.ToBankName`); ô nhập hiện trước tên sẽ được lưu.

### Xóa tài khoản

- Vùng "Xóa tài khoản" ở cuối trang Tài khoản mở hộp xác nhận: kể rõ hậu quả (BR-08: hồ sơ ẩn, tên thành "Người dùng đã xóa", hóa đơn và chi tiêu vẫn giữ, đăng xuất mọi thiết bị, email và số điện thoại dùng lại được sau 24 giờ), nhập mật khẩu rồi xóa (`DELETE /api/users/me`).
- Backend từ chối khi đang ở hoặc đang cho thuê trong lượt thuê còn hoạt động (`ACTIVE_TENANCY`) hoặc còn số dư chia tiền (`OUTSTANDING_BALANCE`); hộp thoại báo lý do và cách gỡ. Sai mật khẩu báo ngay dưới ô.
- Tài khoản tạo bằng Google/Facebook chưa có mật khẩu: hộp thoại chỉ sang Quên mật khẩu để đặt trước.
- Xóa xong: về trang chủ kèm thông báo, rồi mới xóa phiên trên trình duyệt (`endDeletedSession`, không gọi đăng xuất vì backend đã thu hồi mọi phiên). Vào lại trang đăng nhập thì thấy câu báo tài khoản đã xóa.

### Tìm bạn ở ghép

- Không có tấm thiết kế riêng: dựng theo kiểu các màn Đã lưu, Lịch hẹn (thẻ kính, Pill, Segmented, FieldSelect).
- Cần ảnh đại diện và giới tính trong hồ sơ tài khoản (BR-40); thiếu thì màn hiện danh sách còn thiếu và nút sang trang Tài khoản.
- Lọc cứng (BR-42) và điểm hợp nhau (BR-43, bảng 12.5a) do backend tính. Thẻ gợi ý chỉ có điểm tổng, nên vài lý do ngắn trên thẻ
  (cùng trường, ngân sách khớp bao nhiêu %, ngày dọn vào gần nhau) được tính ở FE từ thẻ và hồ sơ của mình (`src/lib/roommate.ts`);
  8 dòng điểm chi tiết nằm ở hộp chi tiết hồ sơ.
- Lời mời được chấp nhận thành cuộc trò chuyện loại "Bạn ở ghép" ở màn Tin nhắn (lời nhắn kèm lời mời là tin đầu tiên).
  Lời mời chưa chấp nhận không phải cuộc chat (BR-45): mở bằng link thì báo không tìm thấy kèm nút sang hộp lời mời.
- Giới thiệu và lời nhắn kèm lời mời hiện cho người khác trước khi lời mời được chấp nhận, nên không được có số điện thoại, email
  hay link (`containsContactInfo` ở `src/lib/listing.ts`, cùng quy tắc với `ListingValidator.ContainsContactInfo` của backend):
  form báo lỗi ngay dưới ô, hộp mời khóa nút Gửi.
- "Đã có phòng": gắn một tin đang hiển thị trong số tin đã lưu. Gắn lượt thuê (`tenancyId`) chưa làm được ở web vì chưa có màn lượt thuê;
  lượt thuê đã gắn từ app vẫn được giữ khi sửa hồ sơ.
- Dữ liệu giả: 15 người thuê mẫu có hồ sơ quanh 6 trường mẫu (ảnh vẽ ở `public/images/avatars`), chấm điểm bằng bản sao của
  `RoommateScorer` (`src/api/mock/roommateScorer.ts`). Lần đầu tạo hồ sơ, tối đa 2 người mẫu hợp nhất gửi lời mời để thử hộp "Đã nhận";
  nhắn tin đầu tiên cho bạn ở ghép mẫu thì họ tự trả lời. Người thuê mẫu `sinhvien@roommate.vn` chưa có ảnh đại diện và giới tính:
  thêm ở trang Tài khoản trước.

### Lịch hẹn xem phòng

- Giờ hẹn luôn hiện theo giờ Việt Nam (`Asia/Ho_Chi_Minh`), giống lúc đặt lịch. Logic ở `src/lib/appointments.ts`.
- Backend đổi trạng thái theo giờ bằng job chạy 5 phút một lần (Chờ xác nhận quá giờ → Hết hạn, Đã xác nhận quá giờ 2 giờ → Đã diễn ra, BR-33). Trong lúc chờ job, FE tự hiện đúng trạng thái theo giờ (`displayStatus`).
- Link `paths.roomBooking(id)` (`/phong/:id?dat-lich=1`) mở trang phòng với hộp đặt lịch mở sẵn; nút "Đặt lịch khác" ở Lịch hẹn dùng link này.

### Dãy trọ của tôi (chủ trọ)

- Cột trái: các dãy trọ (thanh tỉ lệ phòng đã cho thuê), Thêm dãy trọ, Lịch xem sắp tới (cùng API với Lịch xem phòng, lịch cùng giờ cùng phòng gộp một dòng). Bên phải: dãy đang chọn với bảng giá chung, bốn ô số liệu, chip lọc, chọn 7/30 ngày, danh sách phòng.
- Thêm/Sửa dãy trọ mở hộp thoại: tên, tỉnh, xã/phường (danh mục của backend), số nhà và đường, ghim vị trí trên bản đồ Leaflet (bấm để ghim, kéo để chỉnh, hoặc lấy vị trí của máy; backend không có dịch vụ tìm tọa độ theo địa chỉ), giá điện, cách tính và giá nước, internet, rác, gửi xe theo phòng hoặc theo người, giờ đóng cửa, chung chủ, thú cưng. Đổi địa chỉ hoặc ghim thì hộp thoại báo trước số phòng đã duyệt sẽ về Chờ duyệt (BR-11). Xóa dãy bị chặn khi còn lượt thuê (`ACTIVE_TENANCY`).
- Đổi trạng thái phòng ngay ở danh sách (`PATCH /status`, không cần duyệt lại). Chọn Sắp trống thì điền sẵn ngày sau 7 ngày, sửa được trong 60 ngày tới. Phòng đang có lượt thuê (lấy từ `GET /api/landlord/tenancies`) bị khóa chọn và không xóa được.
- Dòng nhắc dưới phòng: bị từ chối (lý do, ghi chú của Admin, nút Sửa và gửi lại), chờ duyệt, bị tạm ẩn, quá 30 ngày chưa xác nhận còn trống, tự ẩn sau 45 ngày (nút Vẫn còn trống: `POST /confirm-available`). Backend không ghi lý do ẩn; tin Đã duyệt, Ẩn mà quá 45 ngày chưa xác nhận được coi là tự ẩn (chủ trọ tự ẩn thì mốc xác nhận là lúc đổi trạng thái).
- Thống kê từng phòng gọi `GET /rooms/{id}/stats` song song cho các phòng của dãy đang xem; ô Lượt xem cộng của cả dãy.
- Bản nháp (lưu ở trình duyệt, xem mục Đăng phòng) hiện như phòng "Nháp" trong dãy của nó, thuộc nhóm Tất cả và Cần sửa: Tiếp tục soạn, Xóa bản nháp. Bản nháp chưa có dãy (đang khai báo dãy mới) hiện ở cột trái. Menu của phòng có Nhân bản phòng (FR-LIST-07): tạo bản nháp mới cùng dãy, chép mọi thông tin trừ ảnh, mã phòng thêm "-B".
- Nút "Đẩy tin", nhãn gói đẩy tin ở cột trái, "Lịch sử giao dịch đẩy tin" của thiết kế chưa làm vì backend chưa có API đẩy tin. Tin đang được đẩy (`boostEndsAt`) vẫn hiện nhãn "Nổi bật · còn N ngày".

### Đăng phòng (chủ trọ)

- Bốn bước như thiết kế: Dãy trọ (chọn dãy có sẵn, xem chi phí và nội quy chung; hoặc khai báo dãy mới bằng cùng form với Dãy trọ của tôi, bấm Tiếp tục là dãy được tạo luôn vì phòng và AI cần mã dãy), Thông tin phòng, Ảnh và mô tả, Xem lại gửi duyệt. Cột phải: thẻ tin như sinh viên sẽ thấy và 7 điều kiện "Trước khi gửi duyệt" (bấm để về đúng bước). Bước chưa đạt thì không qua được, lỗi hiện dưới từng ô; lỗi theo trường của backend được đổi sang câu tiếng Việt / tiếng Anh và mở đúng bước.
- Bản nháp: backend không lưu bản nháp (FR-LIST-03), nên bản nháp nằm trong `localStorage` (key `roommate.listingDrafts.<mã chủ trọ>`), tự lưu sau mỗi lần sửa ("Bản nháp tự lưu lúc …"), nút Lưu nháp lưu ngay. Mã bản nháp ghi lên URL (`?nhap=`) nên tải lại trang vẫn mở đúng. Gửi duyệt xong thì bản nháp bị xóa. Bản nháp chỉ có trên trình duyệt đã soạn. Chế độ dữ liệu giả: chủ trọ mẫu có sẵn một bản nháp P301 chưa có ảnh.
- Ảnh: tải thẳng lên Cloudinary (`purpose: Room`, một chữ ký cho nhiều ảnh), có tiến độ; 3 đến 15 ảnh, ảnh đầu là ảnh bìa; kéo thả hoặc nút để đổi thứ tự, đặt ảnh bìa, xóa.
- AI viết giúp (FR-AI-03): gửi thông số phòng và mã dãy (không gửi giá thuê, tiền cọc), nhận bản nháp tiếng Anh không ghi số tiền nào (giá đổi sau khi đăng thì mô tả không bị sai, bảng giá của tin luôn lấy giá mới nhất) thay vào ô mô tả để chủ trọ sửa; "Viết lại" gọi lần nữa. Backend không có API xem số lượt còn lại nên "Còn N/10 lượt hôm nay" chỉ hiện sau lần gọi đầu; hết lượt (`AI_QUOTA_EXCEEDED`) thì khóa nút, AI lỗi (`AI_UNAVAILABLE`) thì báo để tự viết. Dữ liệu giả ghép một bản nháp tiếng Anh từ đúng các thông tin đó, cùng hạn mức 10 lượt mỗi ngày.
- Sửa tin đã gửi (`?phong=`, nút Sửa, Sửa và gửi lại): mở ở bước 2, dãy không đổi được, trạng thái phòng đổi ở Dãy trọ của tôi. Bước Xem lại nói trước kết quả: tin bị từ chối thì lưu là gửi duyệt lại; tin đã duyệt mà sửa tiêu đề, mô tả, giá thuê, tiền cọc hoặc ảnh thì về Chờ duyệt (liệt kê các trường đã sửa); sửa tiện ích, diện tích, mã phòng, tầng... thì không cần duyệt lại (BR-11, BR-18).
- Xong: "Đã gửi duyệt" kèm nút Đăng thêm phòng giống phòng này (bản nháp mới giữ giá, diện tích, tiện ích; tiêu đề, ảnh, mô tả để trống; mã phòng tăng một).
- Mã phòng không trùng trong một dãy (BR-12, không phân biệt hoa thường): trang tải danh sách phòng của chủ trọ để bước 2 báo ngay
  khi mã đã có; danh sách cũ (phòng vừa tạo ở tab khác) thì backend trả 409 `ROOM_CODE_TAKEN`, lỗi hiện ở ô Mã phòng và quay về bước 2.

### Lịch xem phòng (chủ trọ)

- Tải một lần mọi lịch của chủ trọ (`GET /api/landlord/appointments`) rồi chia ba mục và dựng lịch tuần ở máy. Backend còn nhận `status`, `from`, `to` (tối đa 31 ngày), `getLandlordAppointments()` đã hỗ trợ sẵn.
- Lịch tuần 7:00-21:00 giờ Việt Nam, ô dài một giờ, màu theo trạng thái (vàng viền đứt: chờ xác nhận; tím: đã xác nhận; xám: đã qua, gạch ngang nếu đã hủy hoặc từ chối), vạch đỏ là giờ hiện tại. Lùi tới tuần có lịch cũ nhất, tiến tới tuần của ngày xa nhất đặt được (14 ngày).
- Bấm thẻ bên trái thì lịch nhảy tới tuần của lịch đó; bấm ô trên lịch thì danh sách chuyển sang mục của lịch đó. Thanh dưới lịch là chi tiết lịch đang chọn.
- Hai yêu cầu cùng giờ: cùng phòng thì gợi ý dẫn xem chung, khác phòng thì nhắc cân nhắc.
- Xác nhận ngay không hỏi lại; từ chối (lịch chờ) và hủy (lịch đã xác nhận, trước giờ hẹn) bắt buộc chọn lý do, cả câu tối đa 500 ký tự (BR-33). Lịch đã đổi ở nơi khác hoặc đã quá giờ (`APPOINTMENT_STATUS_INVALID`, `APPOINTMENT_EXPIRED`) thì báo lỗi và tải lại danh sách.
- Nút nhắn tin chỉ hiện khi đã có cuộc trò chuyện với người thuê đó: backend chỉ cho người thuê mở cuộc trò chuyện (từ trang phòng), chủ trọ không tự mở được.
- Màn hẹp (dưới 720px): danh sách ở trên; lịch chỉ hiện một ngày, chọn ngày ở dải 7 ngày (chấm xanh là ngày có lịch).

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

### Tải ảnh lên (ảnh đại diện, ảnh chat)

Ảnh không đi qua API (NFR-09). `src/api/uploads.ts`:

1. Xin chữ ký `POST /api/uploads/signature` với `purpose` (`Avatar`, `Room`, `Chat`, `Meter`, `PaymentProof`). Một chữ ký dùng cho nhiều ảnh cùng loại trong 1 giờ.
2. Nén ảnh trong trình duyệt (`src/lib/image.ts`): chỉ nhận JPG/PNG/WEBP, xoay theo EXIF, thu nhỏ về cạnh dài 1.600 px (ảnh đại diện 800 px), vẽ lại nên mất metadata (vị trí GPS), giảm chất lượng tới khi dưới 5 MB.
3. Gửi `multipart/form-data` thẳng tới Cloudinary (`uploadUrl` trong chữ ký), có tiến độ. Cloudinary trả `secure_url`, `public_id`: gửi lại cho API tương ứng.

- Ảnh đại diện: trang Tài khoản, tải xong lưu vào hồ sơ ngay (không chờ nút "Lưu hồ sơ"). Thanh menu vẫn hiện chữ cái đầu vì backend không trả ảnh trong thông tin đăng nhập.
- Lỗi: `IMAGE_TYPE_NOT_ALLOWED`, `IMAGE_TOO_LARGE`, `IMAGE_UNREADABLE` (FE tự đặt khi kiểm ảnh), `UPLOAD_FAILED` (Cloudinary từ chối hoặc mất mạng), `UPLOAD_UNAVAILABLE` (máy chủ chưa cấu hình Cloudinary).
- Chế độ dữ liệu giả không gọi Cloudinary: ảnh nén thêm (720 px) rồi lưu dạng data URL trong `roommate.mock.db`. Bộ nhớ trình duyệt có hạn (khoảng 5 MB), gửi quá nhiều ảnh thì `resetMockDb()`.
