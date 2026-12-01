import type { Campus, TravelMode } from '@/types/room'
import { campusLabel, TRAVEL_MODE_LABEL, TRAVEL_MODES } from '@/lib/labels'
import { SEARCH_RADIUS_KM, TRAVEL_MINUTES } from '@/lib/rules'
import { FieldSelect } from '@/components/ui/FieldSelect'
import { Icon } from '@/components/ui/Icon'
import { Pill, Segmented } from '@/components/ui/Pill'
import { PRICE_PRESETS, type Distance, type PriceValue, type SearchState } from './searchState'
import styles from './FilterBar.module.css'

type FilterBarProps = {
  state: SearchState
  campuses: Campus[] | undefined
  moreCount: number
  onChange: (patch: Partial<SearchState>) => void
  onOpenMore: () => void
}

const DEFAULT_RADIUS: Distance = { kind: 'radius', km: 3 }
const DEFAULT_TIME: Distance = { kind: 'time', minutes: 15, mode: 'motorbike' }

// Hàng lọc chính: trường, cách trường (bán kính hoặc thời gian đi), mức giá, nút mở "Bộ lọc khác".
export function FilterBar({ state, campuses, moreCount, onChange, onOpenMore }: FilterBarProps) {
  const { campusId, distance } = state
  const noCampus = campusId === null

  function pickCampus(id: string) {
    if (!id) {
      // Bỏ trường thì bỏ luôn giới hạn khoảng cách và kiểu sắp xếp "gần trường nhất" (backend cần trường)
      onChange({ campusId: null, distance: null, sort: state.sort === 'nearest' ? 'newest' : state.sort })
      return
    }
    onChange({ campusId: id, distance: distance ?? DEFAULT_RADIUS })
  }

  const mode = distance?.kind ?? 'radius'

  return (
    <div className={`glass ${styles.bar}`}>
      <FieldSelect label="Trường" className={styles.campus} value={campusId ?? ''} onChange={(e) => pickCampus(e.target.value)}>
        <option value="">Chưa chọn trường</option>
        {campuses?.map((c) => (
          <option key={c.id} value={c.id}>
            {campusLabel(c)}
          </option>
        ))}
      </FieldSelect>

      <div className={styles.distance}>
        <span className={styles.label} id="dist-label">
          Cách trường
        </span>
        {noCampus ? (
          <span className={styles.hint}>Chọn trường để lọc theo khoảng cách hoặc thời gian đi tới cổng trường</span>
        ) : (
          <div className={styles.row}>
            <Segmented
              label="Cách tính"
              value={mode}
              options={[
                { value: 'radius', label: 'Bán kính' },
                { value: 'time', label: 'Thời gian đi' },
              ]}
              onChange={(kind) => onChange({ distance: kind === 'radius' ? DEFAULT_RADIUS : DEFAULT_TIME })}
            />
            {mode === 'radius' ? (
              <div className={styles.pills} role="group" aria-labelledby="dist-label">
                {SEARCH_RADIUS_KM.map((km) => {
                  const on = distance?.kind === 'radius' && distance.km === km
                  return (
                    <Pill key={km} on={on} className={styles.num} aria-label={`Trong ${km} km`} onClick={() => onChange({ distance: on ? null : { kind: 'radius', km } })}>
                      {km}
                    </Pill>
                  )
                })}
                <span className={styles.unit}>km</span>
              </div>
            ) : (
              <div className={styles.pills} role="group" aria-labelledby="dist-label">
                {TRAVEL_MINUTES.map((minutes) => {
                  const on = distance?.kind === 'time' && distance.minutes === minutes
                  const travelMode = distance?.kind === 'time' ? distance.mode : 'motorbike'
                  return (
                    <Pill
                      key={minutes}
                      on={on}
                      className={styles.num}
                      aria-label={`Tối đa ${minutes} phút`}
                      onClick={() => onChange({ distance: on ? null : { kind: 'time', minutes, mode: travelMode } })}
                    >
                      {minutes}
                    </Pill>
                  )
                })}
                <span className={styles.unit}>phút</span>
                <span className={styles.vehicle}>
                  <label htmlFor="travel-mode" className="sr-only">
                    Phương tiện
                  </label>
                  <select
                    id="travel-mode"
                    value={distance?.kind === 'time' ? distance.mode : 'motorbike'}
                    onChange={(e) =>
                      onChange({ distance: { kind: 'time', minutes: distance?.kind === 'time' ? distance.minutes : 15, mode: e.target.value as TravelMode } })
                    }
                  >
                    {TRAVEL_MODES.map((m) => (
                      <option key={m} value={m}>
                        {TRAVEL_MODE_LABEL[m][0].toUpperCase() + TRAVEL_MODE_LABEL[m].slice(1)}
                      </option>
                    ))}
                  </select>
                  <Icon name="chevD" size={14} strokeWidth={2.4} />
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      <FieldSelect
        label="Mức giá"
        className={styles.price}
        value={state.price ?? ''}
        onChange={(e) => onChange({ price: (e.target.value || null) as PriceValue | null })}
      >
        <option value="">Mọi mức giá</option>
        {PRICE_PRESETS.map((p) => (
          <option key={p.value} value={p.value}>
            {p.label}
          </option>
        ))}
      </FieldSelect>

      <button type="button" className={styles.more} onClick={onOpenMore} aria-haspopup="dialog">
        <Icon name="sliders" size={18} /> Bộ lọc khác
        {moreCount > 0 && <span className={styles.count}>{moreCount}</span>}
      </button>
    </div>
  )
}
