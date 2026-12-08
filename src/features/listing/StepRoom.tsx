import { useTranslation } from 'react-i18next'
import type { Amenity, RoomType } from '@/types/room'
import { AmountField } from '@/components/form/AmountField'
import { SelectField, TextField } from '@/components/form/Field'
import { Icon } from '@/components/ui/Icon'
import { Pill, Segmented } from '@/components/ui/Pill'
import { formatMillions, formatVnd } from '@/lib/format'
import { amenityLabel, ROOM_TYPES, roomStatusLabel, roomTypeLabel } from '@/lib/labels'
import { availableFromRange } from '@/lib/listing'
import { LISTING } from '@/lib/rules'
import { defaultAvailableFrom, type RoomDraft, type RoomErrors } from './roomDraft'
import styles from './ListingPage.module.css'

type StepRoomProps = {
  room: RoomDraft
  errors: RoomErrors
  amenities: Amenity[] | undefined
  /** Sửa tin đã gửi: trạng thái phòng đổi ở Dãy trọ của tôi (PUT bỏ qua status) */
  editing: boolean
  currentStatus?: string
  onChange: (next: RoomDraft) => void
}

// Bước 2 (thiết kế DangTin): tiêu đề, mã phòng, loại phòng, tầng, diện tích, số người, giới tính, giá thuê, tiền cọc,
// tình trạng khi đăng (Còn trống / Sắp trống kèm ngày trống), tiện ích.
export function StepRoom({ room, errors, amenities, editing, currentStatus, onChange }: StepRoomProps) {
  const { t } = useTranslation()
  const set = <K extends keyof RoomDraft>(key: K, value: RoomDraft[K]) => onChange({ ...room, [key]: value })
  const rent = room.monthlyRent ? Number(room.monthlyRent) : null
  const deposit = room.deposit === '' ? null : Number(room.deposit)
  const titleLength = room.title.trim().replace(/\s+/g, ' ').length
  const range = availableFromRange()

  return (
    <>
      <div className={styles.block}>
        <TextField
          label={t('listing.room.title')}
          value={room.title}
          maxLength={LISTING.titleMax + 20}
          placeholder={t('listing.room.titlePlaceholder')}
          error={errors.title}
          hint={t('listing.room.count', { count: titleLength, max: LISTING.titleMax })}
          onChange={(e) => set('title', e.target.value)}
        />
        <div className={styles.row3}>
          <TextField
            label={t('listing.room.code')}
            optional
            value={room.roomCode}
            maxLength={LISTING.roomCodeMax + 5}
            placeholder="P204"
            error={errors.roomCode}
            onChange={(e) => set('roomCode', e.target.value)}
          />
          <SelectField label={t('listing.room.type')} value={room.roomType} error={errors.roomType} onChange={(e) => set('roomType', e.target.value as RoomType)}>
            {ROOM_TYPES.map((type) => (
              <option key={type} value={type}>
                {roomTypeLabel(type)}
              </option>
            ))}
          </SelectField>
          <TextField
            label={t('listing.room.floor')}
            optional
            inputMode="numeric"
            value={room.floor}
            maxLength={4}
            placeholder={t('listing.room.floorPlaceholder')}
            error={errors.floor}
            onChange={(e) => set('floor', e.target.value.replace(/[^\d-]/g, ''))}
          />
        </div>
        <div className={styles.row3}>
          <AmountField label={t('listing.room.area')} unit="m²" decimal maxLength={6} value={room.areaM2} error={errors.areaM2} onChange={(v) => set('areaM2', v)} />
          <div className={styles.field}>
            <span className={styles.label} id="people-label">
              {t('listing.room.people')}
            </span>
            <div className={styles.stepper} role="group" aria-labelledby="people-label">
              <button
                type="button"
                aria-label={t('listing.room.peopleDown')}
                disabled={room.maxOccupants <= LISTING.peopleMin}
                onClick={() => set('maxOccupants', Math.max(LISTING.peopleMin, room.maxOccupants - 1))}
              >
                <Icon name="minus" size={18} strokeWidth={2.4} />
              </button>
              <span aria-live="polite">{t('listing.room.peopleCount', { count: room.maxOccupants })}</span>
              <button
                type="button"
                aria-label={t('listing.room.peopleUp')}
                disabled={room.maxOccupants >= LISTING.peopleMax}
                onClick={() => set('maxOccupants', Math.min(LISTING.peopleMax, room.maxOccupants + 1))}
              >
                <Icon name="plus" size={18} strokeWidth={2.4} />
              </button>
            </div>
            {errors.maxOccupants && <span className={styles.error}>{errors.maxOccupants}</span>}
          </div>
          <div className={styles.field}>
            <span className={styles.label}>{t('listing.room.gender')}</span>
            <div className={styles.segFill}>
              <Segmented
                label={t('listing.room.gender')}
                value={room.genderRestriction}
                options={[
                  { value: 'Any', label: t('listing.room.genderAny') },
                  { value: 'Female', label: t('listing.room.genderFemale') },
                  { value: 'Male', label: t('listing.room.genderMale') },
                ]}
                onChange={(v) => set('genderRestriction', v)}
              />
            </div>
          </div>
        </div>
        <div className={styles.row2}>
          <AmountField
            label={t('listing.room.rent')}
            unit={t('properties.form.vnd')}
            value={room.monthlyRent}
            error={errors.monthlyRent}
            hint={rent ? t('listing.room.rentHint', { value: formatMillions(rent) }) : undefined}
            onChange={(v) => set('monthlyRent', v)}
          />
          <div className={styles.field}>
            <AmountField
              label={t('listing.room.deposit')}
              unit={t('properties.form.vnd')}
              value={room.deposit}
              error={errors.deposit}
              hint={rent ? t('listing.room.depositHint', { value: formatVnd(rent * LISTING.depositMaxMonths) }) : undefined}
              onChange={(v) => set('deposit', v)}
            />
            <span className={styles.quick}>
              {[0, 1, 2].map((months) => (
                <Pill
                  key={months}
                  on={rent !== null && deposit === rent * months && room.deposit !== ''}
                  disabled={rent === null && months > 0}
                  className={styles.quickPill}
                  onClick={() => set('deposit', String((rent ?? 0) * months))}
                >
                  {months === 0 ? t('listing.room.noDeposit') : t('listing.room.depositMonths', { count: months })}
                </Pill>
              ))}
            </span>
          </div>
        </div>
        {editing ? (
          <p className={styles.help}>{t('listing.room.statusEditing', { status: currentStatus ?? '' })}</p>
        ) : (
          <div className={styles.row2}>
            <div className={styles.field}>
              <span className={styles.label}>{t('listing.room.status')}</span>
              <div className={styles.segFill}>
                <Segmented
                  label={t('listing.room.status')}
                  value={room.status}
                  options={[
                    { value: 'Available', label: roomStatusLabel('Available') },
                    { value: 'AvailableSoon', label: roomStatusLabel('AvailableSoon') },
                  ]}
                  onChange={(v) => onChange({ ...room, status: v, availableFrom: v === 'AvailableSoon' && !room.availableFrom ? defaultAvailableFrom() : room.availableFrom })}
                />
              </div>
            </div>
            {room.status === 'AvailableSoon' && (
              <TextField
                label={t('listing.room.availableFrom', { days: 60 })}
                type="date"
                min={range.min}
                max={range.max}
                value={room.availableFrom}
                error={errors.availableFrom}
                onChange={(e) => set('availableFrom', e.target.value)}
              />
            )}
          </div>
        )}
      </div>

      <div className={styles.block} role="group" aria-labelledby="amenities-title">
        <h2 id="amenities-title" className={styles.blockTitle}>
          {t('listing.room.amenities')}
        </h2>
        {!amenities ? (
          <p className={styles.help}>{t('common.loading')}</p>
        ) : (
          <div className={styles.amenities}>
            {amenities.map((a) => {
              const on = room.amenityIds.includes(a.id)
              return (
                <Pill key={a.id} on={on} onClick={() => set('amenityIds', on ? room.amenityIds.filter((id) => id !== a.id) : [...room.amenityIds, a.id])}>
                  {amenityLabel(a)}
                </Pill>
              )
            })}
          </div>
        )}
        {errors.amenityIds && <span className={styles.error}>{errors.amenityIds}</span>}
      </div>
    </>
  )
}
