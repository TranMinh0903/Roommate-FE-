// Đường dẫn các trang. Dùng paths.xxx thay vì gõ tay chuỗi URL ở nhiều nơi.

/** Tham số mở sẵn hộp đặt lịch trên trang chi tiết phòng */
export const BOOKING_PARAM = 'dat-lich'

export const paths = {
  home: '/',
  search: '/tim-phong',
  room: (id: number | string) => `/phong/${id}`,
  /** Trang phòng mở sẵn hộp đặt lịch xem phòng */
  roomBooking: (id: number | string) => `/phong/${id}?${BOOKING_PARAM}=1`,
  login: '/dang-nhap',
  register: '/dang-ky',
  forgotPassword: '/quen-mat-khau',
  changePassword: '/tai-khoan/doi-mat-khau',
  saved: '/da-luu',
  viewed: '/da-xem',
  appointments: '/lich-hen',
  messages: '/tin-nhan',
  /** Trung tâm thông báo (mọi vai trò) */
  notifications: '/thong-bao',
  /** Màn Tin nhắn mở sẵn một cuộc trò chuyện */
  conversation: (id: string) => `/tin-nhan?hoi-thoai=${id}`,
  /** Tìm bạn ở ghép; ?muc=loi-moi | ho-so | da-an, ?nguoi=<userId> mở sẵn hồ sơ một người */
  roommates: '/o-ghep',
  host: {
    buildings: '/chu-tro/day-tro',
    /** Dãy trọ của tôi mở sẵn một dãy */
    building: (propertyId: string) => `/chu-tro/day-tro?day=${propertyId}`,
    newListing: '/chu-tro/dang-phong',
    /** Đăng phòng mới vào một dãy trọ đã chọn sẵn */
    newListingIn: (propertyId: string) => `/chu-tro/dang-phong?day=${propertyId}`,
    /** Sửa (hoặc sửa rồi gửi duyệt lại) một phòng đã gửi */
    editListing: (roomId: string) => `/chu-tro/dang-phong?phong=${roomId}`,
    viewings: '/chu-tro/lich-xem',
  },
} as const
