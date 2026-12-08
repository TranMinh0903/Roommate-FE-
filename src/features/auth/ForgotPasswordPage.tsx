import { useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { Link } from '@/components/nav/AppLink'
import { useAppNavigate } from '@/components/nav/useAppNavigate'
import { useTranslation } from 'react-i18next'
import type { OtpSent } from '@/types/auth'
import { paths } from '@/routes'
import { forgotPassword, resetPassword } from '@/api/auth'
import { ApiError, USE_MOCK } from '@/api/client'
import { isAccount, isStrongPassword, maskEmail } from '@/lib/validate'
import { OtpField, PasswordField, TextField } from '@/components/form/Field'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { runCardTransition, shakeCard } from '@/lib/viewTransition'
import { AuthLayout } from './AuthLayout'
import { formatSeconds, useCountdown } from './useCountdown'
import styles from './Auth.module.css'

// Quên mật khẩu (FR-AUTH-03): nhập email hoặc số điện thoại → mã gửi về email của tài khoản → nhập mã và mật khẩu mới.
// Xong thì về trang đăng nhập; backend đăng xuất mọi thiết bị đang dùng mật khẩu cũ.

export default function ForgotPasswordPage() {
  const { t } = useTranslation()
  const navigate = useAppNavigate()
  const location = useLocation()
  const [account, setAccount] = useState(() => (location.state as { account?: string } | null)?.account ?? '')
  const [accountError, setAccountError] = useState<string | null>(null)
  const [sent, setSent] = useState<OtpSent | null>(null)
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState<string | null>(null)
  const [password, setPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const resendIn = useCountdown(sent?.resendAvailableAt ?? null)
  // Mã OTP chỉ sống 60 giây (Otp.ValiditySeconds ở backend): đếm ngược theo expiresAt, hết hạn thì nhắc gửi lại
  const validIn = useCountdown(sent?.expiresAt ?? null)

  async function send(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault()
    if (!account.trim()) {
      shakeCard()
      return setAccountError(t('auth.errors.accountRequired'))
    }
    if (!isAccount(account)) {
      shakeCard()
      return setAccountError(t('auth.errors.accountInvalid'))
    }
    setAccountError(null)
    setFormError(null)
    setBusy(true)
    try {
      const result = await forgotPassword(account.trim())
      // Lần đầu gửi mã: sang bước nhập mã với hiệu ứng; bấm Gửi lại thì chỉ cập nhật
      if (sent) setSent(result)
      else runCardTransition('forward', () => flushSync(() => setSent(result)))
      setCode('')
    } catch (error) {
      shakeCard()
      if (sent) setCodeError(error instanceof Error ? error.message : String(error))
      else setAccountError(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  async function reset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const badCode = code.length !== 6
    const weak = !isStrongPassword(password)
    setCodeError(badCode ? t('auth.errors.codeLength') : null)
    setPasswordError(weak ? t('auth.errors.passwordWeak') : null)
    setFormError(null)
    if (badCode || weak) return shakeCard()
    setBusy(true)
    try {
      await resetPassword(account.trim(), code, password)
      navigate(paths.login, { replace: true, state: { reset: true, account: account.trim() } })
    } catch (error) {
      shakeCard()
      if (error instanceof ApiError && error.code.startsWith('OTP_')) setCodeError(error.message)
      else if (error instanceof ApiError && (error.code === 'PASSWORD_UNCHANGED' || error.fieldErrors.newPassword)) setPasswordError(error.code === 'PASSWORD_UNCHANGED' ? error.message : error.fieldErrors.newPassword[0])
      else setFormError(error instanceof Error ? error.message : String(error))
      setBusy(false)
    }
  }

  return (
    <AuthLayout title={t('auth.forgot.title')}>
      {!sent ? (
        <form className={styles.form} onSubmit={send} noValidate>
          <div className={styles.head}>
            <h1 className={styles.h1}>{t('auth.forgot.title')}</h1>
            <p className={styles.sub}>{t('auth.forgot.sub')}</p>
          </div>
          <TextField
            label={t('auth.fields.account')}
            icon="user"
            autoComplete="username"
            placeholder={t('auth.fields.accountPlaceholderRegistered')}
            value={account}
            error={accountError}
            onChange={(e) => setAccount(e.target.value)}
            autoFocus
          />
          <Button type="submit" size="lg" className={styles.big} loading={busy}>
            {busy ? t('auth.register.sending') : t('auth.forgot.send')}
          </Button>
          <Link to={paths.login} className={styles.link} style={{ alignSelf: 'center' }}>
            <Icon name="back" size={15} strokeWidth={2.2} /> {t('auth.forgot.backToLogin')}
          </Link>
        </form>
      ) : (
        <form className={styles.form} onSubmit={reset} noValidate>
          <div className={styles.head}>
            <h1 className={styles.h1}>{t('auth.forgot.resetTitle')}</h1>
            <p className={styles.sub}>
              {t('auth.otp.sentTo')} <b>{maskEmail(sent.email)}</b>. {validIn > 0 ? t('auth.otp.validIn', { time: formatSeconds(validIn) }) : t('auth.otp.expired')}
            </p>
          </div>
          {formError && (
            <div className={`${styles.note} ${styles.bad}`} role="alert">
              <Icon name="info" size={16} strokeWidth={2.2} />
              {formError}
            </div>
          )}
          <OtpField label={t('auth.otp.label')} value={code} onChange={setCode} error={codeError} autoFocus />
          <PasswordField
            label={t('auth.fields.newPassword')}
            autoComplete="new-password"
            placeholder={t('auth.fields.passwordPlaceholder')}
            value={password}
            error={passwordError}
            onChange={(e) => setPassword(e.target.value)}
            showRules
          />
          <Button type="submit" size="lg" className={styles.big} loading={busy}>
            {busy ? t('common.saving') : t('auth.forgot.reset')}
          </Button>
          <div className={styles.resend}>
            {resendIn > 0 ? (
              <span>{t('auth.otp.resendIn', { time: formatSeconds(resendIn) })}</span>
            ) : (
              <button type="button" className={styles.link} onClick={() => send()} disabled={busy || sent.sendsRemaining === 0}>
                {t('auth.otp.resend')}
              </button>
            )}
            <span>· {t('auth.otp.sendsLeft', { count: sent.sendsRemaining })}</span>
          </div>
          <button type="button" className={styles.link} style={{ alignSelf: 'center' }} onClick={() => runCardTransition('back', () => flushSync(() => setSent(null)))}>
            <Icon name="back" size={15} strokeWidth={2.2} /> {t('auth.forgot.otherAccount')}
          </button>
          {USE_MOCK && <p className={styles.small}>{t('auth.otp.demo')}</p>}
        </form>
      )}
    </AuthLayout>
  )
}
