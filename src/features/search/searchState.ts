// Trạng thái màn Tìm kiếm nằm trên URL (?truong=...&pham-vi=km-3&gia=duoi-3...), để:
// - bấm Quay lại, tải lại trang hay gửi link cho bạn đều giữ nguyên bộ lọc;
// - trang chủ chỉ cần dựng URL là mở đúng kết quả.
// File này chỉ có hàm thuần: đọc URL → SearchState → tham số gửi backend. Không đụng giao diện.

import type { RoomType, TravelMode } from '@/types/room'
import type { RoomSearchQuery, RoomSort } from '@/types/search'
import { ROOM_TYPES, TRAVEL_MODES } from '@/lib/labels'
import { SEARCH_RADIUS_KM, TRAVEL_MINUTES } from '@/lib/rules'

export type RadiusKm = (typeof SEARCH_RADIUS_KM)[number]
export type TravelMinutes = (typeof TRAVEL_MINUTES)[number]

/** Giới hạn theo khoảng cách tới trường: bán kính đường chim bay, hoặc thời gian đi (FR-SRCH-03) */
export type Distance = { kind: 'radius'; km: RadiusKm } | { kind: 'time'; minutes: TravelMinutes; mode: TravelMode }

export type Bounds = { north: number; south: number; east: number; west: number }

// Chữ hiển thị của các lựa chọn nằm ở src/i18n/locales, mục search.options (theo `value` hoặc `key`)

// Backend lọc giá và diện tích gồm cả hai đầu (MonthlyRent >= minRent, <= maxRent: SearchRepositories.cs), nên các mức phải
// không chồng lên nhau: phòng đúng 3 triệu chỉ thuộc "3 – 5 triệu", không lọt vào "Dưới 3 triệu".
// Giá là số nguyên đồng; diện tích lưu 1 chữ số thập phân (numeric(5,1)), nên "dưới 15 m²" là tối đa 14,9 m².
export const PRICE_PRESETS = [
  { value: 'duoi-2', max: 1_999_999 },
  { value: 'duoi-3', max: 2_999_999 },
  { value: '3-5', min: 3_000_000, max: 5_000_000 },
  { value: 'tren-5', min: 5_000_001 },
] as const
export type PriceValue = (typeof PRICE_PRESETS)[number]['value']

export const AREA_PRESETS = [
  { value: 'duoi-15', max: 14.9 },
  { value: '15-25', min: 15, max: 24.9 },
  { value: '25-35', min: 25, max: 34.9 },
  { value: 'tren-35', min: 35 },
] as const
export type AreaValue = (typeof AREA_PRESETS)[number]['value']

/** 4 nghĩa là "từ 4 người" */
export const OCCUPANT_OPTIONS = [1, 2, 3, 4] as const

export const GENDER_OPTIONS = [
  { value: 'Male', slug: 'nam' },
  { value: 'Female', slug: 'nu' },
] as const

export const RULE_OPTIONS = [
  { key: 'noCurfew', slug: 'gio-tu-do' },
  { key: 'notSharedWithLandlord', slug: 'khong-chung-chu' },
  { key: 'allowPets', slug: 'thu-cung' },
] as const
export type RuleKey = (typeof RULE_OPTIONS)[number]['key']

export const SORT_OPTIONS = [
  { value: 'newest', slug: 'moi' },
  { value: 'price_asc', slug: 'gia-tang' },
  { value: 'price_desc', slug: 'gia-giam' },
  { value: 'nearest', slug: 'gan' },
  { value: 'rating', slug: 'danh-gia' },
] as const satisfies readonly { value: RoomSort; slug: string }[]

/** Các khu ở trang chủ (mục "Bạn học ở khu nào?"). Backend không có khái niệm "khu" nên FE đổi thành khung bản đồ */
export const ZONES = [
  { slug: 'lang-dai-hoc', bounds: { north: 10.895, south: 10.855, east: 106.815, west: 106.78 } },
  { slug: 'khu-cong-nghe-cao', bounds: { north: 10.865, south: 10.82, east: 106.835, west: 106.78 } },
  { slug: 'ly-thuong-kiet', bounds: { north: 10.788, south: 10.758, east: 106.672, west: 106.645 } },
  { slug: 'trung-tam', bounds: { north: 10.792, south: 10.765, east: 106.71, west: 106.683 } },
] as const
export type ZoneSlug = (typeof ZONES)[number]['slug']

export interface SearchState {
  /** Từ khóa: tên đường, phường, tên dãy trọ... */
  q: string
  campusId: string | null
  /**
   * null: không chọn bán kính hay thời gian đi. Nếu đã chọn trường thì backend vẫn chỉ trả phòng có dữ liệu đường đi tới
   * trường đó, tức trong 10 km (BR-22, SearchRepositories.cs)
   */
  distance: Distance | null
  price: PriceValue | null
  area: AreaValue | null
  roomTypes: RoomType[]
  /** Số người sẽ ở */
  occupants: number | null
  gender: 'Male' | 'Female' | null
  amenityIds: number[]
  noCurfew: boolean
  notSharedWithLandlord: boolean
  allowPets: boolean
  /** Khu chọn từ trang chủ (slug trong ZONES) */
  zone: ZoneSlug | null
  /** Khung bản đồ sau khi bấm "Tìm trong khu vực này" */
  bounds: Bounds | null
  sort: RoomSort
  page: number
  /** Có hiện bản đồ không. null: theo màn hình (máy tính hiện, điện thoại ẩn) */
  showMap: boolean | null
}

export const EMPTY_STATE: SearchState = {
  q: '',
  campusId: null,
  distance: null,
  price: null,
  area: null,
  roomTypes: [],
  occupants: null,
  gender: null,
  amenityIds: [],
  noCurfew: false,
  notSharedWithLandlord: false,
  allowPets: false,
  zone: null,
  bounds: null,
  sort: 'newest',
  page: 1,
  showMap: null,
}

const MODE_SLUG: Record<TravelMode, string> = { motorbike: 'xe-may', bike: 'xe-dap', walk: 'di-bo' }

function includes<T>(list: readonly T[], value: unknown): value is T {
  return list.includes(value as T)
}

/** "km-3" | "xe-may-15" | "xe-dap-10" | "di-bo-20" */
export function parseDistance(raw: string | null): Distance | null {
  if (!raw) return null
  const km = /^km-(\d+)$/.exec(raw)
  if (km) {
    const value = Number(km[1])
    return includes(SEARCH_RADIUS_KM, value) ? { kind: 'radius', km: value } : null
  }
  const time = /^([a-z-]+)-(\d+)$/.exec(raw)
  if (!time) return null
  const mode = TRAVEL_MODES.find((m) => MODE_SLUG[m] === time[1])
  const minutes = Number(time[2])
  return mode && includes(TRAVEL_MINUTES, minutes) ? { kind: 'time', minutes, mode } : null
}

export function distanceSlug(distance: Distance): string {
  return distance.kind === 'radius' ? `km-${distance.km}` : `${MODE_SLUG[distance.mode]}-${distance.minutes}`
}

function parseList(raw: string | null): string[] {
  return raw ? raw.split(',').map((s) => s.trim()).filter(Boolean) : []
}

/** Cùng điều kiện với SearchValidator: đủ bốn cạnh, nam < bắc, tây < đông, vĩ độ trong ±90, kinh độ trong ±180 */
function parseBounds(raw: string | null): Bounds | null {
  const parts = parseList(raw).map(Number)
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return null
  const [north, south, east, west] = parts
  const valid = south < north && west < east && south >= -90 && north <= 90 && west >= -180 && east <= 180
  return valid ? { north, south, east, west } : null
}

/** Mã cơ sở trường là Guid (route và tham số của backend đều kiểm tra); link sửa tay sai dạng thì bỏ qua */
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function parseSearch(params: URLSearchParams): SearchState {
  const price = params.get('gia')
  const area = params.get('dien-tich')
  const occupants = Number(params.get('so-nguoi'))
  const gender = GENDER_OPTIONS.find((g) => g.slug === params.get('gioi-tinh'))
  const zone = ZONES.find((z) => z.slug === params.get('khu'))
  const sort = SORT_OPTIONS.find((s) => s.slug === params.get('sap-xep'))
  const page = Number(params.get('trang'))
  const view = params.get('che-do')

  return {
    q: params.get('q')?.trim().slice(0, 200) ?? '',
    campusId: GUID.test(params.get('truong') ?? '') ? params.get('truong') : null,
    distance: parseDistance(params.get('pham-vi')),
    price: PRICE_PRESETS.find((p) => p.value === price)?.value ?? null,
    area: AREA_PRESETS.find((a) => a.value === area)?.value ?? null,
    roomTypes: parseList(params.get('loai')).filter((t): t is RoomType => includes(ROOM_TYPES, t)),
    occupants: (OCCUPANT_OPTIONS as readonly number[]).includes(occupants) ? occupants : null,
    gender: gender?.value ?? null,
    amenityIds: parseList(params.get('tien-ich')).map(Number).filter((n) => Number.isInteger(n) && n > 0),
    noCurfew: params.get('gio-tu-do') === '1',
    notSharedWithLandlord: params.get('khong-chung-chu') === '1',
    allowPets: params.get('thu-cung') === '1',
    zone: zone?.slug ?? null,
    bounds: parseBounds(params.get('vung')),
    sort: sort?.value ?? 'newest',
    page: Number.isInteger(page) && page >= 1 && page <= 1000 ? page : 1,
    showMap: view === 'ban-do' ? true : view === 'danh-sach' ? false : null,
  }
}

/** Ngược lại với parseSearch; giá trị mặc định thì bỏ khỏi URL cho gọn */
export function serializeSearch(s: SearchState): URLSearchParams {
  const p = new URLSearchParams()
  if (s.q) p.set('q', s.q)
  if (s.campusId) p.set('truong', s.campusId)
  if (s.distance) p.set('pham-vi', distanceSlug(s.distance))
  if (s.price) p.set('gia', s.price)
  if (s.area) p.set('dien-tich', s.area)
  if (s.roomTypes.length) p.set('loai', s.roomTypes.join(','))
  if (s.occupants) p.set('so-nguoi', String(s.occupants))
  if (s.gender) p.set('gioi-tinh', GENDER_OPTIONS.find((g) => g.value === s.gender)!.slug)
  if (s.amenityIds.length) p.set('tien-ich', s.amenityIds.join(','))
  for (const rule of RULE_OPTIONS) if (s[rule.key]) p.set(rule.slug, '1')
  if (s.zone) p.set('khu', s.zone)
  if (s.bounds) p.set('vung', [s.bounds.north, s.bounds.south, s.bounds.east, s.bounds.west].map((n) => n.toFixed(5)).join(','))
  if (s.sort !== 'newest') p.set('sap-xep', SORT_OPTIONS.find((o) => o.value === s.sort)!.slug)
  if (s.page > 1) p.set('trang', String(s.page))
  if (s.showMap !== null) p.set('che-do', s.showMap ? 'ban-do' : 'danh-sach')
  return p
}

/** Khung bản đồ đang lọc: vùng người dùng tự chọn, hoặc khu chọn từ trang chủ */
export function activeBounds(s: SearchState): Bounds | null {
  return s.bounds ?? ZONES.find((z) => z.slug === s.zone)?.bounds ?? null
}

/** Đổi sang tham số của GET /api/rooms, theo đúng quy tắc của backend (xem RoomSearchQuery) */
export function toRoomQuery(s: SearchState): RoomSearchQuery {
  const price = PRICE_PRESETS.find((p) => p.value === s.price)
  const area = AREA_PRESETS.find((a) => a.value === s.area)
  const bounds = activeBounds(s)
  const hasCampus = s.campusId !== null
  return {
    q: s.q || undefined,
    minRent: price && 'min' in price ? price.min : undefined,
    maxRent: price && 'max' in price ? price.max : undefined,
    minArea: area && 'min' in area ? area.min : undefined,
    maxArea: area && 'max' in area ? area.max : undefined,
    roomTypes: s.roomTypes.length ? s.roomTypes : undefined,
    amenityIds: s.amenityIds.length ? s.amenityIds : undefined,
    occupants: s.occupants ?? undefined,
    gender: s.gender ?? undefined,
    noCurfew: s.noCurfew || undefined,
    notSharedWithLandlord: s.notSharedWithLandlord || undefined,
    allowPets: s.allowPets || undefined,
    campusId: s.campusId ?? undefined,
    // Bán kính, thời gian đi và "gần trường nhất" đều cần chọn trường (backend báo lỗi nếu thiếu)
    radiusKm: hasCampus && s.distance?.kind === 'radius' ? s.distance.km : undefined,
    maxMinutes: hasCampus && s.distance?.kind === 'time' ? s.distance.minutes : undefined,
    travelMode: hasCampus && s.distance?.kind === 'time' ? s.distance.mode : undefined,
    ...(bounds ?? {}),
    sort: s.sort === 'nearest' && !hasCampus ? 'newest' : s.sort,
    page: s.page,
  }
}

/** Số điều kiện trong "Bộ lọc khác" (hiện trên nút) */
export function moreFilterCount(s: SearchState): number {
  return (
    s.roomTypes.length +
    s.amenityIds.length +
    (s.area ? 1 : 0) +
    (s.occupants ? 1 : 0) +
    (s.gender ? 1 : 0) +
    RULE_OPTIONS.filter((r) => s[r.key]).length
  )
}

/** Bước nới rộng tiếp theo: 3 km → 5 km, 15 phút → 20 phút. null khi đã rộng nhất */
export function widerDistance(d: Distance): Distance | null {
  if (d.kind === 'radius') {
    const km = SEARCH_RADIUS_KM.find((k) => k > d.km)
    return km ? { kind: 'radius', km } : null
  }
  const minutes = TRAVEL_MINUTES.find((m) => m > d.minutes)
  return minutes ? { ...d, minutes } : null
}
