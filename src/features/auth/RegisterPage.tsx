import { useEffect, useRef, useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import { Navigate, useSearchParams } from 'react-router-dom'
import { Link } from '@/components/nav/AppLink'
import { useTranslation } from 'react-i18next'
import type { OtpSent } from '@/types/auth'
import type { RegisterRole, User } from '@/types/auth'
import { paths } from '@/routes'
import { register, resendRegisterOtp, verifyRegisterOtp } from '@/api/auth'
import { ApiError, USE_MOCK } from '@/api/client'
import { homeFor, safeNext } from '@/auth/redirect'
import { startSession, useUser } from '@/auth/session'
import { collapseSpaces, isEmail, isStrongPassword, maskEmail, normalizePhone } from '@/lib/validate'
import { OtpField, PasswordField, TextField } from '@/components/form/Field'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { AuthLayout } from './AuthLayout'
import { SCENE_PHOTOS } from './scenes'
import { runCardTransition, shakeCard } from '@/lib/viewTransition'
import { formatSeconds, useCountdown } from './useCountdown'
import { SuccessMark } from './SuccessMark'
import { SocialButtons } from './social/SocialButtons'
import { SocialSignupForm } from './social/SocialSignupForm'
import { useSocialAuth } from './social/useSocialAuth'
import styles from './Auth.module.css'

// Đăng ký (FR-AUTH-01): chọn vai trò → điền thông tin → nhập mã OTP gửi về email → tài khoản kích hoạt và đăng nhập luôn.
// ?vai-tro=chu-tro: chọn sẵn Chủ trọ. ?xac-minh=<email>: tài khoản chưa xác minh (từ trang đăng nhập), vào thẳng bước nhập mã.
// Bước chọn vai trò có thêm nút Google, Facebook (FR-AUTH-10): tài khoản mới thì sang bước tạo tài khoản với vai trò vừa chọn.

type Step = 'role' | 'info' | 'otp' | 'done'
type InfoErrors = Partial<Record<'fullName' | 'email' | 'phone' | 'password' | 'acceptTerms', string>>

export default function RegisterPage() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const user = useUser()
  const verifyEmail = params.get('xac-minh')
  const next = safeNext(params.get('tiep'))

  const [step, setStep] = useState<Step>(verifyEmail ? 'otp' : 'role')
  const [role, setRole] = useState<RegisterRole>(params.get('vai-tro') === 'chu-tro' ? 'Landlord' : 'Tenant')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState(verifyEmail ?? '')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [accept, setAccept] = useState(false)
  const [errors, setErrors] = useState<InfoErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const [sent, setSent] = useState<OtpSent | null>(null)
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState<string | null>(null)
  const [created, setCreated] = useState<User | null>(null)
  const resendIn = useCountdown(sent?.resendAvailableAt ?? null)
  // Mã OTP chỉ sống 60 giây (Otp.ValiditySeconds ở backend): đếm ngược theo expiresAt, hết hạn thì nhắc gửi lại
  const validIn = useCountdown(sent?.expiresAt ?? null)

  const social = useSocialAuth(next)

  // Đến từ trang đăng nhập (tài khoản chưa xác minh): gửi mã mới một lần
  const autoSent = useRef(false)
  useEffect(() => {
    if (!verifyEmail || autoSent.current) return
    autoSent.current = true
    resendRegisterOtp(verifyEmail).then((r) => setSent(r), (error: unknown) => setCodeError(error instanceof Error ? error.message : String(error)))
  }, [verifyEmail])

  // Đã đăng nhập mà mở trang đăng ký (không phải vừa kích hoạt xong): về trang của mình
  if (user && step !== 'done' && !social.finishing) return <Navigate to={next ?? homeFor(user)} replace />

  // Google/Facebook chưa có tài khoản: hỏi vai trò (chọn sẵn vai trò ở bước 1), số điện thoại, điều khoản
  if (social.pending)
    return (
      <AuthLayout title={t('auth.social.signupTitle')} scene={role === 'Landlord' ? 'landlord' : 'tenant'}>
        <SocialSignupForm social={social} initialRole={role} onRoleChange={setRole} />
      </AuthLayout>
    )

  const stepIndex = { role: 0, info: 1, otp: 2, done: 3 }[step]

  /** Sang bước khác: thẻ form đổi dáng, nội dung trượt theo hướng đi tới hay quay lại */
  function go(next: Step) {
    const order = { role: 0, info: 1, otp: 2, done: 3 }
    runCardTransition(order[next] < stepIndex ? 'back' : 'forward', () => flushSync(() => setStep(next)))
  }

  /** Sửa ô nào thì bỏ câu báo lỗi của ô đó */
  function edit(field: keyof InfoErrors, apply: () => void) {
    apply()
    if (errors[field]) setErrors(({ [field]: _removed, ...rest }) => rest)
  }

  function validateInfo(): InfoErrors {
    const found: InfoErrors = {}
    // Backend gộp các khoảng trắng liền nhau trước khi đếm độ dài (AuthValidator.CollapseSpaces)
    const name = collapseSpaces(fullName)
    if (!name) found.fullName = t('auth.errors.nameRequired')
    else if (name.length > 100) found.fullName = t('auth.errors.nameTooLong')
    if (!email.trim()) found.email = t('auth.errors.emailRequired')
    else if (!isEmail(email)) found.email = t('auth.errors.emailInvalid')
    if (!phone.trim()) {
      if (role === 'Landlord') found.phone = t('auth.errors.phoneRequiredLandlord')
    } else if (!normalizePhone(phone)) found.phone = t('auth.errors.phoneInvalid')
    if (!isStrongPassword(password)) found.password = t('auth.errors.passwordWeak')
    if (!accept) found.acceptTerms = t('auth.errors.acceptTerms')
    return found
  }

  async function submitInfo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const found = validateInfo()
    setErrors(found)
    setFormError(null)
    if (Object.keys(found).length) return shakeCard()
    setBusy(true)
    try {
      const result = await register({
        role,
        email: email.trim(),
        password,
        fullName: collapseSpaces(fullName),
        phone: phone.trim() ? normalizePhone(phone) : null,
        acceptTerms: accept,
      })
      setSent(result)
      setCode('')
      setCodeError(null)
      go('otp')
    } catch (error) {
      shakeCard()
      if (error instanceof ApiError && error.code === 'EMAIL_ALREADY_REGISTERED') setErrors({ email: error.message })
      else if (error instanceof ApiError && error.code === 'PHONE_ALREADY_REGISTERED') setErrors({ phone: error.message })
      else if (error instanceof ApiError && error.code === 'VALIDATION_FAILED' && Object.keys(error.fieldErrors).length) {
        // Backend kiểm tra kỹ hơn (ví dụ email có ký tự lạ): hiện câu tiếng Anh của backend dưới đúng ô
        const server: InfoErrors = {}
        for (const key of ['fullName', 'email', 'phone', 'password', 'acceptTerms'] as const) if (error.fieldErrors[key]) server[key] = error.fieldErrors[key][0]
        setErrors(server)
      } else setFormError(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  async function submitCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (code.length !== 6) {
      setCodeError(t('auth.errors.codeLength'))
      shakeCard()
      return
    }
    setBusy(true)
    setCodeError(null)
    try {
      const auth = await verifyRegisterOtp(email.trim(), code)
      runCardTransition('forward', () =>
        flushSync(() => {
          setCreated(auth.user)
          setStep('done')
          startSession(auth)
        }),
      )
    } catch (error) {
      shakeCard()
      setCodeError(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  async function resend() {
    setBusy(true)
    setCodeError(null)
    try {
      setSent(await resendRegisterOtp(email.trim()))
      setCode('')
    } catch (error) {
      setCodeError(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout title={t('auth.register.title')} scene={(created?.role ?? role) === 'Landlord' ? 'landlord' : 'tenant'}>
      {step !== 'done' && (
        <ol className={styles.steps} aria-label={t('auth.register.stepsLabel')}>
          {(['role', 'info', 'verify'] as const).map((key, i) => (
            <li
              key={key}
              className={`${styles.step} ${i < stepIndex ? styles.stepDone : i === stepIndex ? styles.stepOn : ''}`}
              aria-current={i === stepIndex ? 'step' : undefined}
            >
              {t(`auth.register.steps.${key}`)}
            </li>
          ))}
        </ol>
      )}

      {step === 'role' && (
        <div className={styles.form}>
          <div className={styles.head}>
            <h1 className={styles.h1}>{t('auth.register.roleTitle')}</h1>
            <p className={styles.sub}>{t('auth.register.roleSub')}</p>
          </div>
          <div className={styles.roles} role="radiogroup" aria-label={t('auth.register.roleTitle')}>
            {(['Tenant', 'Landlord'] as const).map((r) => (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={role === r}
                className={role === r ? `${styles.role} ${styles.roleOn}` : styles.role}
                onClick={() => setRole(r)}
              >
                <span className={styles.rolePhoto}>
                  <img src={SCENE_PHOTOS[r === 'Tenant' ? 'tenant' : 'landlord']} alt="" />
                  <span className={styles.roleCheck} aria-hidden="true">
                    <Icon name="check" size={14} strokeWidth={3} />
                  </span>
                </span>
                <span className={styles.roleTitle}>{t(`labels.role.${r}`)}</span>
                <span className={styles.roleText}>{t(`auth.register.roleText.${r}`)}</span>
              </button>
            ))}
          </div>
          <Button size="lg" className={styles.big} iconRight="arrow" onClick={() => go('info')} disabled={social.busy !== null}>
            {t('common.continue')}
          </Button>
          <SocialButtons social={social} />
          <p className={styles.alt}>
            {t('auth.register.hasAccount')} <Link to={next ? `${paths.login}?tiep=${encodeURIComponent(next)}` : paths.login}>{t('auth.login.title')}</Link>
          </p>
        </div>
      )}

      {step === 'info' && (
        <form className={styles.form} onSubmit={submitInfo} noValidate>
          <div className={styles.head}>
            <h1 className={styles.h1}>{t('auth.register.infoTitle')}</h1>
            <p className={styles.chosen}>
              {t('auth.register.as')} <b>{t(`labels.role.${role}`)}</b> ·{' '}
              <button type="button" className={styles.link} onClick={() => go('role')}>
                {t('auth.register.change')}
              </button>
            </p>
          </div>
          {formError && (
            <div className={`${styles.note} ${styles.bad}`} role="alert">
              <Icon name="info" size={16} strokeWidth={2.2} />
              {formError}
            </div>
          )}
          <TextField
            label={t('auth.fields.fullName')}
            icon="user"
            autoComplete="name"
            placeholder={t('auth.fields.fullNamePlaceholder')}
            value={fullName}
            maxLength={100}
            error={errors.fullName}
            onChange={(e) => edit('fullName', () => setFullName(e.target.value))}
            autoFocus
          />
          <div className={styles.two}>
            <TextField
              label={t('auth.fields.email')}
              icon="mail"
              type="email"
              autoComplete="email"
              placeholder="ten@email.com"
              value={email}
              error={errors.email}
              onChange={(e) => edit('email', () => setEmail(e.target.value))}
            />
            <TextField
              label={t('auth.fields.phone')}
              optional={role === 'Tenant'}
              icon="phone"
              type="tel"
              autoComplete="tel"
              placeholder="0901 234 567"
              value={phone}
              error={errors.phone}
              hint={role === 'Landlord' ? t('auth.register.phoneHintLandlord') : undefined}
              onChange={(e) => edit('phone', () => setPhone(e.target.value))}
            />
          </div>
          <PasswordField
            label={t('auth.fields.password')}
            autoComplete="new-password"
            placeholder={t('auth.fields.passwordPlaceholder')}
            value={password}
            error={errors.password}
            onChange={(e) => edit('password', () => setPassword(e.target.value))}
            showRules
          />
          <label className={styles.agree}>
            <input type="checkbox" checked={accept} onChange={(e) => edit('acceptTerms', () => setAccept(e.target.checked))} aria-invalid={errors.acceptTerms ? true : undefined} />
            <span>
              {t('auth.register.agree1')} <Link to="/dieu-khoan">{t('auth.terms')}</Link> {t('auth.register.agree2')} <Link to="/quyen-rieng-tu">{t('auth.privacyPolicy')}</Link>
            </span>
          </label>
          {errors.acceptTerms && <p className={styles.fieldError}>{errors.acceptTerms}</p>}
          <Button type="submit" size="lg" className={styles.big} loading={busy}>
            {busy ? t('auth.register.sending') : t('auth.register.sendCode')}
          </Button>
        </form>
      )}

      {step === 'otp' && (
        <form className={styles.form} onSubmit={submitCode} noValidate>
          <div className={styles.head}>
            <h1 className={styles.h1}>{t('auth.otp.title')}</h1>
            <p className={styles.sub}>
              {t('auth.otp.sentTo')} <b>{maskEmail(sent?.email ?? email)}</b>. {sent && (validIn > 0 ? t('auth.otp.validIn', { time: formatSeconds(validIn) }) : t('auth.otp.expired'))}
            </p>
          </div>
          <OtpField label={t('auth.otp.label')} value={code} onChange={setCode} error={codeError} autoFocus />
          <Button type="submit" size="lg" className={styles.big} loading={busy} disabled={code.length !== 6}>
            {busy ? t('auth.otp.verifying') : t('auth.otp.verify')}
          </Button>
          <div className={styles.resend}>
            {resendIn > 0 ? (
              <span>{t('auth.otp.resendIn', { time: formatSeconds(resendIn) })}</span>
            ) : (
              <button type="button" className={styles.link} onClick={resend} disabled={busy || sent?.sendsRemaining === 0}>
                {t('auth.otp.resend')}
              </button>
            )}
            {sent && <span>· {t('auth.otp.sendsLeft', { count: sent.sendsRemaining })}</span>}
          </div>
          {!verifyEmail && (
            <button type="button" className={styles.link} style={{ alignSelf: 'center' }} onClick={() => go('info')}>
              <Icon name="back" size={15} strokeWidth={2.2} /> {t('auth.otp.editInfo')}
            </button>
          )}
          {USE_MOCK && <p className={styles.small}>{t('auth.otp.demo')}</p>}
        </form>
      )}

      {step === 'done' && created && (
        <div className={`${styles.form} ${styles.center}`}>
          <SuccessMark />
          <div className={styles.head}>
            <h1 className={styles.h1}>{t('auth.done.title')}</h1>
            <p className={styles.sub}>{t('auth.done.sub', { name: created.fullName.split(' ').at(-1) })}</p>
          </div>
          {created.role === 'Landlord' ? (
            <Button to={paths.host.buildings} size="lg" className={styles.big} iconRight="arrow">
              {t('auth.done.landlordCta')}
            </Button>
          ) : (
            <Button to={next ?? paths.search} size="lg" className={styles.big} iconRight="arrow">
              {t('auth.done.tenantCta')}
            </Button>
          )}
          {created.role === 'Tenant' && <p className={styles.small}>{t('auth.done.tenantNote')}</p>}
        </div>
      )}
    </AuthLayout>
  )
}
