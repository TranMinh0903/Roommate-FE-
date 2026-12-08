import { useEffect, useState, type FormEvent } from 'react'
import { Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { Link } from '@/components/nav/AppLink'
import { useAppNavigate } from '@/components/nav/useAppNavigate'
import { useTranslation } from 'react-i18next'
import { paths } from '@/routes'
import { login } from '@/api/auth'
import { ApiError, USE_MOCK } from '@/api/client'
import { homeFor, safeNext } from '@/auth/redirect'
import { clearEndReason, peekEndDetail, peekEndReason, startSession, useUser } from '@/auth/session'
import { DELETED_ACCOUNT_REUSE_HOURS } from '@/lib/rules'
import { isAccount } from '@/lib/validate'
import { PasswordField, TextField } from '@/components/form/Field'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { toast } from '@/components/ui/toast'
import { shakeCard } from '@/lib/viewTransition'
import type { RegisterRole } from '@/types/auth'
import { AuthLayout } from './AuthLayout'
import { SocialButtons } from './social/SocialButtons'
import { SocialSignupForm } from './social/SocialSignupForm'
import { useSocialAuth } from './social/useSocialAuth'
import styles from './Auth.module.css'

/** Câu báo cho người vừa bị đưa về trang đăng nhập (đọc một lần khi mở trang) */
type Notice = { tone: 'ok' | 'info' | 'bad'; text: string }

export default function LoginPage() {
  const { t } = useTranslation()
  const navigate = useAppNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const user = useUser()
  const next = safeNext(params.get('tiep'))

  const [account, setAccount] = useState(() => (location.state as { account?: string } | null)?.account ?? '')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ account?: string; password?: string }>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [notice] = useState<Notice | null>(() => {
    if ((location.state as { reset?: boolean } | null)?.reset) return { tone: 'ok', text: t('auth.login.resetDone') }
    const reason = peekEndReason()
    if (reason === 'expired') return { tone: 'info', text: t('auth.login.expired') }
    if (reason === 'revoked') return { tone: 'info', text: t('auth.login.revoked') }
    if (reason === 'locked') {
      const detail = peekEndDetail()
      return { tone: 'bad', text: detail ? t('errors.accountLockedReason', { reason: detail }) : t('errors.code.ACCOUNT_LOCKED') }
    }
    if (reason === 'logout-all') return { tone: 'ok', text: t('auth.login.loggedOutAll') }
    if (reason === 'deleted') return { tone: 'info', text: t('auth.login.deleted', { hours: DELETED_ACCOUNT_REUSE_HOURS }) }
    if (next) return { tone: 'info', text: t('auth.login.needLogin') }
    return null
  })

  // Đăng nhập bằng Google, Facebook; lần đầu thì thẻ form đổi sang bước tạo tài khoản
  const social = useSocialAuth(next)
  /** Vai trò đang chọn ở bước tạo tài khoản (theo token, để lần sau mở lại không giữ vai trò cũ): đổi ảnh bên trái theo */
  const [signupRole, setSignupRole] = useState<{ token: string; role: RegisterRole } | null>(null)

  useEffect(clearEndReason, [])

  // Đã đăng nhập (hoặc vừa đăng nhập xong): đi tiếp
  if (user && !submitting && !social.finishing) return <Navigate to={next ?? homeFor(user)} replace />

  if (social.pending)
    return (
      <AuthLayout
        title={t('auth.social.signupTitle')}
        scene={signupRole?.token === social.pending.token && signupRole.role === 'Landlord' ? 'landlord' : 'tenant'}
      >
        <SocialSignupForm social={social} onRoleChange={(role) => setSignupRole({ token: social.pending!.token, role })} />
      </AuthLayout>
    )

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const found: typeof errors = {}
    if (!account.trim()) found.account = t('auth.errors.accountRequired')
    else if (!isAccount(account)) found.account = t('auth.errors.accountInvalid')
    if (!password) found.password = t('auth.errors.passwordRequired')
    setErrors(found)
    setFormError(null)
    if (Object.keys(found).length) return shakeCard()

    setSubmitting(true)
    try {
      const auth = await login(account.trim(), password)
      startSession(auth)
      toast(t('auth.login.welcome', { name: auth.user.fullName }), { tone: 'success' })
      navigate(next ?? homeFor(auth.user), { replace: true })
    } catch (error) {
      setSubmitting(false)
      shakeCard()
      if (error instanceof ApiError && error.code === 'ACCOUNT_NOT_VERIFIED' && account.includes('@')) {
        // Chưa nhập mã xác minh lúc đăng ký: đưa tới bước nhập mã, trang đăng ký tự gửi mã mới
        navigate(`${paths.register}?xac-minh=${encodeURIComponent(account.trim().toLowerCase())}`)
        return
      }
      if (error instanceof ApiError && error.code === 'LOGIN_LOCKED' && error.retryAfterSeconds)
        setFormError(t('auth.login.locked', { count: Math.ceil(error.retryAfterSeconds / 60) }))
      else setFormError(error instanceof Error ? error.message : String(error))
    }
  }

  return (
    <AuthLayout title={t('auth.login.title')}>
      <form className={styles.form} onSubmit={submit} noValidate>
        <div className={styles.head}>
          <h1 className={styles.h1}>{t('auth.login.title')}</h1>
          <p className={styles.sub}>{t('auth.login.sub')}</p>
        </div>
        {notice && (
          <div className={`${styles.note} ${styles[notice.tone]}`} role={notice.tone === 'bad' ? 'alert' : 'status'}>
            <Icon name={notice.tone === 'ok' ? 'check' : 'info'} size={16} strokeWidth={2.2} />
            {notice.text}
          </div>
        )}
        {formError && (
          <div className={`${styles.note} ${styles.bad}`} role="alert">
            <Icon name="info" size={16} strokeWidth={2.2} />
            {formError}
          </div>
        )}
        <TextField
          label={t('auth.fields.account')}
          icon="user"
          name="username"
          autoComplete="username"
          placeholder={t('auth.fields.accountPlaceholder')}
          value={account}
          error={errors.account}
          onChange={(e) => {
            setAccount(e.target.value)
            setErrors((x) => ({ ...x, account: undefined }))
          }}
          autoFocus={!account}
        />
        <PasswordField
          label={t('auth.fields.password')}
          name="password"
          autoComplete="current-password"
          placeholder={t('auth.fields.password')}
          value={password}
          error={errors.password}
          onChange={(e) => {
            setPassword(e.target.value)
            setErrors((x) => ({ ...x, password: undefined }))
          }}
          autoFocus={Boolean(account)}
        />
        <div className={styles.row}>
          <Link to={paths.forgotPassword} state={{ account }} className={styles.link}>
            {t('auth.login.forgot')}
          </Link>
        </div>
        <Button type="submit" size="lg" className={styles.big} loading={submitting} disabled={social.busy !== null}>
          {submitting ? t('auth.login.submitting') : t('auth.login.submit')}
        </Button>
        <SocialButtons social={social} disabled={submitting} />
        <p className={styles.alt}>
          {t('auth.login.noAccount')} <Link to={next ? `${paths.register}?tiep=${encodeURIComponent(next)}` : paths.register}>{t('auth.login.register')}</Link>
        </p>
        {USE_MOCK && <p className={styles.small}>{t('auth.login.demo')}</p>}
      </form>
    </AuthLayout>
  )
}
