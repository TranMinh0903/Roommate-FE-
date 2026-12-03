import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import type { Amenity, Campus } from '@/types/room'
import { amenityLabel, campusLabel, roomTypeLabel } from '@/lib/labels'
import { Icon } from '@/components/ui/Icon'
import { EMPTY_STATE, RULE_OPTIONS, type SearchState } from './searchState'
import styles from './ActiveFilters.module.css'

type ActiveFiltersProps = {
  state: SearchState
  campus: Campus | null
  amenities: Amenity[] | undefined
  onChange: (patch: Partial<SearchState>) => void
}

type Chip = { key: string; label: string; remove: Partial<SearchState> }

function buildChips(s: SearchState, amenities: Amenity[] | undefined, t: TFunction): Chip[] {
  const chips: Chip[] = []
  if (s.q) chips.push({ key: 'q', label: `“${s.q}”`, remove: { q: '' } })
  if (s.zone && !s.bounds) chips.push({ key: 'zone', label: t(`search.options.zone.${s.zone}`), remove: { zone: null } })
  if (s.bounds) chips.push({ key: 'bounds', label: t('search.chips.bounds'), remove: { bounds: null, zone: null } })
  if (s.price) chips.push({ key: 'price', label: t(`search.options.price.${s.price}`), remove: { price: null } })
  for (const type of s.roomTypes)
    chips.push({ key: `type-${type}`, label: roomTypeLabel(type), remove: { roomTypes: s.roomTypes.filter((x) => x !== type) } })
  if (s.area) chips.push({ key: 'area', label: t(`search.options.area.${s.area}`), remove: { area: null } })
  if (s.occupants) chips.push({ key: 'occupants', label: t('search.chips.occupants', { count: s.occupants }), remove: { occupants: null } })
  if (s.gender) chips.push({ key: 'gender', label: t(`search.chips.gender.${s.gender}`), remove: { gender: null } })
  for (const id of s.amenityIds) {
    const a = amenities?.find((x) => x.id === id)
    if (a) chips.push({ key: `amenity-${id}`, label: amenityLabel(a), remove: { amenityIds: s.amenityIds.filter((x) => x !== id) } })
  }
  for (const r of RULE_OPTIONS) if (s[r.key]) chips.push({ key: r.key, label: t(`search.options.rule.${r.key}`), remove: { [r.key]: false } })
  return chips
}

// Hàng "Đang lọc": mỗi điều kiện một viên, bấm × để bỏ. Luôn giữ chiều cao để danh sách bên dưới không nhảy.
export function ActiveFilters({ state, campus, amenities, onChange }: ActiveFiltersProps) {
  const { t } = useTranslation()
  const chips = buildChips(state, amenities, t)

  return (
    <div className={styles.row}>
      <span className={styles.lead}>{t('search.chips.lead')}</span>
      {campus && (
        <span className={`${styles.chip} ${styles.fixed}`}>
          <Icon name="cap" size={16} /> {campusLabel(campus)}
        </span>
      )}
      {chips.map((c) => (
        <span key={c.key} className={styles.chip}>
          {c.label}
          <button type="button" className={styles.x} aria-label={t('search.chips.remove', { label: c.label })} onClick={() => onChange(c.remove)}>
            <Icon name="x" size={12} strokeWidth={2.4} />
          </button>
        </span>
      ))}
      {!campus && chips.length === 0 && <span className={styles.hint}>{t('search.chips.empty')}</span>}
      {chips.length >= 2 && (
        <button
          type="button"
          className={styles.clear}
          onClick={() => onChange({ ...EMPTY_STATE, campusId: state.campusId, distance: state.distance, sort: state.sort, showMap: state.showMap })}
        >
          {t('search.chips.clearAll')}
        </button>
      )}
    </div>
  )
}
