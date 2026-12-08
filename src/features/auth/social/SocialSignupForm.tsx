import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { RegisterRole } from '@/types/auth'
import { ApiError } from '@/api/client'
import { normalizePhone } from '@/lib/validate'
import { shakeCard } from '@/lib/viewTransition'
import { Link } from '@/components/nav/AppLink'
import { TextField } from '@/components/form/Field'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { SCENE_PHOTOS } from '../scenes'
import { initial } from './initial'
import { ProviderMark } from './ProviderMark'
import type { SocialAuth } from './useSocialAuth'
import authStyles from '../Auth.module.css'
import styles from './Social.module.css'

type SignupErrors = Partial<Record<'role' | 'phone' | 'acceptTerms', string>>

type SocialSignupFormProps = {
  social: SocialAuth
  /** Vai trò đã chọn ở bước 1 trang Đăng ký; từ trang Đăng nhập thì chưa chọn */
  initialRole?: RegisterRole | null
  /** Đổi ảnh bên trái theo vai trò đang chọn */
  onRoleChange?: (role: RegisterRole) => void
}

// Lần đầu đăng nhập bằng Google/Facebook mà chưa có tài khoản (backend trả REGISTRATION_REQUIRED): hỏi những gì đăng ký thường hỏi
// mà Google/Facebook không có: vai trò (không đổi được về sau), số điện thoại (bắt buộc với Chủ trọ), đồng ý điều khoản (BR-01, BR-02).
// Tên và email lấy từ Google/Facebook, email đã được họ xác minh nên không cần mã OTP.
export function SocialSignupForm({ social, initialRole = null, onRoleChange }: SocialSignupFormProps) {
  const { t } = useTranslation()
  const pending = social.pending!
  const provider = pending.provider
  const profile = pending.profile
  const [role, setRole] = useState<RegisterRole | null>(initialRole)
  const [phone, setPhone] = useState('')
  const [accept, setAccept] = useState(false)
  const [errors, setErrors] = useState<SignupErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function edit(field: keyof SignupErrors, apply: () => void) {
    apply()
    if (errors[field]) setErrors(({ [field]: _removed, ...rest }) => rest)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // Cùng quy tắc với AuthService.CreateExternalUserAsync
    const found: SignupErrors = {}
    if (!role) found.role = t('auth.social.roleRequired')
    if (!phone.trim()) {
      if (role === 'Landlord') found.phone = t('auth.errors.phoneRequiredLandlord')
    } else if (!normalizePhone(phone)) found.phone = t('auth.errors.phoneInvalid')
    if (!accept) found.acceptTerms = t('auth.errors.acceptTerms')
    setErrors(found)
    setFormError(null)
    if (Object.keys(found).length || !role) return shakeCard()

    setBusy(true)
    try {
      await social.complete({ role, phone: phone.trim() ? normalizePhone(phone) : null, acceptTerms: accept })
    } catch (error) {
      setBusy(false)
      shakeCard()
      if (error instanceof ApiError && error.code === 'PHONE_ALREADY_REGISTERED') setErrors({ phone: error.message })
      else if (error instanceof ApiError && (error.code === 'VALIDATION_FAILED' || error.code === 'REGISTRATION_REQUIRED') && Object.keys(error.fieldErrors).length) {
        // Backend kiểm tra kỹ hơn: hiện câu tiếng Anh của backend dưới đúng ô
        const server: SignupErrors = {}
        for (const key of ['role', 'phone', 'acceptTerms'] as const) if (error.fieldErrors[key]) server[key] = error.fieldErrors[key][0]
        setErrors(server)
      } else setFormError(error instanceof Error ? error.message : String(error))
    }
  }

  return (
    <form className={authStyles.form} onSubmit={submit} noValidate>
      <div className={authStyles.head}>
        <h1 className={authStyles.h1}>{t('auth.social.signupTitle')}</h1>
        <p className={authStyles.sub}>{t('auth.social.signupSub', { provider })}</p>
      </div>

      <div className={styles.who}>
        <span className={styles.avatar} aria-hidden="true">
          {profile?.picture ? <img src={profile.picture} alt="" referrerPolicy="no-referrer" /> : initial(profile?.name || provider)}
          <span className={styles.avatarMark}>
            <ProviderMark provider={provider} size={14} />
          </span>
        </span>
        <span className={styles.whoText}>
          <span className={styles.whoName}>{profile?.name || t('auth.social.accountOf', { provider })}</span>
          {profile?.email && <span className={styles.whoEmail}>{profile.email}</span>}
        </span>
      </div>

      {formError && (
        <div className={`${authStyles.note} ${authStyles.bad}`} role="alert">
          <Icon name="info" size={16} strokeWidth={2.2} />
          {formError}
        </div>
      )}

      <div className={authStyles.roles} role="radiogroup" aria-label={t('auth.register.roleTitle')} aria-invalid={errors.role ? true : undefined}>
        {(['Tenant', 'Landlord'] as const).map((r) => (
          <button
            key={r}
            type="button"
            role="radio"
            aria-checked={role === r}
            className={role === r ? `${authStyles.role} ${authStyles.roleOn}` : authStyles.role}
            onClick={() =>
              edit('role', () => {
                setRole(r)
                onRoleChange?.(r)
                // Đổi vai trò thì câu "Chủ trọ cần số điện thoại" không còn đúng
                if (r === 'Tenant' && errors.phone && !phone.trim()) setErrors(({ phone: _p, ...rest }) => rest)
              })
            }
          >
            <span className={authStyles.rolePhoto}>
              <img src={SCENE_PHOTOS[r === 'Tenant' ? 'tenant' : 'landlord']} alt="" />
              <span className={authStyles.roleCheck} aria-hidden="true">
                <Icon name="check" size={14} strokeWidth={3} />
              </span>
            </span>
            <span className={authStyles.roleTitle}>{t(`labels.role.${r}`)}</span>
            <span className={authStyles.roleText}>{t(`auth.register.roleText.${r}`)}</span>
          </button>
        ))}
      </div>
      {errors.role ? <p className={authStyles.fieldError}>{errors.role}</p> : <p className={authStyles.small}>{t('auth.register.roleSub')}</p>}

      <TextField
        label={t('auth.fields.phone')}
        optional={role !== 'Landlord'}
        icon="phone"
        type="tel"
        autoComplete="tel"
        placeholder="0901 234 567"
        value={phone}
        error={errors.phone}
        hint={role === 'Landlord' ? t('auth.register.phoneHintLandlord') : undefined}
        onChange={(e) => edit('phone', () => setPhone(e.target.value))}
      />

      <label className={authStyles.agree}>
        <input
          type="checkbox"
          checked={accept}
          onChange={(e) => edit('acceptTerms', () => setAccept(e.target.checked))}
          aria-invalid={errors.acceptTerms ? true : undefined}
        />
        <span>
          {t('auth.register.agree1')} <Link to="/dieu-khoan">{t('auth.terms')}</Link> {t('auth.register.agree2')}{' '}
          <Link to="/quyen-rieng-tu">{t('auth.privacyPolicy')}</Link>
        </span>
      </label>
      {errors.acceptTerms && <p className={authStyles.fieldError}>{errors.acceptTerms}</p>}

      <Button type="submit" size="lg" className={authStyles.big} loading={busy}>
        {busy ? t('auth.social.creating') : t('auth.social.create')}
      </Button>
      <p className={authStyles.small}>{t('auth.social.noPassword', { provider })}</p>
      <button type="button" className={authStyles.link} style={{ alignSelf: 'center' }} onClick={social.cancel} disabled={busy}>
        <Icon name="back" size={15} strokeWidth={2.2} /> {t('auth.social.useOther')}
      </button>
    </form>
  )
}
