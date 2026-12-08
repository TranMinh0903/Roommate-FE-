import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { Profile, ProfileGender } from '@/types/auth'
import { getCampuses } from '@/api/catalog'
import { ApiError } from '@/api/client'
import { getProfile, updateProfile } from '@/api/users'
import { updateSessionUser, useUser } from '@/auth/session'
import { useAsync } from '@/hooks/useAsync'
import { formatDate } from '@/lib/format'
import { campusLabel } from '@/lib/labels'
import { formatPhone, normalizePhone } from '@/lib/validate'
import { SelectField, TextField } from '@/components/form/Field'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { toast } from '@/components/ui/toast'
import auth from '@/features/auth/Auth.module.css'
import { AvatarPicker } from './AvatarPicker'
import { EmailChangeDialog } from './EmailChangeDialog'
import styles from './Account.module.css'

// Sửa hồ sơ (FR-AUTH-06): họ tên, số điện thoại (bắt buộc với Chủ trọ, BR-02), giới tính, ngày sinh, trường đang học (Người thuê).
// PUT /api/users/me thay toàn bộ hồ sơ nên luôn gửi đủ các trường. Ảnh đại diện đổi riêng (AvatarPicker): tải lên xong lưu ngay
// bằng các giá trị đã lưu của hồ sơ, không gửi kèm những ô đang sửa dở.
// Email đổi riêng qua mã xác nhận (EmailChangeDialog).

const GENDERS: ProfileGender[] = ['Male', 'Female', 'Other']

type Draft = { fullName: string; phone: string; gender: ProfileGender | ''; dateOfBirth: string; campusId: string }
type Errors = Partial<Record<keyof Draft, string>>

function toDraft(p: Profile): Draft {
  return {
    fullName: p.fullName,
    phone: p.phone ? formatPhone(p.phone) : '',
    gender: p.gender ?? '',
    dateOfBirth: p.dateOfBirth ?? '',
    campusId: p.campus?.id ?? '',
  }
}

/** Hôm nay theo giờ máy, dạng yyyy-MM-dd (giới hạn của ô ngày sinh) */
function todayKey() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function ProfileForm() {
  const { t } = useTranslation()
  const user = useUser()!
  const tenant = user.role === 'Tenant'
  const loaded = useAsync(() => getProfile(), [user.id])
  const campuses = useAsync(() => (tenant ? getCampuses() : Promise.resolve([])), [tenant], 'campuses')
  // Bản mới nhất từ backend (sau khi lưu thì thay bằng bản backend trả về)
  const [saved, setSaved] = useState<Profile | null>(null)
  const profile = saved ?? loaded.data ?? null
  const [draft, setDraft] = useState<Draft | null>(null)
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [changingEmail, setChangingEmail] = useState(false)

  if (loaded.error && !profile)
    return (
      <div className={`${auth.note} ${auth.bad}`} role="alert">
        <Icon name="info" size={16} strokeWidth={2.2} />
        {loaded.error.message}{' '}
        <button type="button" className={auth.link} onClick={loaded.reload}>
          {t('common.retry')}
        </button>
      </div>
    )
  if (!profile) return <p className={styles.muted}>{t('common.loading')}</p>

  const value = draft ?? toDraft(profile)
  const dirty = JSON.stringify(value) !== JSON.stringify(toDraft(profile))

  function set<K extends keyof Draft>(key: K, v: Draft[K]) {
    setDraft({ ...value, [key]: v })
    if (errors[key]) setErrors(({ [key]: _removed, ...rest }) => rest)
  }

  function validate(): Errors {
    const found: Errors = {}
    const name = value.fullName.trim().replace(/\s+/g, ' ')
    if (!name) found.fullName = t('auth.errors.nameRequired')
    else if (name.length > 100) found.fullName = t('auth.errors.nameTooLong')
    if (!value.phone.trim()) {
      if (user.role === 'Landlord') found.phone = t('auth.errors.phoneRequiredLandlord')
    } else if (!normalizePhone(value.phone)) found.phone = t('auth.errors.phoneInvalid')
    if (value.dateOfBirth && (value.dateOfBirth > todayKey() || value.dateOfBirth < '1900-01-01')) found.dateOfBirth = t('account.dobInvalid')
    return found
  }

  async function saveAvatar(avatarUrl: string | null) {
    if (!profile) return
    const next = await updateProfile({
      fullName: profile.fullName,
      phone: profile.phone,
      avatarUrl,
      gender: profile.gender,
      dateOfBirth: profile.dateOfBirth,
      campusId: tenant ? (profile.campus?.id ?? null) : null,
    })
    setSaved(next)
    toast(t(avatarUrl ? 'account.avatar.saved' : 'account.avatar.removed'), { tone: 'success' })
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!profile) return
    const found = validate()
    setErrors(found)
    setFormError(null)
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      const next = await updateProfile({
        fullName: value.fullName.trim().replace(/\s+/g, ' '),
        phone: value.phone.trim() ? normalizePhone(value.phone) : null,
        avatarUrl: profile.avatarUrl,
        gender: value.gender || null,
        dateOfBirth: value.dateOfBirth || null,
        campusId: tenant ? value.campusId || null : null,
      })
      setSaved(next)
      setDraft(null)
      updateSessionUser({ fullName: next.fullName, phone: next.phone })
      toast(t('account.profileSaved'), { tone: 'success' })
    } catch (error) {
      if (error instanceof ApiError && error.code === 'PHONE_ALREADY_REGISTERED') setErrors({ phone: error.message })
      else if (error instanceof ApiError && error.code === 'VALIDATION_FAILED' && Object.keys(error.fieldErrors).length) {
        // Câu theo từng trường của backend là tiếng Anh: hiện dưới đúng ô
        const server: Errors = {}
        for (const key of ['fullName', 'phone', 'gender', 'dateOfBirth', 'campusId'] as const) if (error.fieldErrors[key]) server[key] = error.fieldErrors[key][0]
        setErrors(server)
        if (!Object.keys(server).length) setFormError(error.message)
      } else setFormError(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <form className={auth.form} onSubmit={submit} noValidate>
        <div className={auth.head}>
          <h2 id="profile-title" className={styles.h2}>
            {t('account.profile')}
          </h2>
          <p className={auth.sub}>{t('account.profileSub')}</p>
        </div>
        {formError && (
          <div className={`${auth.note} ${auth.bad}`} role="alert">
            <Icon name="info" size={16} strokeWidth={2.2} />
            {formError}
          </div>
        )}

        <AvatarPicker fullName={profile.fullName} url={profile.avatarUrl} onSave={saveAvatar} />

        <dl className={styles.facts}>
          <div className={styles.factRow}>
            <div>
              <dt>{t('auth.fields.email')}</dt>
              <dd>{user.email}</dd>
            </div>
            <Button size="sm" variant="outline" onClick={() => setChangingEmail(true)}>
              {t('account.email.change')}
            </Button>
          </div>
          <div>
            <dt>{t('account.role')}</dt>
            <dd>
              {t(`labels.role.${user.role}`)} · {t('account.joined', { date: formatDate(profile.createdAt) })}
            </dd>
          </div>
        </dl>

        <TextField
          label={t('auth.fields.fullName')}
          icon="user"
          autoComplete="name"
          value={value.fullName}
          maxLength={120}
          error={errors.fullName}
          onChange={(e) => set('fullName', e.target.value)}
        />
        <TextField
          label={t('auth.fields.phone')}
          optional={tenant}
          icon="phone"
          type="tel"
          autoComplete="tel"
          placeholder="0901 234 567"
          value={value.phone}
          error={errors.phone}
          hint={tenant ? undefined : t('auth.register.phoneHintLandlord')}
          onChange={(e) => set('phone', e.target.value)}
        />
        <div className={auth.two}>
          <SelectField label={t('account.gender')} optional icon="users" value={value.gender} error={errors.gender} onChange={(e) => set('gender', e.target.value as Draft['gender'])}>
            <option value="">{t('account.genderUnset')}</option>
            {GENDERS.map((g) => (
              <option key={g} value={g}>
                {t(`account.genders.${g}`)}
              </option>
            ))}
          </SelectField>
          <TextField
            label={t('account.dateOfBirth')}
            optional
            icon="cal"
            type="date"
            min="1900-01-01"
            max={todayKey()}
            value={value.dateOfBirth}
            error={errors.dateOfBirth}
            onChange={(e) => set('dateOfBirth', e.target.value)}
          />
        </div>
        {tenant && (
          <SelectField
            label={t('account.campus')}
            optional
            icon="home"
            value={value.campusId}
            error={errors.campusId}
            onChange={(e) => set('campusId', e.target.value)}
          >
            <option value="">{t('account.campusUnset')}</option>
            {/* Trường đang chọn đã bị ẩn khỏi danh sách: vẫn hiện để không mất khi lưu */}
            {profile.campus && !campuses.data?.some((c) => c.id === profile.campus!.id) && <option value={profile.campus.id}>{campusLabel(profile.campus)}</option>}
            {campuses.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {campusLabel(c)}
              </option>
            ))}
          </SelectField>
        )}
        <Button type="submit" size="lg" className={auth.big} loading={busy} disabled={!dirty}>
          {busy ? t('common.saving') : t('account.saveProfile')}
        </Button>
        {user.role === 'Landlord' && <p className={styles.muted}>{t('account.payoutSoon')}</p>}
      </form>

      <EmailChangeDialog open={changingEmail} currentEmail={user.email} onClose={() => setChangingEmail(false)} />
    </>
  )
}
