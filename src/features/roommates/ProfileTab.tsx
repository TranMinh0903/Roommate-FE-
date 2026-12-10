import { useMemo, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { Profile } from '@/types/auth'
import type { GuestFrequency, MyRoommateProfile, PreferredGender, RoommateProfileInput, SleepSchedule } from '@/types/roommate'
import { paths } from '@/routes'
import { ApiError } from '@/api/client'
import { getCampuses, getProvinces, getWards } from '@/api/catalog'
import { saveRoommateProfile, setRoommateProfileActive } from '@/api/roommates'
import { getSavedRooms } from '@/api/saved'
import { useUser } from '@/auth/session'
import { useAsync } from '@/hooks/useAsync'
import { campusLabel } from '@/lib/labels'
import { formatDate, formatVnd } from '@/lib/format'
import { containsContactInfo } from '@/lib/listing'
import { GUEST_FREQUENCIES, guestLabel, isAccountReady, PREFERRED_GENDERS, preferredGenderLabel, SLEEP_SCHEDULES, sleepLabel, toastProfileIncomplete } from '@/lib/roommate'
import { ROOMMATE } from '@/lib/rules'
import { Link } from '@/components/nav/AppLink'
import { SelectField, TextField } from '@/components/form/Field'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Pill, Segmented } from '@/components/ui/Pill'
import { toast } from '@/components/ui/toast'
import styles from './ProfileTab.module.css'

type Draft = {
  campusId: string
  provinceCode: string
  wardIds: number[]
  /** Chỉ chữ số, ví dụ "2500000" */
  budgetMin: string
  budgetMax: string
  moveInDate: string
  preferredGender: PreferredGender
  sleepSchedule: SleepSchedule
  cleanliness: number
  noiseTolerance: number
  smokes: boolean
  hasPet: boolean
  acceptsPet: boolean
  guestFrequency: GuestFrequency
  bio: string
  /** '' chưa có phòng; id tin phòng; TENANCY: giữ lượt thuê đang gắn (gắn ở app) */
  attach: string
}

type Field = 'area' | 'campusId' | 'budgetMin' | 'budgetMax' | 'moveInDate' | 'bio' | 'attach' | 'form'
type Errors = Partial<Record<Field, string>>

const TENANCY = 'tenancy'
/** Tỉnh mặc định khi chưa chọn trường: TP.HCM (các trường mẫu đều ở đây) */
const DEFAULT_PROVINCE = '79'

/** Hôm nay theo giờ Việt Nam, dạng "2026-12-08" (ngày dọn vào không được trước ngày này) */
function todayVn(): string {
  return new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10)
}

function toDraft(p: MyRoommateProfile | null, account: Profile | null): Draft {
  if (!p)
    return {
      campusId: account?.campus?.id ?? '',
      provinceCode: '',
      wardIds: [],
      budgetMin: '',
      budgetMax: '',
      moveInDate: '',
      preferredGender: 'Any',
      sleepSchedule: 'Normal',
      cleanliness: 3,
      noiseTolerance: 3,
      smokes: false,
      hasPet: false,
      acceptsPet: true,
      guestFrequency: 'Sometimes',
      bio: '',
      attach: '',
    }
  return {
    campusId: p.campus?.id ?? '',
    provinceCode: p.provinceCode,
    wardIds: p.preferredWards.map((w) => w.id),
    budgetMin: String(p.budgetMin),
    budgetMax: String(p.budgetMax),
    moveInDate: p.moveInDate,
    preferredGender: p.preferredGender,
    sleepSchedule: p.sleepSchedule,
    cleanliness: p.cleanliness,
    noiseTolerance: p.noiseTolerance,
    smokes: p.smokes,
    hasPet: p.hasPet,
    acceptsPet: p.acceptsPet,
    guestFrequency: p.guestFrequency,
    bio: p.bio ?? '',
    attach: p.roomId ?? (p.tenancyId ? TENANCY : ''),
  }
}

/** "2500000" → "2.500.000" khi gõ */
function groupDigits(digits: string): string {
  return digits ? Number(digits).toLocaleString('vi-VN') : ''
}

/** Không bỏ dấu tiếng Việt để tìm xã/phường gõ không dấu vẫn ra */
function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
}

type ProfileTabProps = {
  mine: MyRoommateProfile | null
  account: Profile | null
  onSaved: (profile: MyRoommateProfile) => void
  /** Backend báo thiếu ảnh hoặc giới tính (PROFILE_INCOMPLETE): tải lại hồ sơ người dùng để hiện màn thiếu thông tin */
  onIncomplete: () => void
}

// Hồ sơ ở ghép của mình (FR-RM-01, FR-RM-02, FR-RM-06): tạo hoặc sửa bằng cùng một form; bật/tắt hồ sơ; gắn tin phòng đã có.
// Kiểm tra giống RoommateValidator (BR-40): ngân sách 500.000 - 20.000.000 đ, trường hoặc ít nhất một xã/phường (tối đa 5, cùng tỉnh),
// ngày dọn vào không trước hôm nay, giới thiệu tối đa 1.000 ký tự. Lưu lại hồ sơ làm mới mốc 60 ngày tự tắt (BR-41).
export function ProfileTab({ mine, account, onSaved, onIncomplete }: ProfileTabProps) {
  const { t } = useTranslation()
  const user = useUser()
  const [value, setValue] = useState<Draft>(() => toDraft(mine, account))
  const [errors, setErrors] = useState<Errors>({})
  const [busy, setBusy] = useState(false)
  const [toggling, setToggling] = useState(false)
  const [wardQuery, setWardQuery] = useState('')

  const campuses = useAsync(() => getCampuses(), [], 'campuses')
  const provinces = useAsync(() => getProvinces(), [], 'provinces')
  const savedRooms = useAsync(() => getSavedRooms(), [user?.id])

  const campus = campuses.data?.find((c) => c.id === value.campusId) ?? null
  // Tỉnh của trường (CampusResponse chỉ có tên tỉnh): dò theo tên trong danh sách tỉnh
  const campusProvince = campus ? (provinces.data?.find((p) => p.name === campus.provinceName)?.code ?? null) : null
  const provinceCode = value.provinceCode || campusProvince || DEFAULT_PROVINCE
  const wards = useAsync(() => getWards(provinceCode), [provinceCode], 'wards')

  const wardOptions = useMemo(() => {
    const needle = fold(wardQuery.trim())
    const all = wards.data ?? []
    return needle ? all.filter((w) => fold(w.name).includes(needle)) : all
  }, [wards.data, wardQuery])

  // Tin đã lưu còn hiển thị (FR-RM-06 chỉ gắn được tin đang hiển thị); tin đang gắn mà không còn trong danh sách vẫn giữ một dòng
  const roomOptions = (savedRooms.data ?? []).filter((s) => s.isAvailable)
  const attachedMissing = Boolean(mine?.roomId && value.attach === mine.roomId && !roomOptions.some((s) => s.room.id === mine.roomId))

  function set<K extends keyof Draft>(key: K, next: Draft[K]) {
    setValue((v) => ({ ...v, [key]: next }))
  }

  function chooseCampus(id: string) {
    const next = campuses.data?.find((c) => c.id === id)
    const code = next ? (provinces.data?.find((p) => p.name === next.provinceName)?.code ?? null) : null
    // Trường ở tỉnh khác: đổi tỉnh theo trường và bỏ các xã/phường đã chọn (BR-42c: cùng một tỉnh)
    setValue((v) => (code && code !== (v.provinceCode || provinceCode) ? { ...v, campusId: id, provinceCode: code, wardIds: [] } : { ...v, campusId: id }))
    setErrors((e) => ({ ...e, campusId: undefined, area: undefined }))
  }

  function chooseProvince(code: string) {
    setValue((v) => ({ ...v, provinceCode: code, wardIds: [], campusId: campusProvince && campusProvince !== code ? '' : v.campusId }))
    setWardQuery('')
  }

  function toggleWard(id: number) {
    setValue((v) => ({ ...v, wardIds: v.wardIds.includes(id) ? v.wardIds.filter((w) => w !== id) : [...v.wardIds, id] }))
    setErrors((e) => ({ ...e, area: undefined }))
  }

  function check(): Errors {
    const found: Errors = {}
    if (!value.campusId && value.wardIds.length === 0) found.area = t('roommates.form.errors.area')
    else if (value.wardIds.length > ROOMMATE.wardsMax) found.area = t('roommates.form.errors.wardsMax', { max: ROOMMATE.wardsMax })
    const min = value.budgetMin ? Number(value.budgetMin) : NaN
    const max = value.budgetMax ? Number(value.budgetMax) : NaN
    const range = t('roommates.form.errors.budgetRange', { min: formatVnd(ROOMMATE.budgetMin), max: formatVnd(ROOMMATE.budgetMax) })
    if (!(min >= ROOMMATE.budgetMin && min <= ROOMMATE.budgetMax)) found.budgetMin = range
    if (!(max >= ROOMMATE.budgetMin && max <= ROOMMATE.budgetMax)) found.budgetMax = range
    else if (min > max) found.budgetMax = t('roommates.form.errors.budgetOrder')
    if (!value.moveInDate) found.moveInDate = t('roommates.form.errors.moveInRequired')
    else if (value.moveInDate < todayVn()) found.moveInDate = t('roommates.form.errors.moveInPast')
    if (value.bio.trim().length > ROOMMATE.bioMax) found.bio = t('roommates.form.errors.bio', { max: ROOMMATE.bioMax })
    // BR-41: giới thiệu hiện cho người khác trước khi chấp nhận lời mời, không ghi cách liên lạc riêng
    else if (containsContactInfo(value.bio)) found.bio = t('roommates.form.errors.bioContact')
    return found
  }

  /** Lỗi theo trường của backend (câu tiếng Anh) thành câu theo ngôn ngữ đang chọn */
  function serverErrors(error: ApiError): Errors {
    const f = error.fieldErrors
    const found: Errors = {}
    if (f.preferredWardIds) found.area = t('roommates.form.errors.wardsServer')
    if (f.campusId) found.campusId = t('roommates.form.errors.campusServer')
    if (f.budgetMin) found.budgetMin = t('roommates.form.errors.budgetRange', { min: formatVnd(ROOMMATE.budgetMin), max: formatVnd(ROOMMATE.budgetMax) })
    if (f.budgetMax) found.budgetMax = t('roommates.form.errors.budgetOrder')
    if (f.moveInDate) found.moveInDate = t('roommates.form.errors.moveInPast')
    if (f.bio)
      found.bio =
        value.bio.trim().length > ROOMMATE.bioMax ? t('roommates.form.errors.bio', { max: ROOMMATE.bioMax }) : t('roommates.form.errors.bioContact')
    if (f.roomId || f.tenancyId) found.attach = t('roommates.form.errors.attach')
    if (Object.keys(found).length === 0) found.form = error.message
    return found
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const found = check()
    setErrors(found)
    if (Object.keys(found).length) {
      document.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"]')?.focus()
      return
    }
    const input: RoommateProfileInput = {
      campusId: value.campusId || null,
      preferredWardIds: value.wardIds,
      budgetMin: Number(value.budgetMin),
      budgetMax: Number(value.budgetMax),
      moveInDate: value.moveInDate,
      preferredGender: value.preferredGender,
      sleepSchedule: value.sleepSchedule,
      cleanliness: value.cleanliness,
      noiseTolerance: value.noiseTolerance,
      smokes: value.smokes,
      hasPet: value.hasPet,
      acceptsPet: value.acceptsPet,
      guestFrequency: value.guestFrequency,
      bio: value.bio.trim() || null,
      roomId: value.attach && value.attach !== TENANCY ? value.attach : null,
      tenancyId: value.attach === TENANCY ? (mine?.tenancyId ?? null) : null,
    }
    setBusy(true)
    try {
      const saved = await saveRoommateProfile(input)
      toast(t(mine ? 'roommates.form.saved' : 'roommates.form.created'), { tone: 'success' })
      onSaved(saved)
    } catch (e) {
      if (e instanceof ApiError && e.code === 'PROFILE_INCOMPLETE') {
        toastProfileIncomplete()
        onIncomplete()
      } else if (e instanceof ApiError && e.code === 'VALIDATION_FAILED') setErrors(serverErrors(e))
      else setErrors({ form: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(false)
    }
  }

  async function toggleActive() {
    if (!mine) return
    setToggling(true)
    try {
      const next = await setRoommateProfileActive(!mine.isActive)
      toast(t(next.isActive ? 'roommates.status.turnedOn' : 'roommates.status.turnedOff'), { tone: 'success' })
      onSaved(next)
    } catch (e) {
      if (e instanceof ApiError && e.code === 'PROFILE_INCOMPLETE') {
        toastProfileIncomplete()
        onIncomplete()
      } else toast(e instanceof Error ? e.message : String(e), { tone: 'error' })
    } finally {
      setToggling(false)
    }
  }

  const offOn = mine ? new Date(Date.parse(mine.updatedAt) + ROOMMATE.deactivateDays * 86_400_000).toISOString() : null
  const bioLength = value.bio.trim().length
  const scale = (key: 'cleanliness' | 'noiseTolerance') => (
    <div className={styles.scaleWrap}>
      <div className={styles.scale} role="radiogroup" aria-label={t(`roommates.form.${key}`)}>
        {Array.from({ length: ROOMMATE.scaleMax - ROOMMATE.scaleMin + 1 }, (_, i) => i + ROOMMATE.scaleMin).map((n) => (
          <button key={n} type="button" role="radio" aria-checked={value[key] === n} className={value[key] === n ? `${styles.step} ${styles.stepOn}` : styles.step} onClick={() => set(key, n)}>
            {n}
          </button>
        ))}
      </div>
      <div className={styles.scaleEnds} aria-hidden="true">
        <span>{t(`roommates.form.${key}Low`)}</span>
        <span>{t(`roommates.form.${key}High`)}</span>
      </div>
    </div>
  )
  const yesNo = (key: 'smokes' | 'hasPet' | 'acceptsPet', label: string) => (
    <div className={styles.inline}>
      <span className={styles.inlineLabel}>{label}</span>
      <Segmented
        label={label}
        value={value[key] ? 'yes' : 'no'}
        onChange={(v) => set(key, v === 'yes')}
        options={[
          { value: 'no', label: t('roommates.form.no') },
          { value: 'yes', label: t('roommates.form.yes') },
        ]}
      />
    </div>
  )

  return (
    <div className={styles.wrap}>
      {mine && (
        <section className={`glass ${styles.status}`} aria-labelledby="rm-status">
          <div className={styles.statusText}>
            <h2 id="rm-status" className={styles.h2}>
              {mine.isSuspended ? t('roommates.status.suspended') : mine.isActive ? t('roommates.status.on') : t('roommates.status.off')}
            </h2>
            <p>
              {mine.isSuspended
                ? t('roommates.status.suspendedText')
                : mine.isActive
                  ? t('roommates.status.onText', { date: formatDate(offOn!), days: ROOMMATE.deactivateDays })
                  : mine.deactivatedAt
                    ? t('roommates.status.offSince', { date: formatDate(mine.deactivatedAt) })
                    : t('roommates.status.offText')}
            </p>
            {account && !isAccountReady(account) && (
              <p className={styles.warn}>
                <Icon name="info" size={15} strokeWidth={2.2} />
                <span>
                  {t('roommates.gate.toast')}{' '}
                  <Link to={paths.changePassword}>{t('roommates.gate.cta')}</Link>
                </span>
              </p>
            )}
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={mine.isActive}
            aria-label={t('roommates.status.toggle')}
            className={mine.isActive ? `${styles.switch} ${styles.switchOn}` : styles.switch}
            onClick={toggleActive}
            disabled={toggling}
          >
            <span />
          </button>
        </section>
      )}

      <form className={`glass ${styles.form}`} onSubmit={submit} noValidate aria-labelledby="rm-form-title">
        <div className={styles.formHead}>
          <h2 id="rm-form-title" className={styles.h2}>
            {mine ? t('roommates.form.editTitle') : t('roommates.form.createTitle')}
          </h2>
          <p className={styles.sub}>{t('roommates.form.sub')}</p>
        </div>

        {errors.form && (
          <p className={styles.formError} role="alert">
            <Icon name="info" size={16} strokeWidth={2.2} />
            {errors.form}
          </p>
        )}

        {/* ---- Khu vực ---- */}
        <fieldset className={styles.section}>
          <legend className={styles.legend}>
            <Icon name="pin" size={16} />
            {t('roommates.form.areaTitle')}
          </legend>
          <p className={styles.hint}>{t('roommates.form.areaHint', { max: ROOMMATE.wardsMax })}</p>
          <div className={styles.grid2}>
            <SelectField label={t('roommates.form.campus')} icon="cap" optional value={value.campusId} error={errors.campusId} onChange={(e) => chooseCampus(e.target.value)}>
              <option value="">{t('roommates.form.noCampus')}</option>
              {(campuses.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {campusLabel(c)}
                </option>
              ))}
            </SelectField>
            <SelectField label={t('roommates.form.province')} icon="map" value={provinceCode} onChange={(e) => chooseProvince(e.target.value)}>
              {(provinces.data ?? []).map((p) => (
                <option key={p.code} value={p.code}>
                  {p.name}
                </option>
              ))}
            </SelectField>
          </div>

          <div className={styles.wards} data-invalid={errors.area ? 'true' : undefined} tabIndex={errors.area ? -1 : undefined}>
            <div className={styles.wardsHead}>
              <span className={styles.inlineLabel}>{t('roommates.form.wards')}</span>
              <span className={styles.count}>
                {value.wardIds.length}/{ROOMMATE.wardsMax}
              </span>
            </div>
            {value.wardIds.length > 0 && (
              <div className={styles.chosen}>
                {value.wardIds.map((id) => {
                  const ward = wards.data?.find((w) => w.id === id) ?? mine?.preferredWards.find((w) => w.id === id)
                  return (
                    <button key={id} type="button" className={styles.chip} onClick={() => toggleWard(id)} aria-label={t('roommates.form.removeWard', { name: ward?.name ?? id })}>
                      {ward?.name ?? id}
                      <Icon name="x" size={13} strokeWidth={2.6} />
                    </button>
                  )
                })}
              </div>
            )}
            <TextField label={t('roommates.form.findWard')} icon="search" value={wardQuery} placeholder={t('roommates.form.findWardPlaceholder')} onChange={(e) => setWardQuery(e.target.value)} />
            <div className={styles.wardList} role="group" aria-label={t('roommates.form.wards')}>
              {wards.error ? (
                <span className={styles.hint}>{wards.error.message}</span>
              ) : !wards.data ? (
                <span className={styles.hint}>{t('common.loading')}</span>
              ) : wardOptions.length === 0 ? (
                <span className={styles.hint}>{t('roommates.form.noWard')}</span>
              ) : (
                wardOptions.map((w) => {
                  const on = value.wardIds.includes(w.id)
                  return (
                    <Pill key={w.id} on={on} disabled={!on && value.wardIds.length >= ROOMMATE.wardsMax} onClick={() => toggleWard(w.id)}>
                      {w.name}
                    </Pill>
                  )
                })
              )}
            </div>
            {errors.area && (
              <span className={styles.error} role="alert">
                {errors.area}
              </span>
            )}
          </div>
        </fieldset>

        {/* ---- Ngân sách, ngày dọn vào ---- */}
        <fieldset className={styles.section}>
          <legend className={styles.legend}>
            <Icon name="home" size={16} />
            {t('roommates.form.budgetTitle')}
          </legend>
          <div className={styles.grid3}>
            <TextField
              label={t('roommates.form.budgetMin')}
              inputMode="numeric"
              value={groupDigits(value.budgetMin)}
              placeholder="1.500.000"
              error={errors.budgetMin}
              end={<span className={styles.unit}>đ</span>}
              onChange={(e) => set('budgetMin', e.target.value.replace(/\D/g, '').slice(0, 9))}
            />
            <TextField
              label={t('roommates.form.budgetMax')}
              inputMode="numeric"
              value={groupDigits(value.budgetMax)}
              placeholder="3.000.000"
              error={errors.budgetMax}
              end={<span className={styles.unit}>đ</span>}
              onChange={(e) => set('budgetMax', e.target.value.replace(/\D/g, '').slice(0, 9))}
            />
            <TextField label={t('roommates.form.moveInDate')} type="date" min={todayVn()} value={value.moveInDate} error={errors.moveInDate} onChange={(e) => set('moveInDate', e.target.value)} />
          </div>
          <p className={styles.hint}>{t('roommates.form.budgetHint', { min: formatVnd(ROOMMATE.budgetMin), max: formatVnd(ROOMMATE.budgetMax) })}</p>
        </fieldset>

        {/* ---- Bạn ở ghép mong muốn, thói quen ---- */}
        <fieldset className={styles.section}>
          <legend className={styles.legend}>
            <Icon name="users" size={16} />
            {t('roommates.form.habitsTitle')}
          </legend>
          <p className={styles.hint}>{t('roommates.form.habitsHint')}</p>
          <div className={styles.inline}>
            <span className={styles.inlineLabel}>{t('roommates.form.preferredGender')}</span>
            <Segmented label={t('roommates.form.preferredGender')} value={value.preferredGender} onChange={(v) => set('preferredGender', v)} options={PREFERRED_GENDERS.map((g) => ({ value: g, label: preferredGenderLabel(g) }))} />
          </div>
          <div className={styles.inline}>
            <span className={styles.inlineLabel}>{t('roommates.form.sleepSchedule')}</span>
            <Segmented label={t('roommates.form.sleepSchedule')} value={value.sleepSchedule} onChange={(v) => set('sleepSchedule', v)} options={SLEEP_SCHEDULES.map((s) => ({ value: s, label: sleepLabel(s) }))} />
          </div>
          <div className={styles.inline}>
            <span className={styles.inlineLabel}>{t('roommates.form.guestFrequency')}</span>
            <Segmented label={t('roommates.form.guestFrequency')} value={value.guestFrequency} onChange={(v) => set('guestFrequency', v)} options={GUEST_FREQUENCIES.map((g) => ({ value: g, label: guestLabel(g) }))} />
          </div>
          <div className={styles.inline}>
            <span className={styles.inlineLabel}>{t('roommates.form.cleanliness')}</span>
            {scale('cleanliness')}
          </div>
          <div className={styles.inline}>
            <span className={styles.inlineLabel}>{t('roommates.form.noiseTolerance')}</span>
            {scale('noiseTolerance')}
          </div>
          {yesNo('smokes', t('roommates.form.smokes'))}
          {yesNo('hasPet', t('roommates.form.hasPet'))}
          {yesNo('acceptsPet', t('roommates.form.acceptsPet'))}
        </fieldset>

        {/* ---- Đã có phòng, giới thiệu ---- */}
        <fieldset className={styles.section}>
          <legend className={styles.legend}>
            <Icon name="user" size={16} />
            {t('roommates.form.aboutTitle')}
          </legend>
          <SelectField
            label={t('roommates.form.attach')}
            icon="home"
            optional
            value={value.attach}
            error={errors.attach}
            hint={t('roommates.form.attachHint')}
            onChange={(e) => set('attach', e.target.value)}
          >
            <option value="">{t('roommates.form.noRoom')}</option>
            {mine?.tenancyId && <option value={TENANCY}>{t('roommates.form.tenancy')}</option>}
            {attachedMissing && <option value={mine!.roomId!}>{t('roommates.form.attachedRoom')}</option>}
            {roomOptions.map((s) => (
              <option key={s.room.id} value={s.room.id}>
                {s.room.title} · {formatVnd(s.room.monthlyRent)}
              </option>
            ))}
          </SelectField>
          {roomOptions.length === 0 && savedRooms.data && (
            <p className={styles.hint}>
              {t('roommates.form.noSaved')}{' '}
              <Button size="sm" variant="ghost" to={paths.search} iconRight="arrow">
                {t('roommates.form.findRooms')}
              </Button>
            </p>
          )}
          <label className={styles.bioField}>
            <span className={styles.inlineLabel}>
              {t('roommates.form.bio')} <span className={styles.optional}>{t('form.optional')}</span>
            </span>
            <textarea
              className={styles.textarea}
              rows={4}
              value={value.bio}
              placeholder={t('roommates.form.bioPlaceholder')}
              aria-invalid={errors.bio ? true : undefined}
              onChange={(e) => set('bio', e.target.value)}
            />
            <span className={bioLength > ROOMMATE.bioMax ? `${styles.counter} ${styles.over}` : styles.counter}>
              {bioLength}/{ROOMMATE.bioMax}
            </span>
            {errors.bio && (
              <span className={styles.error} role="alert">
                {errors.bio}
              </span>
            )}
          </label>
        </fieldset>

        <p className={styles.privacy}>
          <Icon name="shield" size={16} />
          {t('roommates.privacy')}
        </p>

        <div className={styles.submit}>
          <Button type="submit" size="lg" loading={busy}>
            {busy ? t('common.saving') : mine ? t('roommates.form.save') : t('roommates.form.create')}
          </Button>
        </div>
      </form>
    </div>
  )
}
