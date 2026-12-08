// Nhóm lọc, màu nhãn và câu tóm tắt của Dãy trọ của tôi (thiết kế QuanLyPhong).

import type { TFunction } from 'i18next'
import type { LandlordProperty, LandlordRoom } from '@/types/listing'
import type { ApprovalStatus } from '@/types/room'
import type { FeeBillingType, WaterBillingType } from '@/types/roomDetail'
import type { BadgeTone } from '@/components/ui/Badge'
import { formatVnd } from '@/lib/format'
import { isAutoHidden, isShown, needsConfirmation } from '@/lib/listing'

/** Chip lọc: Tất cả, Đang hiển thị, Chờ duyệt, Cần sửa (bị từ chối), Không hiển thị (đã duyệt nhưng ẩn, đã cho thuê, bị tạm ẩn) */
export type RoomFilter = 'all' | 'shown' | 'pending' | 'fix' | 'off'
export const FILTERS: RoomFilter[] = ['all', 'shown', 'pending', 'fix', 'off']

/** Giá trị trên URL (?loc=) của từng chip */
export const FILTER_SLUG: Record<RoomFilter, string> = { all: '', shown: 'dang-hien-thi', pending: 'cho-duyet', fix: 'can-sua', off: 'khong-hien-thi' }

export function inFilter(room: LandlordRoom, filter: RoomFilter): boolean {
  switch (filter) {
    case 'all':
      return true
    case 'shown':
      return isShown(room)
    case 'pending':
      return room.approvalStatus === 'PendingReview'
    case 'fix':
      return room.approvalStatus === 'Rejected'
    case 'off':
      return (room.approvalStatus === 'Approved' || room.approvalStatus === 'Suspended') && !isShown(room)
  }
}

export const APPROVAL_TONE: Record<ApprovalStatus, BadgeTone> = {
  Approved: 'success',
  PendingReview: 'warning',
  Rejected: 'danger',
  Suspended: 'danger',
}

/** Việc chủ trọ cần làm với phòng: sửa tin bị từ chối, xác nhận còn trống (sắp tự ẩn hoặc đã tự ẩn) */
export function needsAction(room: LandlordRoom, now: number): 'rejected' | 'confirm' | null {
  if (room.approvalStatus === 'Rejected') return 'rejected'
  if (needsConfirmation(room, now) || isAutoHidden(room, now)) return 'confirm'
  return null
}

/** "Điện 3.800 đ/kWh · Nước 100.000 đ/người · Internet 100.000 đ/phòng · Rác miễn phí · Giờ đóng cửa 23:00" */
export function feeSummary(p: LandlordProperty, t: TFunction): string {
  const per = (billing: WaterBillingType | FeeBillingType) => t(`properties.fees.per.${billing}`)
  const fee = (label: string, amount: number, billing: FeeBillingType) =>
    amount ? `${label} ${formatVnd(amount)}${per(billing)}` : t('properties.fees.free', { label })
  return [
    `${t('properties.fees.electricity')} ${formatVnd(p.electricityPrice)}/kWh`,
    `${t('properties.fees.water')} ${formatVnd(p.waterPrice)}${per(p.waterBillingType)}`,
    fee(t('properties.fees.internet'), p.internetFee, p.internetBillingType),
    fee(t('properties.fees.trash'), p.trashFee, p.trashBillingType),
    fee(t('properties.fees.parking'), p.parkingFee, p.parkingBillingType),
    p.curfewTime ? t('properties.fees.curfew', { time: p.curfewTime }) : t('properties.fees.noCurfew'),
  ].join(' · ')
}

/** "362/30 Nguyễn Trãi, Phường Chợ Quán, Thành phố Hồ Chí Minh" */
export function fullAddress(p: Pick<LandlordProperty, 'addressLine' | 'wardName' | 'provinceName'>): string {
  return [p.addressLine, p.wardName, p.provinceName].filter(Boolean).join(', ')
}

/** Mã phòng để hiện ở danh sách; chưa đặt mã thì "—" */
export function roomCodeOf(room: Pick<LandlordRoom, 'roomCode'>): string {
  return room.roomCode?.trim() || '—'
}
