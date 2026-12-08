// Các giới hạn lấy từ SRS và backend. Dùng chung cho kiểm tra form và hiển thị gợi ý,
// để khi SRS đổi số chỉ cần sửa một chỗ.

export const PAGE_SIZE = 20 // BR-21, RoomSearchService.PageSize

export const LISTING = {
  titleMin: 20,
  titleMax: 100,
  descriptionMin: 50,
  descriptionMax: 3000,
  photosMin: 3,
  photosMax: 15,
  priceMin: 300_000,
  priceMax: 50_000_000,
  depositMaxMonths: 3,
  areaMin: 5,
  areaMax: 200,
  peopleMin: 1,
  peopleMax: 10,
} as const // BR-12

export const SEARCH_RADIUS_KM = [1, 2, 3, 5, 10] as const // FR-SRCH-03, SearchValidator.RadiiKm
/** BR-22: backend chỉ tính đường đi tới các cơ sở trường trong 10 km; lọc theo trường mà không chọn khoảng cách thì là trong 10 km */
export const CAMPUS_TRAVEL_MAX_KM = 10
export const TRAVEL_MINUTES = [10, 15, 20, 30] as const // FR-SRCH-03, SearchValidator.TravelMinutes
export const MAP_PIN_LIMIT = 500 // RoomSearchService.MaxMapPins
export const SEARCH_TEXT_MAX = 200 // SearchValidator: q tối đa 200 ký tự

export const SAVED_MAX = 200 // BR-37, RoomSearchService.MaxSaved
export const VIEWED_MAX = 50 // FR-SRCH-10, RoomSearchService.ViewedHistorySize
export const REVIEW_PAGE_SIZE = 20 // ReviewService.PageSize

/** Ước tính chi phí (FR-SRCH-09, RoomSearchService.EstimateCostAsync) */
export const COST = { defaultKwh: 100, maxKwh: 5000, assumedWaterM3PerPerson: 4, maxWaterM3: 500 } as const

/** Đặt lịch xem phòng (BR-32, AppointmentValidator.cs): giờ Việt Nam */
export const APPOINTMENT = { minLeadHours: 2, maxDaysAhead: 14, earliest: '07:00', latest: '21:00', noteMax: 500 } as const

/**
 * Hủy lịch và trạng thái tự đổi (BR-32, BR-33; AppointmentValidator.MaxReasonLength, AppointmentService.MaxPendingPerTenant,
 * AppointmentRepository.CompleteAfter): lý do hủy bắt buộc, tối đa 500 ký tự; tối đa 5 lịch Chờ xác nhận cùng lúc;
 * lịch Đã xác nhận thành Đã diễn ra sau giờ hẹn 2 giờ.
 */
export const APPOINTMENT_LIFECYCLE = { reasonMax: 500, maxPending: 5, completeAfterHours: 2 } as const

/**
 * Tin nhắn (BR-31; ChatValidator.MaxContent, MaxImages; ChatService.MaxPageSize): chữ tối đa 2.000 ký tự, tối đa 5 ảnh mỗi tin.
 * Mỗi lần tải 50 tin (backend nhận tối đa 100).
 */
export const CHAT = { contentMax: 2000, imagesMax: 5, pageSize: 50 } as const

/**
 * Tải ảnh (NFR-09, BR-12; UploadService.cs): JPG/PNG/WEBP, mỗi ảnh tối đa 5 MB sau khi nén; app nén về cạnh dài 1.600 px
 * (ảnh đại diện 800 px) trước khi tải. Ảnh gốc lớn hơn rawMaxBytes thì từ chối luôn để trình duyệt không phải giải nén ảnh quá nặng.
 */
export const UPLOAD = {
  types: ['image/jpeg', 'image/png', 'image/webp'],
  accept: 'image/jpeg,image/png,image/webp',
  maxBytes: 5 * 1024 * 1024,
  rawMaxBytes: 30 * 1024 * 1024,
  maxDimension: 1600,
  avatarMaxDimension: 800,
} as const

/**
 * Tài khoản nhận tiền (FR-AUTH-07, UserValidator.ValidatePayoutAccount): mã BIN đúng 6 chữ số; tên ngân hàng tối đa 100 ký tự;
 * số tài khoản 6 đến 19 chữ số (bỏ khoảng trắng, dấu chấm, gạch); tên chủ tài khoản chỉ chữ cái và khoảng trắng sau khi
 * chuyển thành chữ in hoa không dấu, tối đa 100 ký tự.
 */
export const PAYOUT = { bankNameMax: 100, accountNumberMin: 6, accountNumberMax: 19, accountNameMax: 100 } as const

/** Xóa tài khoản (BR-08, OtpSettings.DeletedAccountReuseHours): email và số điện thoại của tài khoản đã xóa đăng ký lại được sau 24 giờ */
export const DELETED_ACCOUNT_REUSE_HOURS = 24

/**
 * Tìm bạn ở ghép (BR-40, BR-41, BR-44; RoommateValidator.cs, RoommateService.cs):
 * ngân sách 500.000 - 20.000.000 đ, giá "từ" không lớn hơn giá "đến"; tối đa 5 xã/phường; giới thiệu tối đa 1.000 ký tự;
 * lời nhắn kèm lời mời tối đa 500 ký tự; tối đa 10 lời mời đang chờ do mình gửi; lời mời hết hạn sau 7 ngày;
 * bị từ chối thì 30 ngày sau mới mời lại cùng người đó; hồ sơ không cập nhật 60 ngày thì tự tắt, báo trước 3 ngày.
 * Gợi ý 20 người mỗi trang (RoommateService.PageSize).
 */
export const ROOMMATE = {
  budgetMin: 500_000,
  budgetMax: 20_000_000,
  wardsMax: 5,
  bioMax: 1000,
  messageMax: 500,
  maxPendingSent: 10,
  invitationDays: 7,
  reinviteDays: 30,
  deactivateDays: 60,
  remindDays: 3,
  pageSize: 20,
  /** Thang mức sạch sẽ, mức chịu ồn */
  scaleMin: 1,
  scaleMax: 5,
} as const
