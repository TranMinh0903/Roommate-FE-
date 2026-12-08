import type { SocialProvider } from '@/types/auth'
import { USE_MOCK } from '@/api/client'

// Lấy token đăng nhập từ Google, Facebook trên trình duyệt (FR-AUTH-10). Backend kiểm tra token rồi mới đăng nhập:
//   Google: ID token (JWT) của Google Identity Services, cấp cho Client ID trong VITE_GOOGLE_CLIENT_ID (= GoogleAuth:WebClientId).
//   Facebook: access token của Facebook JS SDK, cấp cho App ID trong VITE_FACEBOOK_APP_ID (= FacebookAuth:AppId), xin quyền email.
// Thư viện của Google, Facebook chỉ tải khi nút đăng nhập hiện ra, không tải ở các trang khác. Chế độ dữ liệu giả không tải gì
// (nút mở hộp chọn tài khoản demo).

export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() ?? ''
export const FACEBOOK_APP_ID = import.meta.env.VITE_FACEBOOK_APP_ID?.trim() ?? ''
/** Cùng phiên bản Graph API với FacebookAuthSettings.GraphVersion của backend */
const FACEBOOK_SDK_VERSION = 'v27.0'

/** Nút nào được hiện: dữ liệu giả thì cả hai; nối backend thật thì nút nào có mã trong .env.local */
export function socialProviders(): SocialProvider[] {
  if (USE_MOCK) return ['Google', 'Facebook']
  return [GOOGLE_CLIENT_ID && ('Google' as const), FACEBOOK_APP_ID && ('Facebook' as const)].filter((p): p is SocialProvider => Boolean(p))
}

/** Tên, email, ảnh của tài khoản Google/Facebook, chỉ để hiện ở bước tạo tài khoản (backend tự đọc lại từ token) */
export type SocialProfile = { name: string; email: string | null; picture: string | null }

/** Token vừa lấy được từ Google/Facebook */
export type SocialCredential = { provider: SocialProvider; token: string; profile: SocialProfile | null }

// ---- Tải script ----

const scripts = new Map<string, Promise<void>>()

/** Tải một script ngoài một lần; lỗi (mất mạng, bị trình chặn quảng cáo chặn) thì lần sau tải lại */
function loadScript(src: string): Promise<void> {
  let loading = scripts.get(src)
  if (!loading) {
    loading = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = src
      script.async = true
      script.defer = true
      script.onload = () => resolve()
      script.onerror = () => {
        script.remove()
        scripts.delete(src)
        reject(new Error(`Cannot load ${src}`))
      }
      document.head.appendChild(script)
    })
    scripts.set(src, loading)
  }
  return loading
}

// ---- Google Identity Services (https://developers.google.com/identity/gsi/web) ----

type GoogleButtonOptions = {
  type: 'standard' | 'icon'
  theme: 'outline' | 'filled_blue' | 'filled_black'
  size: 'large' | 'medium' | 'small'
  text: 'signin_with' | 'signup_with' | 'continue_with' | 'signin'
  shape: 'rectangular' | 'pill' | 'circle' | 'square'
  width: number
  locale: string
}

type GoogleAccountsId = {
  initialize(options: { client_id: string; callback: (response: { credential?: string }) => void; ux_mode: 'popup'; auto_select: boolean; context: 'signin' }): void
  renderButton(parent: HTMLElement, options: Partial<GoogleButtonOptions>): void
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleAccountsId } }
    FB?: FacebookSdk
    fbAsyncInit?: () => void
  }
}

let googleLoading: Promise<GoogleAccountsId> | null = null
let googleHandler: ((idToken: string) => void) | null = null

/** Tải và khởi tạo Google Identity Services một lần cho cả app (gọi initialize nhiều lần thì Google cảnh báo) */
export function loadGoogle(): Promise<GoogleAccountsId> {
  googleLoading ??= loadScript('https://accounts.google.com/gsi/client').then(
    () => {
      const gsi = window.google?.accounts?.id
      if (!gsi) throw new Error('Google Identity Services is not available')
      gsi.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (response) => {
          if (response.credential) googleHandler?.(response.credential)
        },
        ux_mode: 'popup',
        auto_select: false,
        context: 'signin',
      })
      return gsi
    },
    (error: unknown) => {
      googleLoading = null
      throw error
    },
  )
  return googleLoading
}

/** Nơi nhận ID token khi người dùng chọn xong tài khoản Google. Trả về hàm hủy đăng ký */
export function onGoogleCredential(handler: (idToken: string) => void): () => void {
  googleHandler = handler
  return () => {
    if (googleHandler === handler) googleHandler = null
  }
}

/** Đọc tên, email, ảnh trong ID token (phần giữa của JWT) để hiện cho người dùng xem. Không kiểm tra chữ ký: việc đó backend làm */
export function googleProfile(idToken: string): SocialProfile | null {
  try {
    const part = idToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const binary = atob(part.padEnd(part.length + ((4 - (part.length % 4)) % 4), '='))
    const payload = JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)))) as { name?: string; email?: string; picture?: string }
    return { name: payload.name ?? '', email: payload.email ?? null, picture: payload.picture ?? null }
  } catch {
    return null
  }
}

// ---- Facebook JS SDK (https://developers.facebook.com/docs/javascript) ----

type FacebookAuthResponse = { authResponse?: { accessToken: string } | null; status: string }

type FacebookSdk = {
  init(options: { appId: string; cookie: boolean; xfbml: boolean; version: string }): void
  login(callback: (response: FacebookAuthResponse) => void, options: { scope: string; auth_type?: 'rerequest'; return_scopes?: boolean }): void
  api(path: string, params: Record<string, string>, callback: (response: Record<string, unknown> & { error?: unknown }) => void): void
}

let facebookLoading: Promise<FacebookSdk> | null = null
/** SDK đã khởi tạo xong */
let facebookReady: FacebookSdk | null = null

/** Tải và khởi tạo Facebook SDK. Ngôn ngữ của cửa sổ đăng nhập Facebook theo ngôn ngữ lúc tải lần đầu */
export function loadFacebook(language: string): Promise<FacebookSdk> {
  facebookLoading ??= new Promise<FacebookSdk>((resolve, reject) => {
    window.fbAsyncInit = () => {
      const fb = window.FB!
      fb.init({ appId: FACEBOOK_APP_ID, cookie: false, xfbml: false, version: FACEBOOK_SDK_VERSION })
      facebookReady = fb
      resolve(fb)
    }
    loadScript(`https://connect.facebook.net/${language.startsWith('vi') ? 'vi_VN' : 'en_US'}/sdk.js`).catch(reject)
  }).catch((error: unknown) => {
    facebookLoading = null
    throw error
  })
  return facebookLoading
}

/**
 * Mở cửa sổ đăng nhập Facebook, trả access token, hoặc null khi người dùng đóng cửa sổ.
 * Gọi ngay trong sự kiện bấm nút (SDK đã tải sẵn khi nút hiện ra) để trình duyệt không chặn cửa sổ bật lên.
 * `rerequest`: lần trước người dùng bỏ quyền email (backend báo EXTERNAL_EMAIL_REQUIRED) thì hỏi lại quyền đó.
 */
export function facebookLogin(language: string, rerequest: boolean): Promise<string | null> {
  // Facebook chặn FB.login trên trang http (kể cả localhost) mà không báo gì cho trang: báo rõ thay vì bấm không thấy gì
  if (window.location.protocol !== 'https:') return Promise.reject(new FacebookNeedsHttpsError())
  const open = (fb: FacebookSdk) =>
    new Promise<string | null>((resolve) =>
      fb.login((response) => resolve(response.authResponse?.accessToken ?? null), {
        scope: 'public_profile,email',
        auth_type: rerequest ? 'rerequest' : undefined,
      }),
    )
  return facebookReady ? open(facebookReady) : loadFacebook(language).then(open)
}

/** Trang đang chạy bằng http: Facebook Login chỉ chạy trên https */
export class FacebookNeedsHttpsError extends Error {}

/** Tên, email, ảnh của người vừa đăng nhập Facebook (chỉ để hiện); lỗi hoặc chờ quá 4 giây thì bỏ qua */
export function facebookProfile(): Promise<SocialProfile | null> {
  const fb = facebookReady
  if (!fb) return Promise.resolve(null)
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), 4000)
    fb.api('/me', { fields: 'name,email,picture.width(96).height(96)' }, (response) => {
      clearTimeout(timer)
      if (!response || response.error) return resolve(null)
      const picture = (response.picture as { data?: { url?: string } } | undefined)?.data?.url ?? null
      resolve({ name: String(response.name ?? ''), email: typeof response.email === 'string' ? response.email : null, picture })
    })
  })
}
