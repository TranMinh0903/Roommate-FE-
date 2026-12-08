import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import type { SocialProvider } from '@/types/auth'
import { USE_MOCK } from '@/api/client'
import { FacebookNeedsHttpsError, facebookLogin, facebookProfile, googleProfile, loadFacebook, loadGoogle, onGoogleCredential, socialProviders } from '@/auth/socialProviders'
import { Icon } from '@/components/ui/Icon'
import { DemoProviderDialog } from './DemoProviderDialog'
import { ProviderMark } from './ProviderMark'
import type { SocialAuth } from './useSocialAuth'
import authStyles from '../Auth.module.css'
import styles from './Social.module.css'

type SocialButtonsProps = {
  social: SocialAuth
  /** Form bên trên đang gửi */
  disabled?: boolean
}

// Vạch "hoặc" và hai nút Google, Facebook dưới form. Nối backend thật mà thiếu mã trong .env.local thì ẩn nút đó (không có nút nào thì
// ẩn cả khối), vì người dùng không làm gì được với một nút bấm không chạy. Chế độ dữ liệu giả: nút mở hộp chọn tài khoản demo.
export function SocialButtons({ social, disabled = false }: SocialButtonsProps) {
  const { t, i18n } = useTranslation()
  const [demo, setDemo] = useState<SocialProvider | null>(null)
  const providers = socialProviders()
  const locked = disabled || social.busy !== null || social.finishing

  // Tải sẵn Facebook SDK khi nút hiện ra, để lúc bấm mở được cửa sổ Facebook ngay (trình duyệt chặn cửa sổ mở trễ sau khi bấm)
  const preloadFacebook = !USE_MOCK && providers.includes('Facebook')
  useEffect(() => {
    if (preloadFacebook) loadFacebook(i18n.language).catch(() => undefined)
  }, [preloadFacebook, i18n.language])

  if (!providers.length) return null

  function facebook() {
    // Lần trước bỏ quyền email: hỏi lại quyền đó
    const rerequest = social.error?.provider === 'Facebook' && social.error.code === 'EXTERNAL_EMAIL_REQUIRED'
    social.begin('Facebook')
    facebookLogin(i18n.language, rerequest).then(
      async (token) => {
        if (!token) return social.abort('Facebook')
        await social.signIn({ provider: 'Facebook', token, profile: await facebookProfile() })
      },
      (error: unknown) =>
        social.abort('Facebook', error instanceof FacebookNeedsHttpsError ? t('auth.social.facebookHttps') : t('auth.social.loadFailed', { provider: 'Facebook' })),
    )
  }

  return (
    <div className={styles.social}>
      <div className={styles.divider}>{t('auth.social.or')}</div>
      <div className={styles.buttons}>
        {providers.map((provider) =>
          provider === 'Google' && !USE_MOCK ? (
            <GoogleButton key={provider} social={social} locked={locked} />
          ) : (
            <ProviderButton
              key={provider}
              provider={provider}
              busy={social.busy === provider}
              disabled={locked}
              onClick={() => (USE_MOCK ? setDemo(provider) : facebook())}
            />
          ),
        )}
      </div>
      {social.error && (
        <div className={`${authStyles.note} ${authStyles.bad}`} role="alert">
          <Icon name="info" size={16} strokeWidth={2.2} />
          {social.error.text}
        </div>
      )}
      {/* Đưa ra ngoài form đăng nhập: hộp demo có form riêng, form lồng trong form thì bấm Enter sẽ gửi nhầm form đăng nhập */}
      {USE_MOCK &&
        createPortal(
          <DemoProviderDialog
            provider={demo}
            onClose={() => setDemo(null)}
            onChoose={(credential) => {
              setDemo(null)
              void social.signIn(credential)
            }}
          />,
          document.body,
        )}
    </div>
  )
}

type ProviderButtonProps = {
  provider: SocialProvider
  busy: boolean
  disabled: boolean
  onClick?: () => void
  tabIndex?: number
}

function ProviderButton({ provider, busy, disabled, onClick, tabIndex }: ProviderButtonProps) {
  const { t } = useTranslation()
  return (
    <button
      type="button"
      className={styles.btn}
      onClick={onClick}
      disabled={disabled}
      aria-busy={busy || undefined}
      aria-label={t('auth.social.continueWith', { provider })}
      tabIndex={tabIndex}
    >
      {busy ? <span className={styles.spinner} aria-hidden="true" /> : <ProviderMark provider={provider} />}
      {provider}
    </button>
  )
}

/**
 * Nút Google khi nối backend thật. Backend cần ID token, mà Google chỉ cấp ID token qua nút do chính Google vẽ (renderButton,
 * nằm trong iframe), không mở được bằng nút tự làm. Nên nút của Google được vẽ trong suốt đè lên nút của mình: người dùng thấy
 * nút cùng kiểu với Facebook, bấm vào là bấm nút Google (mở cửa sổ chọn tài khoản Google).
 */
function GoogleButton({ social, locked }: { social: SocialAuth; locked: boolean }) {
  const { t } = useTranslation()
  const host = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [attempt, setAttempt] = useState(0)

  const onToken = useEffectEvent((idToken: string) => {
    if (locked) return
    void social.signIn({ provider: 'Google', token: idToken, profile: googleProfile(idToken) })
  })
  useEffect(() => onGoogleCredential(onToken), [])

  useEffect(() => {
    let alive = true
    let observer: ResizeObserver | null = null
    loadGoogle().then(
      (gsi) => {
        const el = host.current
        if (!alive || !el) return
        let drawnWidth = 0
        const draw = () => {
          // Google nhận chiều rộng 200 đến 400px; nút hẹp hơn thì phần thừa bị cắt (khung .slot có overflow: hidden)
          const width = Math.max(200, Math.min(400, Math.round(el.offsetWidth)))
          if (width === drawnWidth) return
          drawnWidth = width
          el.replaceChildren()
          gsi.renderButton(el, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill', width })
        }
        draw()
        observer = new ResizeObserver(draw)
        observer.observe(el)
        setState('ready')
      },
      () => {
        if (alive) setState('failed')
      },
    )
    return () => {
      alive = false
      observer?.disconnect()
    }
  }, [attempt])

  return (
    <div className={[styles.slot, locked && styles.locked].filter(Boolean).join(' ')}>
      <ProviderButton
        provider="Google"
        busy={social.busy === 'Google' || state === 'loading'}
        disabled={locked}
        // Khi nút Google đã đè lên thì nút này chỉ để nhìn; tải lỗi thì bấm để báo lỗi và tải lại
        tabIndex={state === 'ready' ? -1 : undefined}
        onClick={() => {
          if (state !== 'failed') return
          social.abort('Google', t('auth.social.loadFailed', { provider: 'Google' }))
          setState('loading')
          setAttempt((n) => n + 1)
        }}
      />
      <div ref={host} className={state === 'ready' ? styles.gsi : `${styles.gsi} ${styles.gsiOff}`} />
    </div>
  )
}
