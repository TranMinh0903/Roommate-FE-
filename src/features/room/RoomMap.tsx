import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { CampusTravel } from '@/types/room'
import { schoolShort } from '@/lib/labels'
import styles from './RoomMap.module.css'

const TILE_URL = import.meta.env.VITE_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const TILE_ATTRIBUTION =
  import.meta.env.VITE_MAP_ATTRIBUTION || '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>'
const HOME_SVG =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/></svg>'
const CAP_SVG =
  '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 9 12 4l10 5-10 5Z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/></svg>'

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!)
}

type RoomMapProps = {
  latitude: number
  longitude: number
  /** Cơ sở trường gần nhất, vẽ ghim thứ hai và đường nét đứt nối tới phòng */
  campus: (CampusTravel & { latitude: number; longitude: number }) | null
}

// Bản đồ nhỏ ở trang chi tiết: vị trí dãy trọ và trường gần nhất. Không cuộn chuột để phóng (tránh kẹt khi cuộn trang).
export function RoomMap({ latitude, longitude, campus }: RoomMapProps) {
  const { t, i18n } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const map = L.map(ref.current!, { scrollWheelZoom: false, zoomControl: true, attributionControl: true })
    map.attributionControl.setPrefix(false)
    L.tileLayer(TILE_URL, { attribution: TILE_ATTRIBUTION, maxZoom: 19 }).addTo(map)
    const room = L.latLng(latitude, longitude)
    L.marker(room, {
      icon: L.divIcon({ className: styles.icon, html: `<span class="${styles.home}">${HOME_SVG}</span><span class="${styles.label}">${escapeHtml(t('room.location.thisRoom'))}</span>`, iconSize: [0, 0] }),
      keyboard: false,
      interactive: false,
      zIndexOffset: 1000,
    }).addTo(map)
    if (campus) {
      const c = L.latLng(campus.latitude, campus.longitude)
      L.polyline([room, c], { color: '#3E47C4', weight: 3, dashArray: '2 8', lineCap: 'round', interactive: false }).addTo(map)
      L.marker(c, {
        icon: L.divIcon({ className: styles.icon, html: `<span class="${styles.campus}">${CAP_SVG}</span><span class="${styles.label}">${escapeHtml(schoolShort(campus))}</span>`, iconSize: [0, 0] }),
        keyboard: false,
        interactive: false,
      }).addTo(map)
      map.fitBounds(L.latLngBounds([room, c]), { padding: [56, 56], maxZoom: 16 })
    } else map.setView(room, 16)
    return () => {
      map.remove()
    }
  }, [latitude, longitude, campus, t, i18n.language])

  return <div ref={ref} className={styles.map} role="img" aria-label={t('room.location.mapLabel')} />
}
