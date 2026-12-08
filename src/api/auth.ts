import type { AuthResponse, ExternalLoginInput, OtpSent, RegisterInput, SocialProvider } from '@/types/auth'
import { currentAccessToken, request, USE_MOCK } from './client'
import * as mock from './mock/auth'

// Tài khoản và xác thực (AuthController.cs):
//   POST /api/auth/register                 { role, email, password, fullName, phone?, acceptTerms } → OtpSent (201)
//   POST /api/auth/register/resend-otp      { email }                                               → OtpSent
//   POST /api/auth/register/verify-otp      { email, code }                                         → AuthResponse (đăng nhập luôn)
//   POST /api/auth/login                    { account, password }  account: email hoặc số điện thoại → AuthResponse
//   POST /api/auth/google                   { token, role?, phone?, acceptTerms }  token: ID token của Google → AuthResponse
//   POST /api/auth/facebook                 { token, role?, phone?, acceptTerms }  token: access token của Facebook → AuthResponse
//        (FR-AUTH-10) Lần đầu chưa có tài khoản: 400 REGISTRATION_REQUIRED, hỏi vai trò, số điện thoại, đồng ý điều khoản rồi gửi lại
//        cùng token. Email trùng tài khoản đã xác minh thì gắn vào tài khoản đó. Backend chưa cấu hình: 503 EXTERNAL_LOGIN_NOT_CONFIGURED
//   POST /api/auth/refresh                  { refreshToken }       → AuthResponse (refresh token mới, token cũ hết dùng được)
//   POST /api/auth/logout                   { refreshToken }
//   POST /api/auth/logout-all               (cần đăng nhập)        đăng xuất mọi thiết bị
//   POST /api/auth/password/forgot          { account }            → OtpSent (mã gửi về email của tài khoản)
//   POST /api/auth/password/reset           { account, code, newPassword }
//   POST /api/auth/password/change          { currentPassword, newPassword } (cần đăng nhập) → AuthResponse, thiết bị khác bị đăng xuất
// Các API không cần token gửi kèm auth: false để không bị làm mới token vô ích khi backend trả 401 (sai mật khẩu cũng là 401).

export function register(input: RegisterInput): Promise<OtpSent> {
  if (USE_MOCK) return mock.mockRegister(input)
  return request<OtpSent>('/auth/register', { method: 'POST', json: input, auth: false })
}

export function resendRegisterOtp(email: string): Promise<OtpSent> {
  if (USE_MOCK) return mock.mockResendRegisterOtp(email)
  return request<OtpSent>('/auth/register/resend-otp', { method: 'POST', json: { email }, auth: false })
}

export function verifyRegisterOtp(email: string, code: string): Promise<AuthResponse> {
  if (USE_MOCK) return mock.mockVerifyRegisterOtp(email, code)
  return request<AuthResponse>('/auth/register/verify-otp', { method: 'POST', json: { email, code }, auth: false })
}

export function login(account: string, password: string): Promise<AuthResponse> {
  if (USE_MOCK) return mock.mockLogin(account, password)
  return request<AuthResponse>('/auth/login', { method: 'POST', json: { account, password }, auth: false })
}

/** Đăng nhập (hoặc tạo tài khoản lần đầu) bằng token lấy từ Google Identity Services hay Facebook SDK */
export function externalLogin(provider: SocialProvider, input: ExternalLoginInput): Promise<AuthResponse> {
  if (USE_MOCK) return mock.mockExternalLogin(provider, input)
  const path = provider === 'Google' ? '/auth/google' : '/auth/facebook'
  return request<AuthResponse>(path, { method: 'POST', json: input, auth: false })
}

/** Chỉ src/auth/session.ts gọi hàm này (có khóa để nhiều tab không cùng đổi một refresh token) */
export function refreshTokens(refreshToken: string): Promise<AuthResponse> {
  if (USE_MOCK) return mock.mockRefresh(refreshToken)
  return request<AuthResponse>('/auth/refresh', { method: 'POST', json: { refreshToken }, auth: false })
}

export async function logout(refreshToken: string): Promise<void> {
  if (USE_MOCK) return void (await mock.mockLogout(refreshToken))
  await request<null>('/auth/logout', { method: 'POST', json: { refreshToken }, auth: false })
}

export async function logoutAll(): Promise<void> {
  if (USE_MOCK) return void (await mock.mockLogoutAll(await currentAccessToken()))
  await request<null>('/auth/logout-all', { method: 'POST' })
}

export function forgotPassword(account: string): Promise<OtpSent> {
  if (USE_MOCK) return mock.mockForgotPassword(account)
  return request<OtpSent>('/auth/password/forgot', { method: 'POST', json: { account }, auth: false })
}

export function resetPassword(account: string, code: string, newPassword: string): Promise<{ message: string }> {
  if (USE_MOCK) return mock.mockResetPassword(account, code, newPassword)
  return request<{ message: string }>('/auth/password/reset', { method: 'POST', json: { account, code, newPassword }, auth: false })
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<AuthResponse> {
  if (USE_MOCK) return mock.mockChangePassword(await currentAccessToken(), currentPassword, newPassword)
  return request<AuthResponse>('/auth/password/change', { method: 'POST', json: { currentPassword, newPassword } })
}
