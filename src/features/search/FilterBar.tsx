import { useTranslation } from 'react-i18next'
import type { Campus, TravelMode } from '@/types/room'
import { campusLabel, capitalize, TRAVEL_MODES, travelModeLabel } from '@/lib/labels'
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
  const { t } = useTranslation()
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
      <FieldSelect label={t('search.filters.campus')} className={styles.campus} value={campusId ?? ''} onChange={(e) => pickCampus(e.target.value)}>
        <option value="">{t('search.filters.noCampus')}</option>
        {campuses?.map((c) => (
          <option key={c.id} value={c.id}>
            {campusLabel(c)}
          </option>
        ))}
      </FieldSelect>

      <div className={styles.distance}>
        <span className={styles.label} id="dist-label">
          {t('search.filters.distance')}
        </span>
        {noCampus ? (
          <span className={styles.hint}>{t('search.filters.distanceHint')}</span>
        ) : (
          <div className={styles.row}>
            <Segmented
              label={t('search.filters.distanceKind')}
              value={mode}
              options={[
                { value: 'radius', label: t('search.filters.radius') },
                { value: 'time', label: t('search.filters.travelTime') },
              ]}
              onChange={(kind) => onChange({ distance: kind === 'radius' ? DEFAULT_RADIUS : DEFAULT_TIME })}
            />
            {mode === 'radius' ? (
              <div className={styles.pills} role="group" aria-labelledby="dist-label">
                {SEARCH_RADIUS_KM.map((km) => {
                  const on = distance?.kind === 'radius' && distance.km === km
                  return (
                    <Pill
                      key={km}
                      on={on}
                      className={styles.num}
                      aria-label={t('search.filters.withinKm', { km })}
                      onClick={() => onChange({ distance: on ? null : { kind: 'radius', km } })}
                    >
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
                      aria-label={t('search.filters.maxMinutes', { count: minutes })}
                      onClick={() => onChange({ distance: on ? null : { kind: 'time', minutes, mode: travelMode } })}
                    >
                      {minutes}
                    </Pill>
                  )
                })}
                <span className={styles.unit}>{t('search.filters.minutesUnit')}</span>
                <span className={styles.vehicle}>
                  <label htmlFor="travel-mode" className="sr-only">
                    {t('search.filters.vehicle')}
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
                        {capitalize(travelModeLabel(m))}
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
        label={t('search.filters.price')}
        className={styles.price}
        value={state.price ?? ''}
        onChange={(e) => onChange({ price: (e.target.value || null) as PriceValue | null })}
      >
        <option value="">{t('search.filters.anyPrice')}</option>
        {PRICE_PRESETS.map((p) => (
          <option key={p.value} value={p.value}>
            {t(`search.options.price.${p.value}`)}
          </option>
        ))}
      </FieldSelect>

      <button type="button" className={styles.more} onClick={onOpenMore} aria-haspopup="dialog">
        <Icon name="sliders" size={18} /> {t('search.filters.more')}
        {moreCount > 0 && <span className={styles.count}>{moreCount}</span>}
      </button>
    </div>
  )
}
