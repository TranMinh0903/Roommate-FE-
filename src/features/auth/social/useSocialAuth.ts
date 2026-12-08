import { useState } from 'react'
import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import type { AuthResponse, RegisterRole, SocialProvider } from '@/types/auth'
import { externalLogin } from '@/api/auth'
import { ApiError } from '@/api/client'
import { homeFor } from '@/auth/redirect'
import { startSession } from '@/auth/session'
import type { SocialCredential } from '@/auth/socialProviders'
import { useAppNavigate } from '@/components/nav/useAppNavigate'
import { toast } from '@/components/ui/toast'
import { runCardTransition, shakeCard } from '@/lib/viewTransition'

/** Thông tin hỏi thêm khi tài khoản Google/Facebook chưa có tài khoản RoomMate */
export type SocialSignupInput = { role: RegisterRole; phone: string | null; acceptTerms: boolean }

// Đăng nhập bằng Google, Facebook (FR-AUTH-10), dùng chung cho trang Đăng nhập và Đăng ký:
// 1. Có token thì gửi ngay, chưa kèm vai trò. Đã gắn tài khoản hoặc email trùng tài khoản có sẵn: backend đăng nhập luôn.
// 2. Backend trả 400 REGISTRATION_REQUIRED (lần đầu, chưa có tài khoản): thẻ form đổi sang bước tạo tài khoản (vai trò, số điện thoại,
//    điều khoản), gửi lại cùng token. Token Google sống khoảng 1 giờ nên không phải đăng nhập Google lại.
// 3. Xong thì làm như đăng nhập bằng mật khẩu: lưu phiên, về ?tiep= hoặc trang theo vai trò.
export function useSocialAuth(next: string | null) {
  const { t } = useTranslation()
  const navigate = useAppNavigate()
  /** Nhà cung cấp đang chờ (cửa sổ Facebook đang mở, đang gửi token) */
  const [busy, setBusy] = useState<SocialProvider | null>(null)
  const [error, setError] = useState<{ text: string; code: string | null; provider: SocialProvider } | null>(null)
  /** Token đang chờ tạo tài khoản */
  const [pending, setPending] = useState<SocialCredential | null>(null)
  /** Đã đăng nhập xong, đang chuyển trang: trang không tự chuyển hướng lần nữa */
  const [finishing, setFinishing] = useState(false)

  function finish(auth: AuthResponse, created: boolean) {
    setFinishing(true)
    startSession(auth)
    toast(t(created ? 'auth.social.created' : 'auth.login.welcome', { name: auth.user.fullName }), { tone: 'success' })
    navigate(next ?? homeFor(auth.user), { replace: true })
  }

  function showError(provider: SocialProvider, err: unknown) {
    setError({ provider, text: err instanceof Error ? err.message : String(err), code: err instanceof ApiError ? err.code : null })
    shakeCard()
  }

  /** Bắt đầu lấy token (mở cửa sổ Facebook...) */
  function begin(provider: SocialProvider) {
    setBusy(provider)
    setError(null)
  }

  /** Người dùng đóng cửa sổ Google/Facebook, hoặc không tải được thư viện (`message`) */
  function abort(provider: SocialProvider, message?: string) {
    setBusy(null)
    if (message) showError(provider, new Error(message))
  }

  async function signIn(credential: SocialCredential) {
    setBusy(credential.provider)
    setError(null)
    try {
      finish(await externalLogin(credential.provider, { token: credential.token, acceptTerms: false }), false)
    } catch (err) {
      setBusy(null)
      if (err instanceof ApiError && err.code === 'REGISTRATION_REQUIRED')
        runCardTransition('forward', () => flushSync(() => setPending(credential)))
      else showError(credential.provider, err)
    }
  }

  /** Gửi lại token kèm vai trò để tạo tài khoản. Lỗi theo ô (số điện thoại...) ném ra cho form hiện dưới ô */
  async function complete(input: SocialSignupInput): Promise<void> {
    if (!pending) return
    try {
      finish(await externalLogin(pending.provider, { token: pending.token, ...input }), true)
    } catch (err) {
      // Token đã hết hạn (để quá lâu ở bước này): quay lại, bấm nút Google/Facebook lần nữa
      if (err instanceof ApiError && err.code === 'INVALID_EXTERNAL_TOKEN') {
        const provider = pending.provider
        runCardTransition('back', () =>
          flushSync(() => {
            setPending(null)
            setError({ provider, text: t('auth.social.expired', { provider }), code: err.code })
          }),
        )
        return
      }
      throw err
    }
  }

  /** Bỏ bước tạo tài khoản, quay về form đăng nhập/đăng ký */
  function cancel() {
    runCardTransition('back', () => flushSync(() => setPending(null)))
  }

  return { busy, error, pending, finishing, begin, abort, signIn, complete, cancel }
}

export type SocialAuth = ReturnType<typeof useSocialAuth>
