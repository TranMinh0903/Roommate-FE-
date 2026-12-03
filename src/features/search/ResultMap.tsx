import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { Link } from '@/components/nav/AppLink'
import { useTranslation } from 'react-i18next'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import Supercluster from 'supercluster'
import { paths } from '@/routes'
import type { Campus, MapPin, RoomSummary, TravelMode } from '@/types/room'
import { formatMillions, formatRentShort } from '@/lib/format'
import { schoolShort } from '@/lib/labels'
import { travelText } from '@/lib/travel'
import { Icon } from '@/components/ui/Icon'
import { Photo } from '@/components/ui/Photo'
import type { Bounds, Distance } from './searchState'
import styles from './ResultMap.module.css'

// Bản đồ kết quả (FR-SRCH-06): mỗi dãy trọ một ghim hiện giá thấp nhất, gom cụm khi thu nhỏ,
// nút "Tìm trong khu vực này" sau khi người dùng kéo hoặc phóng bản đồ.
// Dùng Leaflet trực tiếp (không qua thư viện bọc React): bản đồ tạo một lần, các lớp ghim, vòng bán kính
// được vẽ lại trong useEffect mỗi khi dữ liệu đổi.

const TILE_URL = import.meta.env.VITE_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const TILE_ATTRIBUTION =
  import.meta.env.VITE_MAP_ATTRIBUTION || '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>'
const HCMC: L.LatLngTuple = [10.7769, 106.7009]
const CAP_SVG =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 9 12 4l10 5-10 5Z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/></svg>'

type ResultMapProps = {
  campus: Campus | null
  distance: Distance | null
  pins: MapPin[]
  loading: boolean
  /** Phòng của trang kết quả đang xem, để hiện ảnh và tên khi chọn ghim */
  rooms: RoomSummary[]
  travelMode: TravelMode
  /** Khung đang lọc (khu hoặc "Tìm trong khu vực này"), vẽ viền nét đứt */
  areaBounds: Bounds | null
  /** Dãy trọ đang được trỏ chuột trong danh sách */
  hoveredPropertyId: string | null
  selectedPropertyId: string | null
  onSelect: (propertyId: string | null) => void
  onPinHover: (propertyId: string | null) => void
  onSearchArea: (bounds: Bounds) => void
  legend: string
}

type PinProps = { pin: MapPin }

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!)
}

/** Các điểm trên vòng tròn bán kính `meters` (đủ chính xác trong vài chục km) */
function circleRing(center: L.LatLng, meters: number): L.LatLngTuple[] {
  const dLat = meters / 111_320
  const dLng = meters / (111_320 * Math.cos((center.lat * Math.PI) / 180))
  return Array.from({ length: 73 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2
    return [center.lat + dLat * Math.cos(a), center.lng + dLng * Math.sin(a)]
  })
}

const toLatLngBounds = (b: Bounds) => L.latLngBounds([b.south, b.west], [b.north, b.east])

export function ResultMap(props: ResultMapProps) {
  const { campus, distance, pins, loading, rooms, travelMode, areaBounds, hoveredPropertyId, selectedPropertyId, legend } = props
  const { t, i18n } = useTranslation()
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const overlayRef = useRef<L.LayerGroup | null>(null)
  const pinLayerRef = useRef<L.LayerGroup | null>(null)
  const pinElements = useRef(new Map<string, { el: HTMLElement; marker: L.Marker }>())
  const userAction = useRef(false)
  // Tăng lên sau mỗi lần bản đồ dừng di chuyển, để tính lại cụm ghim theo khung nhìn mới
  const [viewVersion, setViewVersion] = useState(0)
  // Người dùng đã tự kéo hoặc phóng bản đồ: hiện nút "Tìm trong khu vực này"
  const [moved, setMoved] = useState(false)

  const onSelect = useEffectEvent((id: string | null) => props.onSelect(id))
  const onPinHover = useEffectEvent((id: string | null) => props.onPinHover(id))

  // ---- Tạo bản đồ một lần ----
  useEffect(() => {
    const container = containerRef.current!
    const map = L.map(container, { zoomControl: false, minZoom: 10, maxZoom: 18, zoomSnap: 0.5 }).setView(HCMC, 12)
    map.attributionControl.setPrefix(false)
    L.tileLayer(TILE_URL, { attribution: TILE_ATTRIBUTION, maxZoom: 19, className: styles.tiles }).addTo(map)
    overlayRef.current = L.layerGroup().addTo(map)
    pinLayerRef.current = L.layerGroup().addTo(map)

    // Chỉ thao tác của người dùng (kéo, cuộn chuột, chạm) mới tính là "đã di chuyển"; fitBounds trong code thì không
    const markUser = () => (userAction.current = true)
    container.addEventListener('pointerdown', markUser)
    container.addEventListener('wheel', markUser, { passive: true })
    map.on('moveend', () => {
      setViewVersion((v) => v + 1)
      if (userAction.current) setMoved(true)
      userAction.current = false
    })
    map.on('click', () => onSelect(null))

    // Khung bản đồ đổi kích thước (bật tắt bản đồ, xoay màn hình) thì Leaflet phải đo lại
    const resize = new ResizeObserver(() => map.invalidateSize())
    resize.observe(container)

    mapRef.current = map
    return () => {
      resize.disconnect()
      container.removeEventListener('pointerdown', markUser)
      container.removeEventListener('wheel', markUser)
      map.remove()
      mapRef.current = null
    }
  }, [])

  // ---- Đưa khung nhìn về vùng đang lọc (gọi từ nút "Về vị trí trường" và khi bộ lọc đổi) ----
  function recenter() {
    const map = mapRef.current
    if (!map) return
    if (areaBounds) map.fitBounds(toLatLngBounds(areaBounds), { padding: [24, 24] })
    else if (campus && distance?.kind === 'radius') {
      const center = L.latLng(campus.latitude, campus.longitude)
      map.fitBounds(L.latLngBounds(circleRing(center, distance.km * 1000)), { padding: [24, 24] })
    } else if (pins.length > 0) {
      const all = L.latLngBounds(pins.map((p) => [p.latitude, p.longitude] as L.LatLngTuple))
      if (campus) all.extend([campus.latitude, campus.longitude])
      map.fitBounds(all, { padding: [48, 48], maxZoom: 16 })
    } else if (campus) map.setView([campus.latitude, campus.longitude], 14)
    else map.setView(HCMC, 12)
    setMoved(false)
  }
  const fitView = useEffectEvent(recenter)

  // ---- Trường, vòng bán kính, khung khu vực ----
  const distanceKey = distance ? `${distance.kind}-${distance.kind === 'radius' ? distance.km : distance.minutes}` : 'none'
  const boundsKey = areaBounds ? [areaBounds.north, areaBounds.south, areaBounds.east, areaBounds.west].join(',') : ''
  useEffect(() => {
    const overlay = overlayRef.current!
    overlay.clearLayers()
    if (campus) {
      const center = L.latLng(campus.latitude, campus.longitude)
      if (distance?.kind === 'radius') {
        const ring = circleRing(center, distance.km * 1000)
        const world: L.LatLngTuple[] = [[-85, -180], [85, -180], [85, 180], [-85, 180]]
        // Phủ mờ phần ngoài bán kính để vùng đang lọc nổi lên
        L.polygon([world, ring], { stroke: false, fillColor: '#0E1222', fillOpacity: 0.09, interactive: false }).addTo(overlay)
        L.polygon(ring, { color: '#3E47C4', weight: 2, dashArray: '6 6', fill: false, interactive: false }).addTo(overlay)
      }
      L.marker(center, {
        icon: L.divIcon({
          className: styles.campusIcon,
          html: `<span class="${styles.campusDot}">${CAP_SVG}</span><span class="${styles.campusLabel}">${escapeHtml(schoolShort(campus))}</span>`,
          iconSize: [0, 0],
        }),
        interactive: false,
        keyboard: false,
        zIndexOffset: 2000,
      }).addTo(overlay)
    }
    if (areaBounds) {
      L.rectangle(toLatLngBounds(areaBounds), { color: '#7B3FCB', weight: 2, dashArray: '6 6', fill: false, interactive: false }).addTo(overlay)
    }
    fitView()
    // campus?.id thay cho cả object: chỉ vẽ lại khi đổi trường, không phải mỗi lần tải lại danh sách trường
  }, [campus?.id, distanceKey, boundsKey]) // eslint-disable-line react-hooks/exhaustive-deps

  // Không có vòng bán kính hay khung khu vực để bám: lần đầu có ghim thì đưa khung nhìn tới các ghim
  const pinsKey = pins.length ? `${pins.length}-${pins[0].propertyId}` : ''
  useEffect(() => {
    if (!moved && !areaBounds && distance?.kind !== 'radius' && pins.length > 0) fitView()
  }, [pinsKey]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Ghim và cụm ghim ----
  const index = useMemo(() => {
    const sc = new Supercluster<PinProps>({ radius: 56, maxZoom: 16 })
    sc.load(pins.map((pin) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [pin.longitude, pin.latitude] }, properties: { pin } })))
    return sc
  }, [pins])

  const highlight = useEffectEvent(() => {
    for (const [id, { el, marker }] of pinElements.current) {
      const on = id === hoveredPropertyId || id === selectedPropertyId
      el.classList.toggle(styles.pinOn, on)
      marker.setZIndexOffset(on ? 1000 : 0)
    }
  })

  useEffect(() => {
    const map = mapRef.current!
    const layer = pinLayerRef.current!
    layer.clearLayers()
    pinElements.current.clear()
    const b = map.getBounds()
    const clusters = index.getClusters([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], Math.floor(map.getZoom()))

    for (const feature of clusters) {
      const [lng, lat] = feature.geometry.coordinates
      const props = feature.properties
      if ('cluster' in props && props.cluster) {
        const count = props.point_count
        const marker = L.marker([lat, lng], {
          icon: L.divIcon({
            className: styles.markerIcon,
            html: `<button type="button" class="${styles.cluster}" aria-label="${escapeHtml(t('search.map.cluster', { count }))}">${count}</button>`,
            iconSize: [0, 0],
          }),
          keyboard: false,
        })
        marker.on('click', () => {
          userAction.current = true
          map.flyTo([lat, lng], Math.min(index.getClusterExpansionZoom(props.cluster_id), 18), { duration: 0.4 })
        })
        marker.addTo(layer)
      } else {
        const { pin } = props as PinProps
        const label = t('search.map.pin', { name: pin.propertyName, count: pin.roomCount, price: formatMillions(pin.minRent) })
        const marker = L.marker([lat, lng], {
          icon: L.divIcon({
            className: styles.markerIcon,
            html: `<button type="button" class="${styles.pin}${pin.hasFeatured ? ` ${styles.pinFeatured}` : ''}" aria-label="${escapeHtml(label)}">${formatRentShort(pin.minRent)}</button>`,
            iconSize: [0, 0],
          }),
          keyboard: false,
          riseOnHover: true,
        })
        marker.on('click', () => onSelect(pin.propertyId))
        marker.on('mouseover', () => onPinHover(pin.propertyId))
        marker.on('mouseout', () => onPinHover(null))
        marker.addTo(layer)
        const el = marker.getElement()?.firstElementChild
        if (el instanceof HTMLElement) pinElements.current.set(pin.propertyId, { el, marker })
      }
    }
    highlight()
    // Ghim là HTML dựng sẵn: đổi ngôn ngữ thì vẽ lại để nhãn và giá theo ngôn ngữ mới
  }, [index, viewVersion, i18n.language]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => highlight(), [hoveredPropertyId, selectedPropertyId])

  // ---- Nút điều khiển ----
  function zoom(delta: number) {
    userAction.current = true
    if (delta > 0) mapRef.current?.zoomIn()
    else mapRef.current?.zoomOut()
  }

  function searchHere() {
    const b = mapRef.current!.getBounds()
    props.onSearchArea({ north: b.getNorth(), south: b.getSouth(), east: b.getEast(), west: b.getWest() })
    setMoved(false)
  }

  const selectedPin = pins.find((p) => p.propertyId === selectedPropertyId) ?? null
  // Phòng rẻ nhất của dãy này trong trang đang xem (giá trên ghim là giá thấp nhất của cả dãy)
  const room = selectedPin
    ? rooms.filter((r) => r.propertyId === selectedPin.propertyId).sort((a, b) => a.monthlyRent - b.monthlyRent)[0]
    : undefined
  const dockTravel = room ? travelText(room, travelMode) : null

  return (
    <div className={styles.frame}>
      <div ref={containerRef} className={styles.map} role="region" aria-label={t('search.map.region')} />

      {moved && (
        <button type="button" className={styles.areaBtn} onClick={searchHere}>
          <Icon name="refresh" size={16} strokeWidth={2.2} /> {t('search.map.searchArea')}
        </button>
      )}
      {loading && <span className={styles.loading}>{t('search.map.loading')}</span>}

      <div className={styles.zoom}>
        <button type="button" aria-label={t('search.map.zoomIn')} onClick={() => zoom(1)}>
          <Icon name="plus" size={18} />
        </button>
        <button type="button" aria-label={t('search.map.zoomOut')} onClick={() => zoom(-1)}>
          <Icon name="minus" size={18} />
        </button>
      </div>
      <button type="button" className={styles.locate} aria-label={campus ? t('search.map.locateCampus') : t('search.map.locateResults')} onClick={recenter}>
        <Icon name="locate" size={18} />
      </button>

      {selectedPin ? (
        <div className={`glass ${styles.dock}`} role="region" aria-label={t('search.map.dock')}>
          {room ? (
            <>
              <div className={styles.dockPhoto}>{room.coverImageUrl && <Photo src={room.coverImageUrl} alt={room.title} />}</div>
              <div className={styles.dockBody}>
                <span className={styles.dockPrice}>
                  {formatMillions(room.monthlyRent)}
                  <span>{t('common.perMonth')}</span>
                </span>
                <span className={styles.dockTitle}>{room.title}</span>
                {dockTravel && (
                  <span className={styles.dockTravel}>
                    {dockTravel.text} {dockTravel.estimated && <span>{t('common.estimated')}</span>}
                  </span>
                )}
                <span className={styles.dockLinks}>
                  <Link to={paths.room(room.id)} className={styles.dockLink}>
                    {t('common.viewDetails')} <Icon name="arrow" size={15} strokeWidth={2.2} />
                  </Link>
                  {selectedPin.roomCount > 1 && (
                    <span className={styles.dockMore}>
                      {t('search.map.dockMore', { count: selectedPin.roomCount, price: formatMillions(selectedPin.minRent) })}
                    </span>
                  )}
                </span>
              </div>
            </>
          ) : (
            <div className={styles.dockBody}>
              <span className={styles.dockTitle}>{selectedPin.propertyName}</span>
              <span className={styles.dockMore}>
                {t('search.map.dockSummary', { count: selectedPin.roomCount, price: formatMillions(selectedPin.minRent) })}
              </span>
              <button
                type="button"
                className={styles.dockLink}
                onClick={() => {
                  // Khung nhỏ quanh ghim: danh sách chỉ còn các phòng của dãy này (và dãy sát bên, nếu có)
                  const d = 0.0006
                  props.onSearchArea({
                    north: selectedPin.latitude + d,
                    south: selectedPin.latitude - d,
                    east: selectedPin.longitude + d,
                    west: selectedPin.longitude - d,
                  })
                }}
              >
                {t('search.map.dockRooms')} <Icon name="arrow" size={15} strokeWidth={2.2} />
              </button>
            </div>
          )}
          <button type="button" className={styles.dockClose} aria-label={t('search.map.dockClose')} onClick={() => props.onSelect(null)}>
            <Icon name="x" size={14} strokeWidth={2.4} />
          </button>
        </div>
      ) : (
        <div className={`glass ${styles.legend}`}>{legend}</div>
      )}
    </div>
  )
}
