import { useEffect, useEffectEvent, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Amenity, RoomType } from '@/types/room'
import { amenityLabel, roomTypeLabel, ROOM_TYPES } from '@/lib/labels'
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
  const { t } = useTranslation()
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
            {t('search.more.title')}
          </h2>
          <button ref={closeRef} type="button" className={styles.close} aria-label={t('search.more.close')} onClick={onClose}>
            <Icon name="x" size={16} strokeWidth={2.4} />
          </button>
        </div>

        <div className={styles.body}>
          <Group title={t('search.more.roomType')}>
            {ROOM_TYPES.map((type: RoomType) => (
              <Pill key={type} on={state.roomTypes.includes(type)} onClick={() => onChange({ roomTypes: toggle(state.roomTypes, type) })}>
                {roomTypeLabel(type)}
              </Pill>
            ))}
          </Group>

          <Group title={t('search.more.area')}>
            {AREA_PRESETS.map((a) => (
              <Pill key={a.value} on={state.area === a.value} onClick={() => onChange({ area: state.area === a.value ? null : a.value })}>
                {t(`search.options.area.${a.value}`)}
              </Pill>
            ))}
          </Group>

          <Group title={t('search.more.occupants')} note={t('search.more.occupantsNote')}>
            {OCCUPANT_OPTIONS.map((n) => (
              <Pill key={n} on={state.occupants === n} onClick={() => onChange({ occupants: state.occupants === n ? null : n })}>
                {n === 4 ? t('search.options.occupantsFrom', { count: n }) : t('search.options.occupants', { count: n })}
              </Pill>
            ))}
          </Group>

          <Group title={t('search.more.gender')} note={t('search.more.genderNote')}>
            {GENDER_OPTIONS.map((g) => (
              <Pill key={g.value} on={state.gender === g.value} onClick={() => onChange({ gender: state.gender === g.value ? null : g.value })}>
                {t(`search.options.gender.${g.value}`)}
              </Pill>
            ))}
          </Group>

          <Group title={t('search.more.amenities')} note={t('search.more.amenitiesNote')}>
            {amenities === undefined ? (
              <span className={styles.note}>{t('search.more.amenitiesLoading')}</span>
            ) : (
              amenities.map((a) => (
                <Pill key={a.id} on={state.amenityIds.includes(a.id)} onClick={() => onChange({ amenityIds: toggle(state.amenityIds, a.id) })}>
                  {amenityLabel(a)}
                </Pill>
              ))
            )}
          </Group>

          <Group title={t('search.more.rules')}>
            {RULE_OPTIONS.map((r) => (
              <Pill key={r.key} on={state[r.key]} onClick={() => onChange({ [r.key]: !state[r.key] })}>
                {t(`search.options.rule.${r.key}`)}
              </Pill>
            ))}
          </Group>
        </div>

        <div className={styles.foot}>
          <button type="button" className={styles.clear} onClick={clearAll}>
            {t('search.more.clear')}
          </button>
          <Button size="lg" onClick={onClose}>
            {count === null ? t('search.more.show') : t('search.more.showCount', { count })}
          </Button>
        </div>
      </div>
    </>
  )
}
