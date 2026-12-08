// Khai báo kiểu cho biến môi trường trong file .env (chỉ biến bắt đầu bằng VITE_ mới vào được code).
interface ImportMetaEnv {
  /** "false": gọi backend thật. Không đặt hoặc đặt giá trị khác: dùng dữ liệu giả trong src/api/mock */
  readonly VITE_USE_MOCK?: string
  /** Đường dẫn gốc của API, mặc định /api */
  readonly VITE_API_BASE_URL?: string
  /** Mẫu địa chỉ ô bản đồ cho Leaflet, ví dụ https://tile.openstreetmap.org/{z}/{x}/{y}.png */
  readonly VITE_MAP_TILE_URL?: string
  /** Dòng ghi nguồn bản đồ, bắt buộc theo điều khoản của nhà cung cấp */
  readonly VITE_MAP_ATTRIBUTION?: string
  /** Client ID loại Web application của Google (trùng GoogleAuth:WebClientId của backend). Trống: ẩn nút Google */
  readonly VITE_GOOGLE_CLIENT_ID?: string
  /** App ID của Facebook (trùng FacebookAuth:AppId của backend). Trống: ẩn nút Facebook */
  readonly VITE_FACEBOOK_APP_ID?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
