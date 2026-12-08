import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import type { FeeBillingType } from '@/types/roomDetail'
import { getProvinces, getWards } from '@/api/catalog'
import { useAsync } from '@/hooks/useAsync'
import { FEE_BILLING_TYPES, WATER_BILLING_TYPES, waterUnitLabel } from '@/lib/labels'
import { PROPERTY } from '@/lib/rules'
import { AmountField } from '@/components/form/AmountField'
import { SelectField, TextField } from '@/components/form/Field'
import { Segmented } from '@/components/ui/Pill'
import { LocationPicker } from './LocationPicker'
import type { PropertyDraft, PropertyErrors } from './propertyDraft'
import styles from './PropertyForm.module.css'

/** Giờ đóng cửa chọn sẵn (backend nhận "HH:mm" 24 giờ; 24:00 không hợp lệ nên dùng 00:00) */
const CURFEWS = ['21:00', '21:30', '22:00', '22:30', '23:00', '23:30', '00:00']

type ServiceKey = 'internet' | 'trash' | 'parking'
const SERVICES: { key: ServiceKey; fee: 'internetFee' | 'trashFee' | 'parkingFee'; billing: 'internetBillingType' | 'trashBillingType' | 'parkingBillingType' }[] = [
  { key: 'internet', fee: 'internetFee', billing: 'internetBillingType' },
  { key: 'trash', fee: 'trashFee', billing: 'trashBillingType' },
  { key: 'parking', fee: 'parkingFee', billing: 'parkingBillingType' },
]

type PropertyFormProps = {
  value: PropertyDraft
  onChange: (next: PropertyDraft) => void
  errors: PropertyErrors
  /** Xã/phường hiện tại của dãy đã bị sáp nhập: vẫn giữ được khi sửa thông tin khác (không có trong danh sách đang dùng) */
  retiredWard?: { id: number; name: string } | null
}

// Form dãy trọ (thiết kế DangTin, khối "Dãy trọ mới"): tên, địa chỉ (tỉnh, xã/phường, số nhà và đường), ghim trên bản đồ,
// chi phí chung (điện, nước và cách tính, internet, rác, gửi xe theo phòng hoặc theo người) và nội quy.
export function PropertyForm({ value, onChange, errors, retiredWard }: PropertyFormProps) {
  const { t } = useTranslation()
  const mapNote = useId()
  const provinces = useAsync(() => getProvinces(), [], 'provinces')
  const wards = useAsync(() => getWards(value.provinceCode), [value.provinceCode], 'wards')

  function set<K extends keyof PropertyDraft>(key: K, v: PropertyDraft[K]) {
    onChange({ ...value, [key]: v })
  }

  const unitToggle = (billing: 'internetBillingType' | 'trashBillingType' | 'parkingBillingType', label: string) => (
    <span className={styles.units} role="group" aria-label={label}>
      {FEE_BILLING_TYPES.map((type: FeeBillingType) => (
        <button key={type} type="button" aria-pressed={value[billing] === type} className={value[billing] === type ? styles.unitOn : undefined} onClick={() => set(billing, type)}>
          {t(`properties.form.per.${type}`)}
        </button>
      ))}
    </span>
  )

  const curfews = value.curfewTime && !CURFEWS.includes(value.curfewTime) ? [value.curfewTime, ...CURFEWS] : CURFEWS

  return (
    <div className={styles.form}>
      <TextField
        label={t('properties.form.name')}
        value={value.name}
        maxLength={PROPERTY.nameMax + 20}
        placeholder={t('properties.form.namePlaceholder')}
        error={errors.name}
        onChange={(e) => set('name', e.target.value)}
      />

      <div className={styles.row3}>
        <SelectField
          label={t('properties.form.province')}
          value={value.provinceCode}
          error={errors.provinceCode}
          onChange={(e) => onChange({ ...value, provinceCode: e.target.value, wardId: '' })}
        >
          {!provinces.data && <option value={value.provinceCode}>{t('common.loading')}</option>}
          {provinces.data?.map((p) => (
            <option key={p.code} value={p.code}>
              {p.name}
            </option>
          ))}
        </SelectField>
        <SelectField
          label={t('properties.form.ward')}
          value={value.wardId}
          error={errors.wardId ?? (wards.error ? wards.error.message : undefined)}
          hint={retiredWard && String(retiredWard.id) === value.wardId ? t('properties.form.wardRetiredHint') : undefined}
          onChange={(e) => set('wardId', e.target.value)}
        >
          <option value="">{wards.loading ? t('common.loading') : t('properties.form.wardPick')}</option>
          {retiredWard && (
            <option value={String(retiredWard.id)}>{t('properties.form.wardRetiredOption', { name: retiredWard.name })}</option>
          )}
          {wards.data?.map((w) => (
            <option key={w.id} value={String(w.id)}>
              {w.name}
            </option>
          ))}
        </SelectField>
        <TextField
          label={t('properties.form.address')}
          value={value.addressLine}
          maxLength={PROPERTY.addressMax + 20}
          placeholder={t('properties.form.addressPlaceholder')}
          error={errors.addressLine}
          onChange={(e) => set('addressLine', e.target.value)}
        />
      </div>

      <div className={styles.block}>
        <span className={styles.label}>{t('properties.form.map.title')}</span>
        <LocationPicker
          latitude={value.latitude}
          longitude={value.longitude}
          provinceCode={value.provinceCode}
          invalid={Boolean(errors.location)}
          describedBy={errors.location ? mapNote : undefined}
          onChange={(latitude, longitude) => onChange({ ...value, latitude, longitude })}
        />
        {errors.location && (
          <span id={mapNote} className={styles.error}>
            {errors.location}
          </span>
        )}
      </div>

      <h3 className={styles.sub}>{t('properties.form.costs')}</h3>
      <div className={styles.row2}>
        <AmountField
          label={t('properties.form.electricity')}
          unit={t('properties.form.perKwh')}
          value={value.electricityPrice}
          maxLength={7}
          error={errors.electricityPrice}
          onChange={(v) => set('electricityPrice', v)}
        />
        <div className={styles.block}>
          <span className={styles.label}>{t('properties.form.waterMode')}</span>
          <div className={styles.segFill}>
            <Segmented
              label={t('properties.form.waterMode')}
              value={value.waterBillingType}
              options={WATER_BILLING_TYPES.map((type) => ({ value: type, label: t(`properties.form.water.${type}`) }))}
              onChange={(type) => set('waterBillingType', type)}
            />
          </div>
        </div>
        <AmountField
          label={t('properties.form.waterPrice')}
          unit={waterUnitLabel(value.waterBillingType)}
          value={value.waterPrice}
          error={errors.waterPrice}
          onChange={(v) => set('waterPrice', v)}
        />
        {SERVICES.map((s) => (
          <AmountField
            key={s.key}
            label={t(`properties.form.${s.key}`)}
            unit={t('properties.form.vnd')}
            value={value[s.fee]}
            error={errors[s.fee]}
            hint={value[s.fee] === '0' ? t('properties.form.free') : undefined}
            onChange={(v) => set(s.fee, v)}
            end={unitToggle(s.billing, t('properties.form.unitOf', { name: t(`properties.form.${s.key}`) }))}
          />
        ))}
      </div>

      <h3 className={styles.sub}>{t('properties.form.rules')}</h3>
      <div className={styles.row3}>
        <SelectField label={t('properties.form.curfew')} value={value.curfewTime} error={errors.curfewTime} onChange={(e) => set('curfewTime', e.target.value)}>
          <option value="">{t('properties.form.curfewFree')}</option>
          {curfews.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </SelectField>
        <label className={styles.toggle}>
          <input type="checkbox" checked={value.sharedWithLandlord} onChange={(e) => set('sharedWithLandlord', e.target.checked)} />
          <span className={styles.switch} aria-hidden="true" />
          <span>{t('properties.form.shared')}</span>
        </label>
        <label className={styles.toggle}>
          <input type="checkbox" checked={value.allowPets} onChange={(e) => set('allowPets', e.target.checked)} />
          <span className={styles.switch} aria-hidden="true" />
          <span>{t('properties.form.pets')}</span>
        </label>
      </div>
      <p className={styles.help}>{t('properties.form.feeHelp')}</p>
    </div>
  )
}
