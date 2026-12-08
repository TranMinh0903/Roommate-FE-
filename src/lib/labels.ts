// Chữ hiển thị cho các giá trị tiếng Anh của backend (loại phòng, tiện ích, phương tiện...).
// Backend chỉ lưu tiếng Anh; chữ tiếng Việt và tiếng Anh nằm ở src/i18n/locales, mục `labels`.

import i18n from '@/i18n'
import type { Amenity, ApprovalStatus, Campus, GenderRestriction, RoomStatus, RoomType, TravelMode } from '@/types/room'
import type { FeeBillingType, WaterBillingType } from '@/types/roomDetail'
import type { RejectionReason } from '@/types/listing'

export const ROOM_TYPES: RoomType[] = ['BoardingRoom', 'MiniApartment', 'Dormitory', 'WholeHouse']
export const TRAVEL_MODES: TravelMode[] = ['motorbike', 'bike', 'walk']
export const ROOM_STATUSES: RoomStatus[] = ['Available', 'AvailableSoon', 'Rented', 'Hidden']
export const WATER_BILLING_TYPES: WaterBillingType[] = ['PerCubicMeter', 'PerPerson', 'FixedPerRoom']
export const FEE_BILLING_TYPES: FeeBillingType[] = ['PerRoom', 'PerPerson']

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

/** "Còn trống", "Sắp trống", "Đã cho thuê", "Ẩn" */
export function roomStatusLabel(status: RoomStatus): string {
  return i18n.t(`labels.roomStatus.${status}`)
}

/** "Chờ duyệt", "Đã duyệt", "Bị từ chối", "Tạm ẩn" */
export function approvalLabel(status: ApprovalStatus): string {
  return i18n.t(`labels.approval.${status}`)
}

/** "Ảnh không đúng thực tế"... (BR-18) */
export function rejectionReasonLabel(reason: RejectionReason): string {
  return i18n.t(`labels.rejectionReason.${reason}`)
}

/** Đơn vị giá nước: "đ/m³", "đ/người mỗi tháng", "đ/phòng mỗi tháng" */
export function waterUnitLabel(type: WaterBillingType): string {
  return i18n.t(`labels.waterUnit.${type}`)
}

/** Đơn vị phí dịch vụ: "đ/phòng", "đ/người" */
export function feeUnitLabel(type: FeeBillingType): string {
  return i18n.t(`labels.feeUnit.${type}`)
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
