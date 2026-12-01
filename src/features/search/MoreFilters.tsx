import { useEffect, useEffectEvent, useRef, type ReactNode } from 'react'
import type { Amenity, RoomType } from '@/types/room'
import { amenityLabel, ROOM_TYPE_LABEL, ROOM_TYPES } from '@/lib/labels'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Pill } from '@/components/ui/Pill'
import { AREA_PRESETS, GENDER_OPTIONS, OCCUPANT_OPTIONS, RULE_OPTIONS, type SearchState } from './searchState'
import styles from './MoreFilters.module.css'

type MoreFiltersProps = {
  state: SearchState
  amenities: Amenity[] | undefined
  /** Số phòng khớp bộ lọc hiện tại (null khi đang tải) */
  count: number | null
  onChange: (patch: Partial<SearchState>) => void
  onClose: () => void
}

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
}

function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>{title}</legend>
      {note && <p className={styles.note}>{note}</p>}
      <div className={styles.items}>{children}</div>
    </fieldset>
  )
}

// Ngăn kéo "Bộ lọc khác" bên phải. Bấm là lọc luôn (danh sách phía sau cập nhật ngay), nút cuối chỉ để đóng.
export function MoreFilters({ state, amenities, count, onChange, onClose }: MoreFiltersProps) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  const close = useEffectEvent(() => onClose())

  // Mở ra thì đưa con trỏ bàn phím vào ngăn kéo, đóng lại thì trả về nút "Bộ lọc khác"
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      // Giữ Tab trong ngăn kéo khi đang mở
      if (e.key === 'Tab' && panelRef.current) {
        const focusable = panelRef.current.querySelectorAll<HTMLElement>('button, select, input, a[href]')
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      previous?.focus()
    }
  }, [])

  const clearAll = () =>
    onChange({ roomTypes: [], area: null, occupants: null, gender: null, amenityIds: [], noCurfew: false, notSharedWithLandlord: false, allowPets: false })

  return (
    <>
      <div className={styles.scrim} onClick={onClose} />
      <div ref={panelRef} className={`glass ${styles.drawer}`} role="dialog" aria-modal="true" aria-labelledby="more-title">
        <div className={styles.head}>
          <h2 id="more-title" className={styles.title}>
            Bộ lọc khác
          </h2>
          <button ref={closeRef} type="button" className={styles.close} aria-label="Đóng bộ lọc" onClick={onClose}>
            <Icon name="x" size={16} strokeWidth={2.4} />
          </button>
        </div>

        <div className={styles.body}>
          <Group title="Loại phòng">
            {ROOM_TYPES.map((t: RoomType) => (
              <Pill key={t} on={state.roomTypes.includes(t)} onClick={() => onChange({ roomTypes: toggle(state.roomTypes, t) })}>
                {ROOM_TYPE_LABEL[t]}
              </Pill>
            ))}
          </Group>

          <Group title="Diện tích">
            {AREA_PRESETS.map((a) => (
              <Pill key={a.value} on={state.area === a.value} onClick={() => onChange({ area: state.area === a.value ? null : a.value })}>
                {a.label}
              </Pill>
            ))}
          </Group>

          <Group title="Số người sẽ ở" note="Chỉ hiện phòng ở được từ chừng này người trở lên.">
            {OCCUPANT_OPTIONS.map((o) => (
              <Pill key={o.value} on={state.occupants === o.value} onClick={() => onChange({ occupants: state.occupants === o.value ? null : o.value })}>
                {o.label}
              </Pill>
            ))}
          </Group>

          <Group title="Giới tính người ở" note="Gồm cả phòng không giới hạn nam nữ.">
            {GENDER_OPTIONS.map((g) => (
              <Pill key={g.value} on={state.gender === g.value} onClick={() => onChange({ gender: state.gender === g.value ? null : g.value })}>
                {g.label}
              </Pill>
            ))}
          </Group>

          <Group title="Tiện ích" note="Phòng phải có đủ các tiện ích đã chọn.">
            {amenities === undefined ? (
              <span className={styles.note}>Đang tải danh sách tiện ích…</span>
            ) : (
              amenities.map((a) => (
                <Pill key={a.id} on={state.amenityIds.includes(a.id)} onClick={() => onChange({ amenityIds: toggle(state.amenityIds, a.id) })}>
                  {amenityLabel(a)}
                </Pill>
              ))
            )}
          </Group>

          <Group title="Quy định">
            {RULE_OPTIONS.map((r) => (
              <Pill key={r.key} on={state[r.key]} onClick={() => onChange({ [r.key]: !state[r.key] })}>
                {r.label}
              </Pill>
            ))}
          </Group>
        </div>

        <div className={styles.foot}>
          <button type="button" className={styles.clear} onClick={clearAll}>
            Xóa bộ lọc
          </button>
          <Button size="lg" onClick={onClose}>
            {count === null ? 'Xem kết quả' : `Xem ${count} phòng`}
          </Button>
        </div>
      </div>
    </>
  )
}
