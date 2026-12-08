import type { AuthResponse, OtpSent, RegisterInput } from '@/types/auth'
import { isEmail, isStrongPassword, normalizePhone } from '@/lib/validate'
import { ApiError } from '../client'
import { invalid, simulate } from './delay'
import { isRecentlyDeleted, issueTokens, MOCK_OTP, mutate, OTP_RESEND_SECONDS, OTP_VALID_SECONDS, userOf, type MockUser } from './db'

// Bản giả của AuthController.cs: cùng mã lỗi, cùng thứ tự kiểm tra để giao diện đi đúng các nhánh lỗi.
// Mã OTP luôn là 123456. Đọc src/api/mock/db.ts để biết tài khoản mẫu.

const MAX_OTP_ATTEMPTS = 5
const MAX_SENDS = 5
/** LoginSettings của backend: sai 5 lần liên tiếp thì khóa đăng nhập 15 phút */
const MAX_FAILED_LOGINS = 5
const LOGIN_LOCK_MINUTES = 15

/** "sinhvien@roommate.vn" → "s*******n@roommate.vn", giống AuthService.MaskEmail */
function maskEmail(email: string): string {
  const at = email.indexOf('@')
  const local = email.slice(0, at)
  const hidden = local.length <= 2 ? `${local[0]}*` : `${local[0]}${'*'.repeat(local.length - 2)}${local[local.length - 1]}`
  return hidden + email.slice(at)
}

const later = (ms: number) => new Date(Date.now() + ms).toISOString()

function findByAccount(users: MockUser[], account: string): MockUser | undefined {
  const value = account.trim()
  if (value.includes('@')) return users.find((u) => u.email === value.toLowerCase())
  const phone = normalizePhone(value)
  return phone ? users.find((u) => u.phone === phone) : undefined
}

export function sendOtp(tickets: { email: string; expiresAt: string; resendAt: string; sends: number; attempts: number }[], email: string): OtpSent {
  const existing = tickets.find((t) => t.email === email)
  if (existing && Date.parse(existing.resendAt) > Date.now()) throw new ApiError(429, 'OTP_RESEND_TOO_SOON', {}, Math.ceil((Date.parse(existing.resendAt) - Date.now()) / 1000))
  if (existing && existing.sends >= MAX_SENDS) throw new ApiError(429, 'EMAIL_LOCKED')
  const ticket = {
    email,
    expiresAt: later(OTP_VALID_SECONDS * 1000),
    resendAt: later(OTP_RESEND_SECONDS * 1000),
    sends: (existing?.sends ?? 0) + 1,
    attempts: 0,
  }
  if (existing) Object.assign(existing, ticket)
  else tickets.push(ticket)
  return { message: 'Verification code sent.', email, expiresAt: ticket.expiresAt, resendAvailableAt: ticket.resendAt, sendsRemaining: MAX_SENDS - ticket.sends }
}

export function checkOtp(tickets: { email: string; expiresAt: string; attempts: number }[], email: string, code: string) {
  const ticket = tickets.find((t) => t.email === email)
  if (!ticket) throw new ApiError(400, 'OTP_INVALID')
  if (Date.parse(ticket.expiresAt) < Date.now()) throw new ApiError(400, 'OTP_EXPIRED')
  if (ticket.attempts >= MAX_OTP_ATTEMPTS) throw new ApiError(400, 'OTP_ATTEMPTS_EXCEEDED')
  if (code !== MOCK_OTP) {
    ticket.attempts++
    throw new ApiError(400, ticket.attempts >= MAX_OTP_ATTEMPTS ? 'OTP_ATTEMPTS_EXCEEDED' : 'OTP_INCORRECT')
  }
  tickets.splice(tickets.indexOf(ticket), 1)
}

export function mockRegister(input: RegisterInput): Promise<OtpSent> {
  return simulate(() =>
    mutate((data) => {
      const errors: Record<string, string[]> = {}
      if (!isEmail(input.email)) errors.email = ['Email address is not valid.']
      if (!isStrongPassword(input.password)) errors.password = ['Password does not meet the requirements.']
      if (!input.fullName.trim()) errors.fullName = ['Full name is required.']
      const phone = input.phone ? normalizePhone(input.phone) : null
      if (input.phone && !phone) errors.phone = ['Phone number must be a valid Vietnamese mobile number.']
      if (input.role === 'Landlord' && !input.phone) errors.phone = ['Phone number is required for landlords.']
      if (!input.acceptTerms) errors.acceptTerms = ['You must accept the Terms of Service and Privacy Policy.']
      if (Object.keys(errors).length) throw invalid(errors)

      const email = input.email.trim().toLowerCase()
      // BR-08: email hoặc số điện thoại của tài khoản vừa xóa chưa đăng ký lại được trong 24 giờ
      if (isRecentlyDeleted(data, email, phone)) throw new ApiError(409, 'ACCOUNT_RECENTLY_DELETED')
      const sameEmail = data.users.find((u) => u.email === email)
      if (sameEmail?.isVerified) throw new ApiError(409, 'EMAIL_ALREADY_REGISTERED')
      if (phone && data.users.some((u) => u.phone === phone && u.email !== email)) throw new ApiError(409, 'PHONE_ALREADY_REGISTERED')

      const user: MockUser = {
        id: sameEmail?.id ?? crypto.randomUUID(),
        role: input.role,
        email,
        fullName: input.fullName.trim().replace(/\s+/g, ' '),
        phone,
        isVerified: false,
        password: input.password,
        createdAt: new Date().toISOString(),
      }
      data.users = data.users.filter((u) => u.email !== email).concat(user)
      // Đăng ký lại (sửa thông tin) được gửi mã mới ngay
      data.registerOtps = data.registerOtps.filter((t) => t.email !== email)
      return sendOtp(data.registerOtps, email)
    }),
  )
}

export function mockResendRegisterOtp(email: string): Promise<OtpSent> {
  return simulate(() =>
    mutate((data) => {
      const user = data.users.find((u) => u.email === email.trim().toLowerCase())
      if (!user) throw new ApiError(404, 'REGISTRATION_NOT_FOUND')
      if (user.isVerified) throw new ApiError(409, 'EMAIL_ALREADY_VERIFIED')
      return sendOtp(data.registerOtps, user.email)
    }),
  )
}

export function mockVerifyRegisterOtp(email: string, code: string): Promise<AuthResponse> {
  return simulate(() =>
    mutate((data) => {
      const user = data.users.find((u) => u.email === email.trim().toLowerCase())
      if (!user) throw new ApiError(404, 'REGISTRATION_NOT_FOUND')
      if (user.isVerified) throw new ApiError(409, 'EMAIL_ALREADY_VERIFIED')
      checkOtp(data.registerOtps, user.email, code.trim())
      user.isVerified = true
      return { message: 'Account verified.', ...issueTokens(data, user) }
    }),
  )
}

export function mockLogin(account: string, password: string): Promise<AuthResponse> {
  return simulate(() => {
    // Đếm lần sai phải được lưu lại, mà mutate() không lưu khi bên trong ném lỗi: trả kết quả ra rồi mới ném
    const outcome = mutate((data): AuthResponse | ApiError => {
      const user = findByAccount(data.users, account)
      if (!user) return new ApiError(401, 'INVALID_CREDENTIALS')
      const now = Date.now()
      if (user.loginLockedUntil && Date.parse(user.loginLockedUntil) > now)
        return new ApiError(429, 'LOGIN_LOCKED', {}, Math.ceil((Date.parse(user.loginLockedUntil) - now) / 1000))
      if (user.password !== password) {
        user.failedLogins = (user.failedLogins ?? 0) + 1
        if (user.failedLogins < MAX_FAILED_LOGINS) return new ApiError(401, 'INVALID_CREDENTIALS')
        user.failedLogins = 0
        user.loginLockedUntil = later(LOGIN_LOCK_MINUTES * 60_000)
        return new ApiError(429, 'LOGIN_LOCKED', {}, LOGIN_LOCK_MINUTES * 60)
      }
      user.failedLogins = 0
      user.loginLockedUntil = undefined
      if (!user.isVerified) return new ApiError(403, 'ACCOUNT_NOT_VERIFIED')
      return { message: 'Signed in successfully.', ...issueTokens(data, user) }
    })
    if (outcome instanceof ApiError) throw outcome
    return outcome
  }, 500)
}

export function mockRefresh(refreshToken: string): Promise<AuthResponse> {
  return simulate(
    () =>
      mutate((data) => {
        const entry = data.refreshTokens[refreshToken]
        if (!entry) throw new ApiError(401, 'INVALID_REFRESH_TOKEN')
        if (entry.revoked) {
          // Dùng lại refresh token cũ: backend coi là bị lộ và đăng xuất mọi thiết bị
          for (const [t, v] of Object.entries(data.refreshTokens)) if (v.userId === entry.userId) delete data.refreshTokens[t]
          throw new ApiError(401, 'SESSION_REVOKED')
        }
        if (Date.parse(entry.expiresAt) < Date.now()) throw new ApiError(401, 'SESSION_EXPIRED')
        const user = data.users.find((u) => u.id === entry.userId)
        if (!user) throw new ApiError(401, 'SESSION_REVOKED')
        entry.revoked = true
        return { message: 'Token refreshed.', ...issueTokens(data, user) }
      }),
    150,
  )
}

export function mockLogout(refreshToken: string): Promise<null> {
  return simulate(() =>
    mutate((data) => {
      delete data.refreshTokens[refreshToken]
      return null
    }),
    120,
  )
}

export function mockLogoutAll(token: string | null): Promise<null> {
  return simulate(() => {
    const user = userOf(token)
    return mutate((data) => {
      for (const [t, v] of Object.entries(data.refreshTokens)) if (v.userId === user.id) delete data.refreshTokens[t]
      for (const [t, v] of Object.entries(data.accessTokens)) if (v.userId === user.id) delete data.accessTokens[t]
      return null
    })
  }, 200)
}

export function mockForgotPassword(account: string): Promise<OtpSent> {
  return simulate(() =>
    mutate((data) => {
      // Giống AuthService.ForgotPasswordAsync: không có tài khoản đã xác minh thì báo 404, email trả về luôn được che
      const user = findByAccount(data.users, account)
      if (!user || !user.isVerified) throw new ApiError(404, 'ACCOUNT_NOT_FOUND')
      return { ...sendOtp(data.resetOtps, user.email), email: maskEmail(user.email) }
    }),
  )
}

export function mockResetPassword(account: string, code: string, newPassword: string): Promise<{ message: string }> {
  return simulate(() =>
    mutate((data) => {
      if (!isStrongPassword(newPassword)) throw invalid({ newPassword: ['Password does not meet the requirements.'] })
      const user = findByAccount(data.users, account)
      if (!user) throw new ApiError(400, 'OTP_INVALID')
      checkOtp(data.resetOtps, user.email, code.trim())
      // Backend cho đặt lại trùng mật khẩu cũ (không có PASSWORD_UNCHANGED ở bước này) và mở khóa đăng nhập
      user.password = newPassword
      user.failedLogins = 0
      user.loginLockedUntil = undefined
      for (const [t, v] of Object.entries(data.refreshTokens)) if (v.userId === user.id) delete data.refreshTokens[t]
      return { message: 'Password reset.' }
    }),
  )
}

export function mockChangePassword(token: string | null, currentPassword: string, newPassword: string): Promise<AuthResponse> {
  return simulate(() => {
    const me = userOf(token)
    return mutate((data) => {
      const user = data.users.find((u) => u.id === me.id)!
      if (user.password !== currentPassword) throw new ApiError(400, 'CURRENT_PASSWORD_INCORRECT')
      if (!isStrongPassword(newPassword)) throw invalid({ newPassword: ['Password does not meet the requirements.'] })
      if (currentPassword === newPassword) throw new ApiError(400, 'PASSWORD_UNCHANGED')
      user.password = newPassword
      // Các thiết bị khác bị đăng xuất, thiết bị này nhận cặp token mới
      for (const [t, v] of Object.entries(data.refreshTokens)) if (v.userId === user.id) delete data.refreshTokens[t]
      for (const [t, v] of Object.entries(data.accessTokens)) if (v.userId === user.id) delete data.accessTokens[t]
      return { message: 'Password changed.', ...issueTokens(data, user) }
    })
  })
}
