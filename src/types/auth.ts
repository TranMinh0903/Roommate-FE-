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
