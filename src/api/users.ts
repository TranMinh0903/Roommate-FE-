import type { OtpSent, Profile, UpdateProfileInput, User } from '@/types/auth'
import { currentAccessToken, request, USE_MOCK } from './client'
import * as mock from './mock/users'

// Tài khoản của người đang đăng nhập (UsersController.cs, FR-AUTH-06, FR-AUTH-08), cần đăng nhập:
//   GET  /api/users/me                → Profile
//   PUT  /api/users/me                { fullName, phone, avatarUrl, gender, dateOfBirth, campusId } → Profile
//                                       Thay TOÀN BỘ hồ sơ: trường để trống là xóa giá trị. campusId chỉ Người thuê.
//                                       Lỗi: VALIDATION_FAILED (theo trường), PHONE_ALREADY_REGISTERED, ACCOUNT_RECENTLY_DELETED
//   POST /api/users/me/email/change   { newEmail, currentPassword } → OtpSent  mã 6 số gửi về email MỚI
//                                       Lỗi: CURRENT_PASSWORD_INCORRECT, EMAIL_UNCHANGED, EMAIL_ALREADY_REGISTERED, OTP_*
//   POST /api/users/me/email/verify   { newEmail, code } → User  email đã đổi (cập nhật lại phiên đăng nhập)
// Chưa dùng ở web: tài khoản nhận tiền (/payout-account), xóa tài khoản (DELETE /api/users/me).

export async function getProfile(signal?: AbortSignal): Promise<Profile> {
  if (USE_MOCK) return mock.mockGetProfile(await currentAccessToken())
  return request<Profile>('/users/me', { signal })
}

export async function updateProfile(input: UpdateProfileInput): Promise<Profile> {
  if (USE_MOCK) return mock.mockUpdateProfile(await currentAccessToken(), input)
  return request<Profile>('/users/me', { method: 'PUT', json: input })
}

export async function requestEmailChange(newEmail: string, currentPassword: string): Promise<OtpSent> {
  if (USE_MOCK) return mock.mockRequestEmailChange(await currentAccessToken(), newEmail, currentPassword)
  return request<OtpSent>('/users/me/email/change', { method: 'POST', json: { newEmail, currentPassword } })
}

export async function verifyEmailChange(newEmail: string, code: string): Promise<User> {
  if (USE_MOCK) return mock.mockVerifyEmailChange(await currentAccessToken(), newEmail, code)
  return request<User>('/users/me/email/verify', { method: 'POST', json: { newEmail, code } })
}
