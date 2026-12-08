import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Icon } from '@/components/ui/Icon'
import styles from './LocationPicker.module.css'

const TILE_URL = import.meta.env.VITE_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const TILE_ATTRIBUTION =
  import.meta.env.VITE_MAP_ATTRIBUTION || '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>'
const HOME_SVG =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/></svg>'

/** Tâm bản đồ khi chưa ghim: theo tỉnh đang chọn (backend không có tọa độ tỉnh, xã), còn lại cả nước */
const PROVINCE_CENTERS: Record<string, [number, number, number]> = {
  '79': [10.7769, 106.7009, 12],
  '01': [21.0285, 105.8542, 12],
  '48': [16.0544, 108.2022, 12],
  '75': [10.9574, 106.8427, 12],
}
const VIETNAM: [number, number, number] = [16.0, 106.5, 5]

type LocationPickerProps = {
  latitude: number | null
  longitude: number | null
  provinceCode: string
  onChange: (latitude: number, longitude: number) => void
  invalid?: boolean
  describedBy?: string
}

/** Làm tròn 6 chữ số thập phân (khoảng 10 cm), đủ cho vị trí cổng nhà trọ */
const round = (n: number) => Math.round(n * 1e6) / 1e6

// Ghim vị trí dãy trọ (BR-13): bấm vào bản đồ để đặt ghim, kéo ghim cho đúng cổng; hoặc lấy vị trí hiện tại của máy.
// Cùng kiểu bản đồ với trang chi tiết phòng (Leaflet, ô bản đồ OpenStreetMap). Backend không có dịch vụ tìm tọa độ theo địa chỉ
// nên chủ trọ tự ghim.
export function LocationPicker({ latitude, longitude, provinceCode, onChange, invalid, describedBy }: LocationPickerProps) {
  const { t } = useTranslation()
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const marker = useRef<L.Marker | null>(null)
  const [locating, setLocating] = useState(false)
  const [locateError, setLocateError] = useState(false)
  const pick = useEffectEvent((lat: number, lng: number) => onChange(round(lat), round(lng)))
  const pinned = latitude !== null && longitude !== null

  // Tạo bản đồ một lần
  useEffect(() => {
    const m = L.map(box.current!, { scrollWheelZoom: false, zoomControl: true, attributionControl: true })
    m.attributionControl.setPrefix(false)
    L.tileLayer(TILE_URL, { attribution: TILE_ATTRIBUTION, maxZoom: 19 }).addTo(m)
    m.on('click', (e: L.LeafletMouseEvent) => pick(e.latlng.lat, e.latlng.lng))
    map.current = m
    // Bản đồ nằm trong hộp thoại đang mở dần: tính lại kích thước khi khung đổi cỡ
    const observer = new ResizeObserver(() => m.invalidateSize())
    observer.observe(box.current!)
    return () => {
      observer.disconnect()
      m.remove()
      map.current = null
      marker.current = null
    }
  }, [])

  // Ghim theo giá trị hiện tại; chưa ghim thì nhìn về tỉnh đang chọn
  useEffect(() => {
    const m = map.current
    if (!m) return
    if (latitude === null || longitude === null) {
      marker.current?.remove()
      marker.current = null
      const [lat, lng, zoom] = PROVINCE_CENTERS[provinceCode] ?? VIETNAM
      m.setView([lat, lng], zoom)
      return
    }
    const at = L.latLng(latitude, longitude)
    if (!marker.current) {
      marker.current = L.marker(at, {
        draggable: true,
        icon: L.divIcon({ className: styles.icon, html: `<span class="${styles.pin}">${HOME_SVG}</span>`, iconSize: [0, 0] }),
        keyboard: false,
      }).addTo(m)
      marker.current.on('dragend', () => {
        const p = marker.current!.getLatLng()
        pick(p.lat, p.lng)
      })
      // Bản đồ mới tạo chưa có mức phóng (getZoom trả undefined)
      const zoom = m.getZoom()
      m.setView(at, Number.isFinite(zoom) ? Math.max(zoom, 16) : 16)
    } else {
      marker.current.setLatLng(at)
      if (!m.getBounds().contains(at)) m.panTo(at)
    }
  }, [latitude, longitude, provinceCode])

  function locate() {
    if (!navigator.geolocation) {
      setLocateError(true)
      return
    }
    setLocating(true)
    setLocateError(false)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        onChange(round(pos.coords.latitude), round(pos.coords.longitude))
        map.current?.setView([pos.coords.latitude, pos.coords.longitude], 17)
      },
      () => {
        setLocating(false)
        setLocateError(true)
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    )
  }

  return (
    <div className={invalid ? `${styles.wrap} ${styles.invalid}` : styles.wrap}>
      <div ref={box} className={styles.map} role="application" aria-label={t('properties.form.map.label')} aria-describedby={describedBy} />
      <div className={styles.bar}>
        <span className={styles.caption}>
          <Icon name="pin" size={15} />
          {pinned ? t('properties.form.map.pinned') : t('properties.form.map.empty')}
        </span>
        <button type="button" className={styles.locate} onClick={locate} disabled={locating}>
          <Icon name="locate" size={15} />
          {locating ? t('properties.form.map.locating') : t('properties.form.map.locate')}
        </button>
      </div>
      {locateError && <span className={styles.note}>{t('properties.form.map.locateFailed')}</span>}
    </div>
  )
}
