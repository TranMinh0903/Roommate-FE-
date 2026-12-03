// Chữ hiển thị cho các giá trị tiếng Anh của backend (loại phòng, tiện ích, phương tiện...).
// Backend chỉ lưu tiếng Anh; chữ tiếng Việt và tiếng Anh nằm ở src/i18n/locales, mục `labels`.

import i18n from '@/i18n'
import type { Amenity, Campus, GenderRestriction, RoomType, TravelMode } from '@/types/room'

export const ROOM_TYPES: RoomType[] = ['BoardingRoom', 'MiniApartment', 'Dormitory', 'WholeHouse']
export const TRAVEL_MODES: TravelMode[] = ['motorbike', 'bike', 'walk']

export function roomTypeLabel(type: RoomType): string {
  return i18n.t(`labels.roomType.${type}`)
}

/** "xe máy", "xe đạp", "đi bộ" (chữ thường, để ghép vào câu) */
export function travelModeLabel(mode: TravelMode): string {
  return i18n.t(`labels.travelMode.${mode}`)
}

export function genderLabel(gender: GenderRestriction): string {
  return i18n.t(`labels.gender.${gender}`)
}

/** Theo `code` trong bảng amenities. Tiện ích Admin mới thêm mà chưa có bản dịch thì hiện tên tiếng Anh của backend */
export function amenityLabel(amenity: Pick<Amenity, 'code' | 'name'>): string {
  const key = `labels.amenity.${amenity.code}`
  return i18n.exists(key) ? i18n.t(key as 'labels.amenity.wifi') : amenity.name
}

/** "ĐH FPT" (tên viết tắt), không có thì tên trường đầy đủ */
export function schoolShort(campus: Pick<Campus, 'schoolName' | 'schoolShortName'>): string {
  return campus.schoolShortName?.trim() || campus.schoolName
}

/** "ĐH Bách Khoa · Cơ sở 1" */
export function campusLabel(campus: Pick<Campus, 'schoolName' | 'schoolShortName' | 'name'>): string {
  return `${schoolShort(campus)} · ${campus.name}`
}

/** "xe máy" → "Xe máy" (đầu câu, nút bấm) */
export function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1)
}
