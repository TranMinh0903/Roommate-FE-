import type { PagedResult } from '@/types/api'
import type { CampusTravel, MapPin, RoomSummary } from '@/types/room'
import type { RoomSearchQuery } from '@/types/search'
import { MAP_PIN_LIMIT, PAGE_SIZE } from '@/lib/rules'
import { campuses, type MockRoom } from './data'
import { read } from './db'
import { allMockRooms } from './landlord'

// Bản giả của GET /api/rooms và GET /api/rooms/map, lọc và sắp xếp giống backend
// (RoomSearchService.cs, SearchRepositories.cs) để giao diện chạy được khi chưa có backend.
// Phòng lấy từ allMockRooms (src/api/mock/landlord.ts): phòng sinh sẵn cộng phòng chủ trọ đăng; chỉ phòng Đã duyệt, Còn trống
// hoặc Sắp trống mới hiện (BR-20).

const TRAVEL_LIMIT_M = 10_000 // BR-22: chỉ tính thời gian đi cho trường trong 10 km

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number) {
  const rad = Math.PI / 180
  const dLat = (lat2 - lat1) * rad
  const dLng = (lng2 - lng1) * rad
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2
  return 2 * 6_371_000 * Math.asin(Math.sqrt(a))
}

/** Thời gian đi giả: đường đi dài hơn đường chim bay khoảng 1,2 đến 1,45 lần tùy hướng */
export function travelTo(room: MockRoom, campusId: string): CampusTravel | null {
  const c = campuses.find((x) => x.id === campusId)
  if (!c) return null
  const meters = haversineMeters(room.latitude, room.longitude, c.latitude, c.longitude)
  if (meters > TRAVEL_LIMIT_M) return null
  const roadKm = (meters / 1000) * (1.2 + 0.25 * Math.abs(Math.sin(room.latitude * 977 + room.longitude * 613)))
  return {
    campusId: c.id,
    schoolName: c.schoolName,
    schoolShortName: c.schoolShortName,
    campusName: c.name,
    straightLineMeters: Math.round(meters),
    walkMinutes: Math.max(1, Math.round(roadKm * 12)),
    bikeMinutes: Math.max(1, Math.round(roadKm * 4.6)),
    motorbikeMinutes: Math.max(2, Math.round(roadKm * 2.6 + 1)),
  }
}

/** Bỏ dấu và chữ hoa: "Tô Hiến Thành" → "to hien thanh" (backend làm bằng f_unaccent) */
function plain(text: string) {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
}

function matches(room: MockRoom, q: RoomSearchQuery): CampusTravel | null | false {
  if ((room.approvalStatus ?? 'Approved') !== 'Approved') return false
  if (room.status !== 'Available' && room.status !== 'AvailableSoon') return false
  if (q.q) {
    const haystack = plain(`${room.title} ${room.propertyName} ${room.addressLine} ${room.wardName} ${room.provinceName}`)
    const words = plain(q.q).match(/[\p{L}\p{N}]+/gu) ?? []
    // Mỗi từ khớp phần đầu của một từ trong tin (giống tsquery "tu:*" của backend)
    if (!words.every((w) => new RegExp(`(^|[^\\p{L}\\p{N}])${w}`, 'u').test(haystack))) return false
  }
  if (q.minRent !== undefined && room.monthlyRent < q.minRent) return false
  if (q.maxRent !== undefined && room.monthlyRent > q.maxRent) return false
  if (q.minArea !== undefined && room.areaM2 < q.minArea) return false
  if (q.maxArea !== undefined && room.areaM2 > q.maxArea) return false
  if (q.roomTypes?.length && !q.roomTypes.includes(room.roomType)) return false
  if (q.amenityIds?.length && !q.amenityIds.every((id) => room.amenityIds.includes(id))) return false
  if (q.occupants !== undefined && room.maxOccupants < q.occupants) return false
  if (q.gender && room.genderRestriction !== 'Any' && room.genderRestriction !== q.gender) return false
  if (q.noCurfew && room.hasCurfew) return false
  if (q.notSharedWithLandlord && room.sharedWithLandlord) return false
  if (q.allowPets && !room.allowPets) return false
  if (q.north !== undefined && q.south !== undefined && q.east !== undefined && q.west !== undefined) {
    if (room.latitude > q.north || room.latitude < q.south || room.longitude > q.east || room.longitude < q.west) return false
  }

  if (!q.campusId) return null
  const travel = travelTo(room, q.campusId)
  // Backend chỉ giữ phòng có dữ liệu đường đi tới trường (trong 10 km, BR-22), kể cả khi không chọn bán kính
  if (!travel) return false
  if (q.radiusKm !== undefined && (!travel || travel.straightLineMeters > q.radiusKm * 1000)) return false
  if (q.maxMinutes !== undefined) {
    const minutes = !travel ? null : q.travelMode === 'walk' ? travel.walkMinutes : q.travelMode === 'bike' ? travel.bikeMinutes : travel.motorbikeMinutes
    if (minutes === null || minutes > q.maxMinutes) return false
  }
  return travel
}

function filtered(q: RoomSearchQuery) {
  const result: { room: MockRoom; travel: CampusTravel | null }[] = []
  for (const room of read(allMockRooms)) {
    const travel = matches(room, q)
    if (travel !== false) result.push({ room, travel })
  }
  return result
}

export function toCard(
  { propertyName: _n, amenityIds: _a, hasCurfew: _c, sharedWithLandlord: _s, allowPets: _p, approvalStatus: _ap, ...card }: MockRoom,
  travel: CampusTravel | null,
): RoomSummary {
  return { ...card, campus: travel }
}

export function mockSearchRooms(q: RoomSearchQuery): PagedResult<RoomSummary> {
  const rows = filtered(q)
  const byNewest = (a: (typeof rows)[number], b: (typeof rows)[number]) =>
    Number(b.room.isFeatured) - Number(a.room.isFeatured) || b.room.updatedAt.localeCompare(a.room.updatedAt)
  const sorters = {
    newest: byNewest,
    price_asc: (a: (typeof rows)[number], b: (typeof rows)[number]) => a.room.monthlyRent - b.room.monthlyRent,
    price_desc: (a: (typeof rows)[number], b: (typeof rows)[number]) => b.room.monthlyRent - a.room.monthlyRent,
    // BR-21: phòng có từ 3 đánh giá xếp trước
    rating: (a: (typeof rows)[number], b: (typeof rows)[number]) =>
      Number(b.room.ratingCount >= 3) - Number(a.room.ratingCount >= 3) || b.room.ratingAverage - a.room.ratingAverage,
    nearest: (a: (typeof rows)[number], b: (typeof rows)[number]) =>
      (a.travel?.straightLineMeters ?? Infinity) - (b.travel?.straightLineMeters ?? Infinity),
  }
  rows.sort(sorters[q.sort ?? 'newest'])
  const page = q.page ?? 1
  const items = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((r) => toCard(r.room, r.travel))
  return { items, page, pageSize: PAGE_SIZE, totalCount: rows.length }
}

export function mockMapPins(q: RoomSearchQuery): MapPin[] {
  const pins = new Map<string, MapPin>()
  for (const { room } of filtered(q)) {
    const pin = pins.get(room.propertyId)
    if (pin) {
      pin.minRent = Math.min(pin.minRent, room.monthlyRent)
      pin.roomCount++
      pin.hasFeatured ||= room.isFeatured
    } else {
      pins.set(room.propertyId, {
        propertyId: room.propertyId,
        propertyName: room.propertyName,
        latitude: room.latitude,
        longitude: room.longitude,
        minRent: room.monthlyRent,
        roomCount: 1,
        hasFeatured: room.isFeatured,
      })
    }
  }
  // Giống SearchRepositories.GetMapPinsAsync: rẻ nhất trước (rồi theo mã dãy trọ), lấy tối đa 500 ghim
  return [...pins.values()].sort((a, b) => a.minRent - b.minRent || a.propertyId.localeCompare(b.propertyId)).slice(0, MAP_PIN_LIMIT)
}
