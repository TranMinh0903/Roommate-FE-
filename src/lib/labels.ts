// Chữ tiếng Việt cho các giá trị tiếng Anh của backend (loại phòng, tiện ích, phương tiện...).
// Backend chỉ lưu tiếng Anh (README backend, mục "Ngôn ngữ của dữ liệu"), FE dịch ở đây.

import type { Amenity, Campus, RoomType, TravelMode } from '@/types/room'

export const ROOM_TYPE_LABEL: Record<RoomType, string> = {
  BoardingRoom: 'Phòng trọ',
  MiniApartment: 'Căn hộ mini',
  Dormitory: 'Ký túc xá',
  WholeHouse: 'Nhà nguyên căn',
}

export const ROOM_TYPES = Object.keys(ROOM_TYPE_LABEL) as RoomType[]

export const TRAVEL_MODE_LABEL: Record<TravelMode, string> = {
  motorbike: 'xe máy',
  bike: 'xe đạp',
  walk: 'đi bộ',
}

export const TRAVEL_MODES = Object.keys(TRAVEL_MODE_LABEL) as TravelMode[]

/** Theo `code` trong bảng amenities (database/schema.sql của backend) */
const AMENITY_LABEL: Record<string, string> = {
  air_conditioner: 'Máy lạnh',
  private_bathroom: 'WC riêng',
  loft: 'Gác lửng',
  parking: 'Chỗ để xe',
  wifi: 'Wi-Fi',
  washing_machine: 'Máy giặt',
  kitchen: 'Bếp',
  fridge: 'Tủ lạnh',
  water_heater: 'Nóng lạnh',
  wardrobe: 'Tủ quần áo',
  bed: 'Giường',
  window: 'Cửa sổ',
  balcony: 'Ban công',
  elevator: 'Thang máy',
  security_camera: 'Camera an ninh',
  fingerprint_lock: 'Khóa vân tay',
}

/** Tiện ích Admin mới thêm mà chưa có bản dịch thì hiện tên tiếng Anh */
export function amenityLabel(amenity: Pick<Amenity, 'code' | 'name'>): string {
  return AMENITY_LABEL[amenity.code] ?? amenity.name
}

/** "ĐH FPT" (tên viết tắt), không có thì tên trường đầy đủ */
export function schoolShort(campus: Pick<Campus, 'schoolName' | 'schoolShortName'>): string {
  return campus.schoolShortName?.trim() || campus.schoolName
}

/** "ĐH Bách Khoa · Cơ sở 1" */
export function campusLabel(campus: Pick<Campus, 'schoolName' | 'schoolShortName' | 'name'>): string {
  return `${schoolShort(campus)} · ${campus.name}`
}
