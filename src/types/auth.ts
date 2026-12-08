// Kiểu dữ liệu tài khoản, khớp RoomMate.Domain/DTO/ResponseModel/AuthResponses.cs và RequestModel/AuthRequests.cs.

/** Admin và Staff không đăng ký được trên web (BR-01) */
export type UserRole = 'Tenant' | 'Landlord' | 'Staff' | 'Admin'

/** Vai trò chọn được khi đăng ký */
export type RegisterRole = Extract<UserRole, 'Tenant' | 'Landlord'>

export interface User {
  id: string
  role: UserRole
  email: string
  fullName: string
  /** Dạng +84xxxxxxxxx; người thuê có thể để trống */
  phone: string | null
  isVerified: boolean
}

/** Đăng nhập, xác minh OTP, làm mới token, đổi mật khẩu đều trả dạng này */
export interface AuthResponse {
  message: string
  accessToken: string
  /** ISO 8601 UTC */
  accessTokenExpiresAt: string
  refreshToken: string
  refreshTokenExpiresAt: string
  user: User
}

/** Kết quả gửi mã OTP (đăng ký, gửi lại mã, quên mật khẩu) */
export interface OtpSent {
  message: string
  /** Email nhận mã. Quên mật khẩu bằng số điện thoại thì đây là email đã che bớt của tài khoản */
  email: string
  expiresAt: string
  /** Trước thời điểm này chưa bấm Gửi lại được */
  resendAvailableAt: string
  sendsRemaining: number
}

export interface RegisterInput {
  role: RegisterRole
  email: string
  password: string
  fullName: string
  phone: string | null
  acceptTerms: boolean
}

// ---- Hồ sơ (UsersController.cs, UserResponses.cs, UserRequests.cs) ----

/** Giới tính trong hồ sơ (khác GenderRestriction của phòng) */
export type ProfileGender = 'Male' | 'Female' | 'Other'

/** Cơ sở trường người thuê đang học (CampusSummary) */
export interface CampusSummary {
  id: string
  name: string
  schoolName: string
  schoolShortName: string | null
}

/** GET /api/users/me (ProfileResponse) */
export interface Profile {
  id: string
  role: UserRole
  email: string
  fullName: string
  /** Dạng +84xxxxxxxxx */
  phone: string | null
  avatarUrl: string | null
  gender: ProfileGender | null
  /** "2004-05-10" (DateOnly) */
  dateOfBirth: string | null
  /** Chỉ Người thuê */
  campus: CampusSummary | null
  /** Đã khai báo tài khoản nhận tiền chưa (FR-AUTH-07; mọi vai trò, bắt buộc với Chủ trọ trước khi gửi hóa đơn) */
  hasPayoutAccount: boolean
  createdAt: string
}

/**
 * PUT /api/users/me (UpdateProfileRequest): thay TOÀN BỘ hồ sơ, trường để trống là xóa giá trị (gửi lại avatarUrl đang có
 * nếu không đổi ảnh). campusId chỉ Người thuê gửi được. Họ tên bắt buộc, tối đa 100 ký tự; số điện thoại bắt buộc với Chủ trọ.
 */
export interface UpdateProfileInput {
  fullName: string
  phone: string | null
  avatarUrl: string | null
  gender: ProfileGender | null
  dateOfBirth: string | null
  campusId: string | null
}

/**
 * Tài khoản nhận tiền (PayoutAccountResponse, FR-AUTH-07): để sinh mã VietQR trên hóa đơn (Chủ trọ) và khi chia tiền
 * (Người thuê). Số tài khoản chỉ còn chữ số; tên chủ tài khoản đã thành chữ in hoa không dấu.
 */
export interface PayoutAccount {
  /** Mã BIN 6 số của ngân hàng theo VietQR, ví dụ "970436" */
  bankBin: string
  bankName: string
  accountNumber: string
  accountName: string
}

/** PUT /api/users/me/payout-account (PayoutAccountRequest): backend bỏ khoảng trắng, dấu chấm, gạch trong số tài khoản và chuẩn hóa tên */
export type PayoutAccountInput = PayoutAccount

/** Đăng nhập bằng tài khoản ngoài (FR-AUTH-10). Tên khớp ExternalLoginProvider của backend */
export type SocialProvider = 'Google' | 'Facebook'

/**
 * ExternalLoginRequest: Google gửi ID token, Facebook gửi access token lấy từ SDK.
 * Lần đầu chưa có tài khoản: gửi lại cùng token kèm role, phone (bắt buộc với Chủ trọ) và acceptTerms = true.
 */
export interface ExternalLoginInput {
  token: string
  role?: RegisterRole | null
  phone?: string | null
  acceptTerms: boolean
}
