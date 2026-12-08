import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import type { RoomSummary } from '@/types/room'
import { getAmenities, getCampuses } from '@/api/catalog'
import { getMapPins, searchRooms } from '@/api/rooms'
import { useAsync } from '@/hooks/useAsync'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { formatDistance } from '@/lib/format'
import { campusLabel, travelModeLabel } from '@/lib/labels'
import { minutesBy } from '@/lib/travel'
import { CAMPUS_TRAVEL_MAX_KM, MAP_PIN_LIMIT, PAGE_SIZE, SEARCH_TEXT_MAX } from '@/lib/rules'
import { Backdrop } from '@/components/layout/Backdrop'
import { SiteHeader } from '@/components/layout/SiteHeader'
import { Button } from '@/components/ui/Button'
import { FieldSelect } from '@/components/ui/FieldSelect'
import { Icon } from '@/components/ui/Icon'
import { Pill } from '@/components/ui/Pill'
import { StableText } from '@/components/ui/StableText'
import { RoomResultCard, RoomResultCardSkeleton } from '@/components/room/RoomResultCard'
import { useSavedRooms } from '@/features/saved/useSavedRooms'
import { ActiveFilters } from './ActiveFilters'
import { FilterBar } from './FilterBar'
import { MoreFilters } from './MoreFilters'
import { Pager } from './Pager'
import { ResultMap } from './ResultMap'
import {
  activeBounds,
  moreFilterCount,
  parseSearch,
  serializeSearch,
  SORT_OPTIONS,
  toRoomQuery,
  widerDistance,
  type Distance,
  type SearchState,
} from './searchState'
import styles from './SearchPage.module.css'

/** Số phòng "ngoài vùng" hiện thêm ở cuối trang cuối */
const OUTSIDE_LIMIT = 6

/** "trong 3 km", "trong 15 phút xe máy". Chọn trường mà không chọn khoảng cách: backend chỉ trả phòng trong 10 km (BR-22) */
function scopeText(distance: Distance | null, t: TFunction) {
  if (!distance) return t('search.scope.radius', { km: CAMPUS_TRAVEL_MAX_KM })
  return distance.kind === 'radius'
    ? t('search.scope.radius', { km: distance.km })
    : t('search.scope.time', { count: distance.minutes, mode: travelModeLabel(distance.mode) })
}

/** Phòng nằm ngoài giới hạn khoảng cách đang chọn (dùng cho phần "ngoài vùng") */
function outsideLabel(room: RoomSummary, distance: Distance, t: TFunction): string | null {
  const c = room.campus
  if (!c) return null
  if (distance.kind === 'radius')
    return c.straightLineMeters > distance.km * 1000 ? t('search.outside.distance', { km: formatDistance(c.straightLineMeters) }) : null
  const minutes = minutesBy(c, distance.mode)
  if (minutes === null) return null
  return minutes > distance.minutes ? t('travel.minutes', { count: minutes, mode: travelModeLabel(distance.mode) }) : null
}

export default function SearchPage() {
  const { t } = useTranslation()
  const saved = useSavedRooms()
  const [params, setParams] = useSearchParams()
  const state = useMemo(() => parseSearch(params), [params])
  const wide = useMediaQuery('(min-width: 1100px)')
  const showMap = state.showMap ?? wide
  const [moreOpen, setMoreOpen] = useState(false)
  const [hovered, setHovered] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const listRef = useRef<HTMLElement>(null)

  const docTitle = t('search.docTitle')
  useEffect(() => {
    document.title = docTitle
  }, [docTitle])

  /** Đổi bộ lọc = đổi URL. Mặc định quay về trang 1; chỉ bấm số trang mới tạo mục mới trong lịch sử (nút Quay lại) */
  function update(patch: Partial<SearchState>, options: { push?: boolean } = {}) {
    const next: SearchState = { ...state, page: 1, ...patch }
    setParams(serializeSearch(next), { replace: !options.push })
    if (!('page' in patch) && !('showMap' in patch)) setSelected(null)
  }

  // ---- Dữ liệu ----
  const campuses = useAsync(() => getCampuses(), [], 'campuses')
  const amenities = useAsync(getAmenities, [], 'amenities')
  const campus = campuses.data?.find((c) => c.id === state.campusId) ?? null

  // Trường trên URL không còn trong danh sách (bị ẩn, link cũ): backend báo 400 nếu gửi lên, nên chưa tìm khi chưa biết
  // trường có hợp lệ không (danh sách trường chưa tải xong), và không tìm khi đã biết là không hợp lệ (đang bỏ khỏi URL)
  const unknownCampus = Boolean(campuses.data && state.campusId && !campus)
  const campusReady = !state.campusId || Boolean(campus) || Boolean(campuses.error)
  const query = toRoomQuery(state)
  const results = useAsync(() => (campusReady ? searchRooms(query) : new Promise<never>(() => {})), [JSON.stringify(query), campusReady], 'search')
  const { page: _page, sort: _sort, ...pinQuery } = query
  const pins = useAsync(
    () => (showMap && campusReady ? getMapPins(pinQuery) : Promise.resolve(null)),
    [JSON.stringify(pinQuery), showMap, campusReady],
    'mapPins',
  )

  const data = results.data
  const pages = data ? Math.max(1, Math.ceil(data.totalCount / PAGE_SIZE)) : 1

  // Trang cuối: tìm thêm ở vùng rộng hơn một bậc để gợi ý phòng ngay sát ranh giới (thiết kế: vạch "ngoài vùng")
  const wider = campus && state.distance ? widerDistance(state.distance) : null
  const outsideQuery =
    data && !results.loading && wider && state.page >= pages
      ? toRoomQuery({ ...state, distance: wider, sort: 'nearest', page: Math.floor(data.totalCount / PAGE_SIZE) + 1 })
      : null
  const outside = useAsync(() => (outsideQuery ? searchRooms(outsideQuery) : Promise.resolve(null)), [JSON.stringify(outsideQuery)], 'searchOutside')
  const outsideRooms =
    outsideQuery && state.distance && outside.data && !outside.loading
      ? outside.data.items
          .map((room) => ({ room, label: outsideLabel(room, state.distance!, t) }))
          .filter((x): x is { room: RoomSummary; label: string } => x.label !== null)
          .slice(0, OUTSIDE_LIMIT)
      : []

  // Bỏ trường không hợp lệ khỏi URL thay vì để backend báo lỗi
  useEffect(() => {
    if (unknownCampus) setParams(serializeSearch({ ...state, campusId: null, distance: null, page: 1 }), { replace: true })
  }, [unknownCampus]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Sự kiện ----
  function submitText(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = String(new FormData(event.currentTarget).get('q') ?? '').trim()
    update({ q: text }, { push: true })
  }

  function goToPage(page: number) {
    update({ page }, { push: true })
    if (wide) listRef.current?.scrollTo({ top: 0 })
    else window.scrollTo({ top: 0 })
  }

  // Khách bấm tim thì được đưa tới trang đăng nhập (SRS mục 2.1); đã đăng nhập thì lưu hoặc bỏ lưu ngay
  const toggleSave = (room: RoomSummary) => saved.toggle(room.id)
  const highlightedId = hovered ?? selected
  const travelMode = state.distance?.kind === 'time' ? state.distance.mode : 'motorbike'
  const travelFirst = state.distance?.kind === 'time' ? 'minutes' : 'distance'
  const moreCount = moreFilterCount(state)
  const bounds = activeBounds(state)

  // ---- Chữ ----
  const scope = campus ? scopeText(state.distance, t) : null
  const heading = !data
    ? t('search.heading.loading')
    : scope
      ? t('search.heading.scoped', { count: data.totalCount, scope })
      : t('search.heading.all', { count: data.totalCount })
  const subheading = state.bounds
    ? t('search.sub.bounds')
    : campus
      ? t('search.sub.campus', { campus: campusLabel(campus) })
      : state.zone
        ? t(`search.options.zone.${state.zone}`)
        : t('search.sub.pickCampus')
  const pinNote = pins.data && pins.data.length >= MAP_PIN_LIMIT ? ` ${t('search.legend.pinLimit', { limit: MAP_PIN_LIMIT })}` : ''
  const legend =
    (campus && state.distance?.kind === 'radius'
      ? t('search.legend.radius', { km: state.distance.km })
      : campus && state.distance?.kind === 'time'
        ? t('search.legend.time', { count: state.distance.minutes, mode: travelModeLabel(state.distance.mode) })
        : t('search.legend.default')) + pinNote

  // Gợi ý nới điều kiện, dùng cho khối "không có kết quả" và phần "ngoài vùng"
  const relaxActions: { label: string; patch: Partial<SearchState> }[] = []
  if (wider)
    relaxActions.push({
      label: wider.kind === 'radius' ? t('search.relax.radius', { km: wider.km }) : t('search.relax.time', { count: wider.minutes }),
      patch: { distance: wider },
    })
  if (state.price) relaxActions.push({ label: t('search.relax.price'), patch: { price: null } })
  if (bounds) relaxActions.push({ label: t('search.relax.bounds'), patch: { bounds: null, zone: null } })
  if (moreCount > 0)
    relaxActions.push({
      label: t('search.relax.more'),
      patch: { roomTypes: [], area: null, occupants: null, gender: null, amenityIds: [], noCurfew: false, notSharedWithLandlord: false, allowPets: false },
    })

  const mapBlock = (
    <aside className={`glass ${styles.mapBox}`} aria-label={t('search.mapLabel')}>
      <ResultMap
        campus={campus}
        distance={campus ? state.distance : null}
        pins={pins.data ?? []}
        loading={pins.loading}
        rooms={[...(data?.items ?? []), ...outsideRooms.map((x) => x.room)]}
        travelMode={travelMode}
        areaBounds={bounds}
        hoveredPropertyId={hovered}
        selectedPropertyId={selected}
        onSelect={setSelected}
        onPinHover={setHovered}
        onSearchArea={(b) => update({ bounds: b, zone: null })}
        legend={legend}
      />
    </aside>
  )

  return (
    <div className={styles.page}>
      <Backdrop />
      <div className={styles.inner}>
        <SiteHeader wide />
        <main className={styles.main}>
          <form key={state.q} className={`glass ${styles.query}`} role="search" aria-label={t('search.query.label')} onSubmit={submitText}>
            <Icon name="search" size={20} className={styles.queryIcon} />
            <label htmlFor="search-q" className="sr-only">
              {t('search.query.keyword')}
            </label>
            <input
              id="search-q"
              name="q"
              className={styles.queryInput}
              defaultValue={state.q}
              maxLength={SEARCH_TEXT_MAX}
              placeholder={t('search.query.placeholder')}
              autoComplete="off"
            />
            <Button type="submit" size="lg" iconLeft="search" className={styles.queryBtn}>
              <span className={styles.queryBtnText}>
                <StableText text={(tt) => tt('search.query.submit')} />
              </span>
            </Button>
          </form>

          <ActiveFilters state={state} campus={campus} amenities={amenities.data} onChange={(patch) => update(patch)} />

          <FilterBar state={state} campuses={campuses.data} moreCount={moreCount} onChange={(patch) => update(patch)} onOpenMore={() => setMoreOpen(true)} />

          <div className={showMap && wide ? styles.split : styles.splitFull}>
            {(wide || !showMap) && (
              <section ref={listRef} className={styles.list} aria-label={t('search.results')}>
                <div className={styles.listHead}>
                  <div className={styles.titles}>
                    <h1 className={styles.heading}>{heading}</h1>
                    <span className={styles.sub}>{subheading}</span>
                  </div>
                  <div className={styles.tools}>
                    <FieldSelect
                      label={t('search.sort.label')}
                      inline
                      className={styles.sort}
                      value={state.sort}
                      onChange={(e) => update({ sort: e.target.value as SearchState['sort'] })}
                    >
                      {SORT_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value} disabled={o.value === 'nearest' && !campus}>
                          {t(`search.options.sort.${o.value}`)}
                          {o.value === 'nearest' && !campus ? ` ${t('search.sort.needCampus')}` : ''}
                        </option>
                      ))}
                    </FieldSelect>
                    <button type="button" className={styles.switch} role="switch" aria-checked={showMap} onClick={() => update({ showMap: !showMap, page: state.page })}>
                      <span className={styles.track}>
                        <span className={styles.knob} />
                      </span>
                      {t('search.mapSwitch')}
                    </button>
                  </div>
                </div>

                {results.error ? (
                  <div className={`glass ${styles.notice}`} role="alert">
                    <strong>{t('search.error')}</strong>
                    <span>{results.error.message}</span>
                    <Button variant="outline" size="sm" onClick={results.reload}>
                      {t('common.retry')}
                    </Button>
                  </div>
                ) : (
                  <>
                    {data && data.totalCount === 0 && (
                      <div className={`glass ${styles.notice}`}>
                        <strong>{scope ? t('search.empty.scoped', { scope }) : t('search.empty.title')}</strong>
                        <span>{t('search.empty.hint')}</span>
                        {relaxActions.length > 0 && (
                          <div className={styles.actions}>
                            {relaxActions.map((a) => (
                              <Pill key={a.label} onClick={() => update(a.patch)}>
                                {a.label}
                              </Pill>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <div className={styles.cards} aria-busy={results.loading} data-stale={results.loading && Boolean(data)}>
                      {!data
                        ? Array.from({ length: 6 }, (_, i) => <RoomResultCardSkeleton key={i} />)
                        : data.items.map((room) => (
                            <RoomResultCard
                              key={room.id}
                              room={room}
                              travelMode={travelMode}
                              travelFirst={travelFirst}
                              highlighted={room.propertyId === highlightedId}
                              saved={saved.isSaved(room.id)}
                              onHover={(r) => setHovered(r?.propertyId ?? null)}
                              onToggleSave={toggleSave}
                            />
                          ))}

                      {outsideRooms.length > 0 && (
                        <>
                          <div className={styles.outsideHead}>
                            <div className={styles.titles}>
                              <span className={styles.outsideTitle}>{t('search.outside.title')}</span>
                              <span className={styles.sub}>{t('search.outside.sub', { count: outsideRooms.length })}</span>
                            </div>
                            <div className={styles.actions}>
                              {relaxActions.slice(0, 2).map((a) => (
                                <Pill key={a.label} onClick={() => update(a.patch)}>
                                  {a.label}
                                </Pill>
                              ))}
                            </div>
                          </div>
                          {outsideRooms.map(({ room, label }) => (
                            <RoomResultCard
                              key={room.id}
                              room={room}
                              travelMode={travelMode}
                              travelFirst={travelFirst}
                              outsideLabel={label}
                              highlighted={room.propertyId === highlightedId}
                              saved={saved.isSaved(room.id)}
                              onHover={(r) => setHovered(r?.propertyId ?? null)}
                              onToggleSave={toggleSave}
                            />
                          ))}
                        </>
                      )}
                    </div>

                    {data && data.totalCount > 0 && <Pager page={state.page} totalCount={data.totalCount} onPage={goToPage} />}
                  </>
                )}
              </section>
            )}

            {showMap && (
              <>
                {!wide && (
                  <div className={styles.mobileMapHead}>
                    <span className={styles.heading}>{heading}</span>
                    <button type="button" className={styles.switch} role="switch" aria-checked onClick={() => update({ showMap: false, page: state.page })}>
                      <span className={styles.track}>
                        <span className={styles.knob} />
                      </span>
                      {t('search.mapSwitch')}
                    </button>
                  </div>
                )}
                {mapBlock}
              </>
            )}
          </div>
        </main>
      </div>

      {moreOpen && (
        <MoreFilters
          state={state}
          amenities={amenities.data}
          count={data && !results.loading ? data.totalCount : null}
          onChange={(patch) => update(patch)}
          onClose={() => setMoreOpen(false)}
        />
      )}
    </div>
  )
}
