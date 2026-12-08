import type { SocialProvider } from '@/types/auth'

// Google, Facebook giả cho chế độ dữ liệu giả (FR-AUTH-10): không gọi mạng. Hộp chọn tài khoản demo
// (src/features/auth/social/DemoProviderDialog.tsx) tạo "token" chứa sẵn người dùng; mockExternalLogin trong ./auth.ts đọc lại
// token đó thay cho bước ExternalLoginVerifier của backend kiểm tra token với Google/Facebook.

/** Giống ExternalIdentity của backend: người dùng Google/Facebook sau khi kiểm tra token. Email null khi Facebook không chia sẻ email */
export type MockExternalIdentity = {
  provider: SocialProvider
  providerUserId: string
  email: string | null
  emailVerified: boolean
  fullName: string
}

/** Tài khoản có sẵn trong hộp chọn demo. Hai tài khoản đầu trùng email tài khoản mẫu nên sẽ được gắn vào tài khoản đó */
export type DemoProviderAccount = MockExternalIdentity & {
  /** Gợi ý điều sẽ xảy ra, để người thử biết chọn tài khoản nào cho nhánh nào */
  kind: 'existing' | 'new' | 'unverified'
}

export const DEMO_PROVIDER_ACCOUNTS: Record<SocialProvider, DemoProviderAccount[]> = {
  Google: [
    { provider: 'Google', providerUserId: 'g-demo-1', email: 'sinhvien@roommate.vn', emailVerified: true, fullName: 'Trần Minh Anh', kind: 'existing' },
    { provider: 'Google', providerUserId: 'g-demo-2', email: 'chutro@roommate.vn', emailVerified: true, fullName: 'Nguyễn Thị Lan', kind: 'existing' },
    { provider: 'Google', providerUserId: 'g-demo-3', email: 'hoangnam.demo@gmail.com', emailVerified: true, fullName: 'Lê Hoàng Nam', kind: 'new' },
    { provider: 'Google', providerUserId: 'g-demo-4', email: 'thuha.demo@gmail.com', emailVerified: false, fullName: 'Phạm Thu Hà', kind: 'unverified' },
  ],
  Facebook: [
    { provider: 'Facebook', providerUserId: 'fb-demo-1', email: 'sinhvien@roommate.vn', emailVerified: true, fullName: 'Trần Minh Anh', kind: 'existing' },
    { provider: 'Facebook', providerUserId: 'fb-demo-2', email: 'chutro@roommate.vn', emailVerified: true, fullName: 'Nguyễn Thị Lan', kind: 'existing' },
    { provider: 'Facebook', providerUserId: 'fb-demo-3', email: 'quocbao.demo@gmail.com', emailVerified: true, fullName: 'Võ Quốc Bảo', kind: 'new' },
  ],
}

/** Tài khoản tự nhập trong hộp demo: mã người dùng theo email, nên khác mã của tài khoản có sẵn cùng email (thử được EXTERNAL_ACCOUNT_CONFLICT) */
export function customDemoIdentity(provider: SocialProvider, fullName: string, email: string): MockExternalIdentity {
  const normalized = email.trim().toLowerCase()
  return { provider, providerUserId: `${provider === 'Google' ? 'g' : 'fb'}-${normalized}`, email: normalized, emailVerified: true, fullName: fullName.trim() }
}

const PREFIX: Record<SocialProvider, string> = { Google: 'mock-google.', Facebook: 'mock-facebook.' }

/** "Token" giả: tiền tố theo nhà cung cấp + JSON người dùng (base64, giữ được chữ có dấu) */
export function mockProviderToken(identity: MockExternalIdentity): string {
  const bytes = new TextEncoder().encode(JSON.stringify(identity))
  return PREFIX[identity.provider] + btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''))
}

/** Đọc token giả; sai dạng hoặc là token của nhà cung cấp kia thì null (backend trả 401 INVALID_EXTERNAL_TOKEN) */
export function readMockProviderToken(provider: SocialProvider, token: string): MockExternalIdentity | null {
  if (!token.startsWith(PREFIX[provider])) return null
  try {
    const binary = atob(token.slice(PREFIX[provider].length))
    const identity = JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)))) as MockExternalIdentity
    return identity.provider === provider && typeof identity.providerUserId === 'string' ? identity : null
  } catch {
    return null
  }
}
