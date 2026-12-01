import type { RoomType, TravelMode } from './room'

export type RoomSort = 'newest' | 'price_asc' | 'price_desc' | 'rating' | 'nearest'

/**
 * Tham số của GET /api/rooms và GET /api/rooms/map (RoomSearchRequest của backend).
 * Quy tắc của backend (SearchValidator.cs):
 * - radiusKm, maxMinutes và sort=nearest đều cần campusId.
 * - Chỉ chọn một trong hai: radiusKm hoặc maxMinutes. Có maxMinutes thì phải có travelMode.
 * - north, south, east, west gửi đủ cả bốn, south < north, west < east.
 */
export interface RoomSearchQuery {
  q?: string
  provinceCode?: string
  wardId?: number
  minRent?: number
  maxRent?: number
  minArea?: number
  maxArea?: number
  roomTypes?: RoomType[]
  /** Phòng phải có đủ mọi tiện ích đã chọn */
  amenityIds?: number[]
  /** Số người sẽ ở: lấy phòng ở được từ chừng này người trở lên */
  occupants?: number
  /** Giới tính người ở: lấy phòng cho phép giới tính đó, kể cả phòng không giới hạn */
  gender?: 'Male' | 'Female'
  noCurfew?: boolean
  notSharedWithLandlord?: boolean
  allowPets?: boolean
  campusId?: string
  radiusKm?: 1 | 2 | 3 | 5 | 10
  maxMinutes?: 10 | 15 | 20 | 30
  travelMode?: TravelMode
  north?: number
  south?: number
  east?: number
  west?: number
  sort?: RoomSort
  page?: number
}
