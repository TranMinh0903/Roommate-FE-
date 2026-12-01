import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { paths } from '@/routes'
import type { RoomSummary } from '@/types/room'
import { getAmenities, getCampuses } from '@/api/catalog'
import { getMapPins, searchRooms } from '@/api/rooms'
import { useAsync } from '@/hooks/useAsync'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { formatDistance } from '@/lib/format'
import { campusLabel, TRAVEL_MODE_LABEL } from '@/lib/labels'
import { MAP_PIN_LIMIT, PAGE_SIZE, SEARCH_TEXT_MAX } from '@/lib/rules'
import { Backdrop } from '@/components/layout/Backdrop'
import { SiteHeader } from '@/components/layout/SiteHeader'
import { Button } from '@/components/ui/Button'
import { FieldSelect } from '@/components/ui/FieldSelect'
import { Icon } from '@/components/ui/Icon'
import { Pill } from '@/components/ui/Pill'
import { RoomResultCard, RoomResultCardSkeleton } from '@/components/room/RoomResultCard'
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
  ZONES,
  type Distance,
  type SearchState,
} from './searchState'
import styles from './SearchPage.module.css'

/** Số phòng "ngoài vùng" hiện thêm ở cuối trang cuối */
const OUTSIDE_LIMIT = 6

function scopeText(distance: Distance | null) {
  if (!distance) return null
  return distance.kind === 'radius' ? `trong ${distance.km} km` : `trong ${distance.minutes} phút ${TRAVEL_MODE_LABEL[distance.mode]}`
}

/** Phòng nằm ngoài giới hạn khoảng cách đang chọn (dùng cho phần "ngoài vùng") */
function outsideLabel(room: RoomSummary, distance: Distance): string | null {
  const c = room.campus
  if (!c) return null
  if (distance.kind === 'radius') return c.straightLineMeters > distance.km * 1000 ? `Cách trường ${formatDistance(c.straightLineMeters)}` : null
  const minutes = distance.mode === 'walk' ? c.walkMinutes : distance.mode === 'bike' ? c.bikeMinutes : c.motorbikeMinutes
  if (minutes === null) return null
  return minutes > distance.minutes ? `${minutes} phút ${TRAVEL_MODE_LABEL[distance.mode]}` : null
}

export default function SearchPage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const state = useMemo(() => parseSearch(params), [params])
  const wide = useMediaQuery('(min-width: 1100px)')
  const showMap = state.showMap ?? wide
  const [moreOpen, setMoreOpen] = useState(false)
  const [hovered, setHovered] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const listRef = useRef<HTMLElement>(null)

  useEffect(() => {
    document.title = 'Tìm phòng · RoomMate'
  }, [])

  /** Đổi bộ lọc = đổi URL. Mặc định quay về trang 1; chỉ bấm số trang mới tạo mục mới trong lịch sử (nút Quay lại) */
  function update(patch: Partial<SearchState>, options: { push?: boolean } = {}) {
    const next: SearchState = { ...state, page: 1, ...patch }
    setParams(serializeSearch(next), { replace: !options.push })
    if (!('page' in patch) && !('showMap' in patch)) setSelected(null)
  }

  // ---- Dữ liệu ----
  const campuses = useAsync(() => getCampuses(), [])
  const amenities = useAsync(getAmenities, [])
  const campus = campuses.data?.find((c) => c.id === state.campusId) ?? null

  const query = toRoomQuery(state)
  const results = useAsync(() => searchRooms(query), [JSON.stringify(query)])
  const { page: _page, sort: _sort, ...pinQuery } = query
  const pins = useAsync(() => (showMap ? getMapPins(pinQuery) : Promise.resolve(null)), [JSON.stringify(pinQuery), showMap])

  const data = results.data
  const pages = data ? Math.max(1, Math.ceil(data.totalCount / PAGE_SIZE)) : 1

  // Trang cuối: tìm thêm ở vùng rộng hơn một bậc để gợi ý phòng ngay sát ranh giới (thiết kế: vạch "ngoài vùng")
  const wider = campus && state.distance ? widerDistance(state.distance) : null
  const outsideQuery =
    data && !results.loading && wider && state.page >= pages
      ? toRoomQuery({ ...state, distance: wider, sort: 'nearest', page: Math.floor(data.totalCount / PAGE_SIZE) + 1 })
      : null
  const outside = useAsync(() => (outsideQuery ? searchRooms(outsideQuery) : Promise.resolve(null)), [JSON.stringify(outsideQuery)])
  const outsideRooms =
    outsideQuery && state.distance && outside.data && !outside.loading
      ? outside.data.items
          .map((room) => ({ room, label: outsideLabel(room, state.distance!) }))
          .filter((x): x is { room: RoomSummary; label: string } => x.label !== null)
          .slice(0, OUTSIDE_LIMIT)
      : []

  // Trường trên URL không còn trong danh sách (bị ẩn, link cũ): bỏ đi thay vì để backend báo lỗi
  const unknownCampus = Boolean(campuses.data && state.campusId && !campus)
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

  const toggleSave = () => navigate(paths.login) // Khách chưa đăng nhập không lưu được tin (SRS mục 2.1)
  const highlightedId = hovered ?? selected
  const travelMode = state.distance?.kind === 'time' ? state.distance.mode : 'motorbike'
  const travelFirst = state.distance?.kind === 'time' ? 'minutes' : 'distance'
  const moreCount = moreFilterCount(state)
  const bounds = activeBounds(state)
  const zone = ZONES.find((z) => z.slug === state.zone)

  // ---- Chữ ----
  const scope = campus ? scopeText(state.distance) : null
  const heading = !data ? 'Đang tìm phòng…' : `${data.totalCount} phòng ${scope ?? 'đang cho thuê'}`
  const subheading = state.bounds
    ? 'trong khung bản đồ đã chọn'
    : campus
      ? `quanh ${campusLabel(campus)}`
      : zone
        ? zone.label
        : 'Chọn trường để xem khoảng cách tới cổng trường'
  const pinNote = pins.data && pins.data.length >= MAP_PIN_LIMIT ? ` Bản đồ hiện tối đa ${MAP_PIN_LIMIT} dãy trọ, phóng to hoặc lọc thêm để thấy đủ.` : ''
  const legend =
    (campus && state.distance?.kind === 'radius'
      ? `Vùng sáng trong vòng nét đứt: ${state.distance.km} km quanh trường. Mỗi ghim là một dãy trọ, hiện giá thấp nhất; số trong vòng tròn là cụm dãy trọ gần nhau.`
      : campus && state.distance?.kind === 'time'
        ? `Ghim là các dãy trọ đi tới trường trong ${state.distance.minutes} phút ${TRAVEL_MODE_LABEL[state.distance.mode]} (ước tính). Mỗi ghim hiện giá thấp nhất.`
        : 'Mỗi ghim là một dãy trọ, hiện giá thấp nhất; số trong vòng tròn là cụm dãy trọ gần nhau.') + pinNote

  // Gợi ý nới điều kiện, dùng cho khối "không có kết quả" và phần "ngoài vùng"
  const relaxActions: { label: string; patch: Partial<SearchState> }[] = []
  if (wider) relaxActions.push({ label: wider.kind === 'radius' ? `Nới lên ${wider.km} km` : `Tăng lên ${wider.minutes} phút`, patch: { distance: wider } })
  if (state.price) relaxActions.push({ label: 'Bỏ lọc giá', patch: { price: null } })
  if (bounds) relaxActions.push({ label: 'Bỏ khung bản đồ', patch: { bounds: null, zone: null } })
  if (moreCount > 0)
    relaxActions.push({
      label: 'Bỏ bộ lọc khác',
      patch: { roomTypes: [], area: null, occupants: null, gender: null, amenityIds: [], noCurfew: false, notSharedWithLandlord: false, allowPets: false },
    })

  const mapBlock = (
    <aside className={`glass ${styles.mapBox}`} aria-label="Bản đồ kết quả">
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
          <form key={state.q} className={`glass ${styles.query}`} role="search" aria-label="Tìm phòng theo từ khóa" onSubmit={submitText}>
            <Icon name="search" size={20} className={styles.queryIcon} />
            <label htmlFor="search-q" className="sr-only">
              Từ khóa
            </label>
            <input
              id="search-q"
              name="q"
              className={styles.queryInput}
              defaultValue={state.q}
              maxLength={SEARCH_TEXT_MAX}
              placeholder="Tên đường, phường hoặc tên dãy trọ, ví dụ: Tô Hiến Thành"
              autoComplete="off"
            />
            <Button type="submit" size="lg" iconLeft="search" className={styles.queryBtn}>
              <span className={styles.queryBtnText}>Tìm phòng</span>
            </Button>
          </form>

          <ActiveFilters state={state} campus={campus} amenities={amenities.data} onChange={(patch) => update(patch)} />

          <FilterBar state={state} campuses={campuses.data} moreCount={moreCount} onChange={(patch) => update(patch)} onOpenMore={() => setMoreOpen(true)} />

          <div className={showMap && wide ? styles.split : styles.splitFull}>
            {(wide || !showMap) && (
              <section ref={listRef} className={styles.list} aria-label="Kết quả">
                <div className={styles.listHead}>
                  <div className={styles.titles}>
                    <h1 className={styles.heading}>{heading}</h1>
                    <span className={styles.sub}>{subheading}</span>
                  </div>
                  <div className={styles.tools}>
                    <FieldSelect
                      label="Sắp xếp"
                      inline
                      className={styles.sort}
                      value={state.sort}
                      onChange={(e) => update({ sort: e.target.value as SearchState['sort'] })}
                    >
                      {SORT_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value} disabled={o.value === 'nearest' && !campus}>
                          {o.label}
                          {o.value === 'nearest' && !campus ? ' (chọn trường trước)' : ''}
                        </option>
                      ))}
                    </FieldSelect>
                    <button type="button" className={styles.switch} role="switch" aria-checked={showMap} onClick={() => update({ showMap: !showMap, page: state.page })}>
                      <span className={styles.track}>
                        <span className={styles.knob} />
                      </span>
                      Bản đồ
                    </button>
                  </div>
                </div>

                {results.error ? (
                  <div className={`glass ${styles.notice}`} role="alert">
                    <strong>Chưa tải được danh sách phòng</strong>
                    <span>{results.error.message}</span>
                    <Button variant="outline" size="sm" onClick={results.reload}>
                      Thử lại
                    </Button>
                  </div>
                ) : (
                  <>
                    {data && data.totalCount === 0 && (
                      <div className={`glass ${styles.notice}`}>
                        <strong>Chưa có phòng nào khớp {scope ? `${scope} quanh trường` : 'các điều kiện này'}</strong>
                        <span>Thử nới khoảng cách, bỏ bớt điều kiện giá hoặc bộ lọc khác.</span>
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
                              onHover={(r) => setHovered(r?.propertyId ?? null)}
                              onToggleSave={toggleSave}
                            />
                          ))}

                      {outsideRooms.length > 0 && (
                        <>
                          <div className={styles.outsideHead}>
                            <div className={styles.titles}>
                              <span className={styles.outsideTitle}>Gần đây, ngoài vùng bạn chọn</span>
                              <span className={styles.sub}>{outsideRooms.length} phòng ngay sát ranh giới, xếp từ gần tới xa</span>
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
                      Bản đồ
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
