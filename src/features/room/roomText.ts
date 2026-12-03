// Câu mô tả dùng ở nhiều khối của trang chi tiết phòng.
import i18n, { currentLocale } from '@/i18n'
import type { FeeBillingType, RoomDetail, WaterBillingType } from '@/types/roomDetail'
import { formatDayMonth, formatVnd, parseUtc } from '@/lib/format'

/** "Cọc 1 tháng", "Cọc 1,5 tháng", "Không cọc" hoặc số tiền */
export function depositText(room: Pick<RoomDetail, 'deposit' | 'monthlyRent'>): string {
  if (room.deposit <= 0) return i18n.t('room.price.noDeposit')
  const months = room.deposit / room.monthlyRent
  if (Number.isInteger(months * 2)) return i18n.t('room.price.depositMonths', { count: months, months: months.toLocaleString(currentLocale()) })
  return i18n.t('room.price.depositAmount', { amount: formatVnd(room.deposit) })
}

/** "còn trống, vào ở ngay", "trống từ 05/12", "đã có người thuê" */
export function statusText(room: Pick<RoomDetail, 'status' | 'availableFrom'>): string {
  if (room.status === 'AvailableSoon' && room.availableFrom) return i18n.t('room.status.soon', { date: formatDayMonth(room.availableFrom) })
  if (room.status === 'Rented') return i18n.t('room.status.rented')
  return i18n.t('room.status.available')
}

/** Nhãn ngắn trên đầu trang: "Còn trống", "Sắp trống 05/12", "Đã cho thuê" */
export function statusBadge(room: Pick<RoomDetail, 'status' | 'availableFrom'>): string {
  if (room.status === 'AvailableSoon' && room.availableFrom) return i18n.t('room.badge.soon', { date: formatDayMonth(room.availableFrom) })
  if (room.status === 'Rented') return i18n.t('room.badge.rented')
  return i18n.t('room.badge.available')
}

/** Ô "Vào ở": "Ngay", "Từ 05/12", "Đã có người thuê" */
export function moveInText(room: Pick<RoomDetail, 'status' | 'availableFrom'>): string {
  if (room.status === 'AvailableSoon' && room.availableFrom) return i18n.t('room.info.moveInFrom', { date: formatDayMonth(room.availableFrom) })
  if (room.status === 'Rented') return i18n.t('room.status.rented')
  return i18n.t('room.info.moveInNow')
}

/** "tham gia 03/2024" */
export function joinedText(iso: string): string {
  const d = parseUtc(iso)
  return i18n.t('room.landlord.joined', { date: `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}` })
}

/** Đơn vị tính tiền nước */
export function waterUnit(type: WaterBillingType): string {
  return i18n.t(`room.price.water.${type}`)
}

/** Đơn vị tính Internet, rác, gửi xe */
export function feeUnit(type: FeeBillingType): string {
  return i18n.t(`room.price.fee.${type}`)
}
