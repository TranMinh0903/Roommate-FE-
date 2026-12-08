import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { OtpSent } from '@/types/auth'
import { ApiError, USE_MOCK } from '@/api/client'
import { requestEmailChange, verifyEmailChange } from '@/api/users'
import { updateSessionUser } from '@/auth/session'
import { isEmail, maskEmail } from '@/lib/validate'
import { OtpField, PasswordField, TextField } from '@/components/form/Field'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Icon } from '@/components/ui/Icon'
import { toast } from '@/components/ui/toast'
import auth from '@/features/auth/Auth.module.css'
import { formatSeconds, useCountdown } from '@/features/auth/useCountdown'

// Đổi email đăng nhập (FR-AUTH-08): nhập email mới và mật khẩu hiện tại → mã 6 số gửi về email MỚI → nhập mã → email đổi.
// Xong thì cập nhật email trong phiên đăng nhập (token giữ nguyên).

type EmailChangeDialogProps = { open: boolean; currentEmail: string; onClose: () => void }

export function EmailChangeDialog({ open, currentEmail, onClose }: EmailChangeDialogProps) {
  const { t } = useTranslation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState<OtpSent | null>(null)
  const [errors, setErrors] = useState<{ email?: string; password?: string; code?: string }>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const resendIn = useCountdown(sent?.resendAvailableAt ?? null)
  const validIn = useCountdown(sent?.expiresAt ?? null)

  function close() {
    onClose()
    setTimeout(() => {
      setEmail('')
      setPassword('')
      setCode('')
      setSent(null)
      setErrors({})
      setFormError(null)
    }, 200)
  }

  async function send(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault()
    const found: typeof errors = {}
    const next = email.trim()
    if (!next) found.email = t('auth.errors.emailRequired')
    else if (!isEmail(next)) found.email = t('auth.errors.emailInvalid')
    else if (next.toLowerCase() === currentEmail.toLowerCase()) found.email = t('errors.code.EMAIL_UNCHANGED')
    if (!password) found.password = t('auth.errors.passwordRequired')
    setErrors(found)
    setFormError(null)
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      setSent(await requestEmailChange(next, password))
      setCode('')
    } catch (error) {
      if (!(error instanceof ApiError)) setFormError(String(error))
      else if (error.code === 'CURRENT_PASSWORD_INCORRECT') setErrors({ password: error.message })
      else if (['EMAIL_UNCHANGED', 'EMAIL_ALREADY_REGISTERED', 'ACCOUNT_RECENTLY_DELETED'].includes(error.code) || error.fieldErrors.newEmail)
        setErrors({ email: error.fieldErrors.newEmail?.[0] ?? error.message })
      else if (sent) setErrors({ code: error.message })
      else setFormError(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (code.length !== 6) {
      setErrors({ code: t('auth.errors.codeLength') })
      return
    }
    setBusy(true)
    setErrors({})
    try {
      const user = await verifyEmailChange(email.trim(), code)
      updateSessionUser({ email: user.email })
      toast(t('account.email.done', { email: user.email }), { tone: 'success', ms: 6000 })
      close()
    } catch (error) {
      if (error instanceof ApiError && (error.code.startsWith('OTP_') || error.fieldErrors.code)) setErrors({ code: error.fieldErrors.code?.[0] ?? error.message })
      else setFormError(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onClose={close} title={t('account.email.title')} sub={t('account.email.sub')}>
      {formError && (
        <div className={`${auth.note} ${auth.bad}`} role="alert">
          <Icon name="info" size={16} strokeWidth={2.2} />
          {formError}
        </div>
      )}
      {!sent ? (
        <form className={auth.form} onSubmit={send} noValidate>
          <TextField
            label={t('account.email.newEmail')}
            icon="mail"
            type="email"
            autoComplete="email"
            placeholder="ten@email.com"
            value={email}
            error={errors.email}
            onChange={(e) => setEmail(e.target.value)}
            autoFocus
          />
          <PasswordField
            label={t('account.currentPassword')}
            autoComplete="current-password"
            value={password}
            error={errors.password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Button type="submit" size="lg" className={auth.big} loading={busy}>
            {t('account.email.send')}
          </Button>
        </form>
      ) : (
        <form className={auth.form} onSubmit={verify} noValidate>
          <p className={auth.sub}>
            {t('auth.otp.sentTo')} <b>{maskEmail(sent.email)}</b>.{' '}
            {validIn > 0 ? t('account.email.validIn', { time: formatSeconds(validIn) }) : t('account.email.expired')}
          </p>
          <OtpField label={t('auth.otp.label')} value={code} onChange={setCode} error={errors.code} autoFocus />
          <Button type="submit" size="lg" className={auth.big} loading={busy} disabled={code.length !== 6}>
            {t('account.email.verify')}
          </Button>
          <div className={auth.resend}>
            {resendIn > 0 ? (
              <span>{t('auth.otp.resendIn', { time: formatSeconds(resendIn) })}</span>
            ) : (
              <button type="button" className={auth.link} onClick={() => void send()} disabled={busy || sent.sendsRemaining === 0}>
                {t('auth.otp.resend')}
              </button>
            )}
            <span>· {t('auth.otp.sendsLeft', { count: sent.sendsRemaining })}</span>
          </div>
          <button type="button" className={auth.link} style={{ alignSelf: 'center' }} onClick={() => setSent(null)}>
            <Icon name="back" size={15} strokeWidth={2.2} /> {t('account.email.editEmail')}
          </button>
          {USE_MOCK && <p className={auth.small}>{t('auth.otp.demo')}</p>}
        </form>
      )}
    </Dialog>
  )
}
