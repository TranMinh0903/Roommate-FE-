import type { Amenity, Campus } from '@/types/room'
import { amenityLabel, campusLabel, ROOM_TYPE_LABEL } from '@/lib/labels'
import { Icon } from '@/components/ui/Icon'
import { AREA_PRESETS, GENDER_OPTIONS, OCCUPANT_OPTIONS, PRICE_PRESETS, RULE_OPTIONS, ZONES, EMPTY_STATE, type SearchState } from './searchState'
import styles from './ActiveFilters.module.css'

type ActiveFiltersProps = {
  state: SearchState
  campus: Campus | null
  amenities: Amenity[] | undefined
  onChange: (patch: Partial<SearchState>) => void
}

type Chip = { key: string; label: string; remove: Partial<SearchState> }

function buildChips(s: SearchState, amenities: Amenity[] | undefined): Chip[] {
  const chips: Chip[] = []
  if (s.q) chips.push({ key: 'q', label: `“${s.q}”`, remove: { q: '' } })
  const zone = ZONES.find((z) => z.slug === s.zone)
  if (zone && !s.bounds) chips.push({ key: 'zone', label: zone.label, remove: { zone: null } })
  if (s.bounds) chips.push({ key: 'bounds', label: 'Trong khung bản đồ đã chọn', remove: { bounds: null, zone: null } })
  const price = PRICE_PRESETS.find((p) => p.value === s.price)
  if (price) chips.push({ key: 'price', label: price.label, remove: { price: null } })
  for (const t of s.roomTypes) chips.push({ key: `type-${t}`, label: ROOM_TYPE_LABEL[t], remove: { roomTypes: s.roomTypes.filter((x) => x !== t) } })
  const area = AREA_PRESETS.find((a) => a.value === s.area)
  if (area) chips.push({ key: 'area', label: area.label, remove: { area: null } })
  const occupants = OCCUPANT_OPTIONS.find((o) => o.value === s.occupants)
  if (occupants) chips.push({ key: 'occupants', label: `Ở ${occupants.label.toLowerCase()}`, remove: { occupants: null } })
  const gender = GENDER_OPTIONS.find((g) => g.value === s.gender)
  if (gender) chips.push({ key: 'gender', label: `Cho ${gender.label.toLowerCase()} ở`, remove: { gender: null } })
  for (const id of s.amenityIds) {
    const a = amenities?.find((x) => x.id === id)
    if (a) chips.push({ key: `amenity-${id}`, label: amenityLabel(a), remove: { amenityIds: s.amenityIds.filter((x) => x !== id) } })
  }
  for (const r of RULE_OPTIONS) if (s[r.key]) chips.push({ key: r.key, label: r.label, remove: { [r.key]: false } })
  return chips
}

// Hàng "Đang lọc": mỗi điều kiện một viên, bấm × để bỏ. Luôn giữ chiều cao để danh sách bên dưới không nhảy.
export function ActiveFilters({ state, campus, amenities, onChange }: ActiveFiltersProps) {
  const chips = buildChips(state, amenities)

  return (
    <div className={styles.row}>
      <span className={styles.lead}>Đang lọc:</span>
      {campus && (
        <span className={`${styles.chip} ${styles.fixed}`}>
          <Icon name="cap" size={16} /> {campusLabel(campus)}
        </span>
      )}
      {chips.map((c) => (
        <span key={c.key} className={styles.chip}>
          {c.label}
          <button type="button" className={styles.x} aria-label={`Bỏ điều kiện ${c.label}`} onClick={() => onChange(c.remove)}>
            <Icon name="x" size={12} strokeWidth={2.4} />
          </button>
        </span>
      ))}
      {!campus && chips.length === 0 && <span className={styles.hint}>Chưa có điều kiện nào. Chọn trường để thấy mỗi phòng cách cổng trường bao xa.</span>}
      {chips.length >= 2 && (
        <button
          type="button"
          className={styles.clear}
          onClick={() => onChange({ ...EMPTY_STATE, campusId: state.campusId, distance: state.distance, sort: state.sort, showMap: state.showMap })}
        >
          Bỏ hết
        </button>
      )}
    </div>
  )
}
