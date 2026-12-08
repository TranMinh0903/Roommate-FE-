import type { OtpSent, PayoutAccount, PayoutAccountInput, Profile, UpdateProfileInput, User } from '@/types/auth'
import { ApiError, currentAccessToken, request, USE_MOCK } from './client'
import * as mock from './mock/users'

// Tài khoản của người đang đăng nhập (UsersController.cs, FR-AUTH-06, FR-AUTH-08), cần đăng nhập:
//   GET  /api/users/me                → Profile
//   PUT  /api/users/me                { fullName, phone, avatarUrl, gender, dateOfBirth, campusId } → Profile
//                                       Thay TOÀN BỘ hồ sơ: trường để trống là xóa giá trị. campusId chỉ Người thuê.
//                                       Lỗi: VALIDATION_FAILED (theo trường), PHONE_ALREADY_REGISTERED, ACCOUNT_RECENTLY_DELETED
//   POST /api/users/me/email/change   { newEmail, currentPassword } → OtpSent  mã 6 số gửi về email MỚI
//                                       Lỗi: CURRENT_PASSWORD_INCORRECT, EMAIL_UNCHANGED, EMAIL_ALREADY_REGISTERED, OTP_*
//   POST /api/users/me/email/verify   { newEmail, code } → User  email đã đổi (cập nhật lại phiên đăng nhập)
//   GET    /api/users/me/payout-account → PayoutAccount        404 PAYOUT_ACCOUNT_NOT_FOUND khi chưa khai báo (hàm dưới trả null)
//   PUT    /api/users/me/payout-account { bankBin, bankName, accountNumber, accountName } → PayoutAccount (đã chuẩn hóa)
//                                       Mọi vai trò đều khai báo được (FR-AUTH-07: bắt buộc với Chủ trọ trước khi gửi hóa đơn,
//                                       tùy chọn với Người thuê để nhận tiền chia chung). Lỗi: VALIDATION_FAILED (theo trường)
//   DELETE /api/users/me/payout-account  gỡ tài khoản (chưa có cũng không lỗi)
// Chưa dùng ở web: xóa tài khoản (DELETE /api/users/me).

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

/** Tài khoản nhận tiền đang khai báo, null nếu chưa có */
export async function getPayoutAccount(signal?: AbortSignal): Promise<PayoutAccount | null> {
  try {
    if (USE_MOCK) return await mock.mockGetPayoutAccount(await currentAccessToken())
    return await request<PayoutAccount>('/users/me/payout-account', { signal })
  } catch (error) {
    if (error instanceof ApiError && error.code === 'PAYOUT_ACCOUNT_NOT_FOUND') return null
    throw error
  }
}

export async function savePayoutAccount(input: PayoutAccountInput): Promise<PayoutAccount> {
  if (USE_MOCK) return mock.mockSavePayoutAccount(await currentAccessToken(), input)
  return request<PayoutAccount>('/users/me/payout-account', { method: 'PUT', json: input })
}

export async function deletePayoutAccount(): Promise<void> {
  if (USE_MOCK) return void (await mock.mockDeletePayoutAccount(await currentAccessToken()))
  await request<null>('/users/me/payout-account', { method: 'DELETE' })
}
