import type { TFunction } from 'i18next'
import type { Appointment, AppointmentStatus } from '@/types/roomDetail'
import type { BadgeTone } from '@/components/ui/Badge'
import { appointmentTime, displayStatus, isUpcoming } from '@/lib/appointments'

// Chữ và nhóm của một lịch xem phòng nhìn từ chủ trọ (thiết kế LichXem). Trạng thái luôn lấy theo displayStatus để đúng giờ
// ngay cả khi job đổi trạng thái của backend chưa chạy (BR-33).

/** Ba mục lọc: Cần xác nhận, Sắp tới (đã xác nhận), Đã qua (đã diễn ra, hết hạn, đã từ chối, đã hủy) */
export type ViewingTab = 'pending' | 'upcoming' | 'past'

export const TABS: ViewingTab[] = ['pending', 'upcoming', 'past']

export function tabOf(status: AppointmentStatus): ViewingTab {
  if (status === 'Pending') return 'pending'
  if (status === 'Confirmed') return 'upcoming'
  return 'past'
}

export const STATUS_TONE: Record<AppointmentStatus, BadgeTone> = {
  Pending: 'warning',
  Confirmed: 'info',
  Completed: 'success',
  Rejected: 'neutral',
  Cancelled: 'neutral',
  Expired: 'neutral',
}

/** "Thứ Năm, 26/11 · 18:30" theo giờ Việt Nam */
export function whenText(t: TFunction, iso: string): string {
  const time = appointmentTime(iso)
  return t('viewings.when', { weekday: time.weekday, date: time.dayMonth, time: time.time })
}

/** Lịch còn hiệu lực (chờ hoặc đã xác nhận) và chưa tới giờ: còn có thể trùng giờ với lịch khác */
const isLive = (a: Appointment, now: number) => isUpcoming(a, now)

/**
 * Gợi ý khi có lịch khác cùng giờ hẹn: cùng phòng thì dẫn xem chung được, khác phòng thì nên cân nhắc trước khi xác nhận.
 * null khi không trùng.
 */
export function clashText(t: TFunction, a: Appointment, all: Appointment[], now: number): string | null {
  if (!isLive(a, now)) return null
  const others = all.filter((b) => b.id !== a.id && b.scheduledAt === a.scheduledAt && isLive(b, now))
  if (others.length === 0) return null
  const names = others
    .map((b) => (displayStatus(b, now) === 'Confirmed' ? t('viewings.clash.confirmed', { name: b.tenant.fullName }) : b.tenant.fullName))
    .join(', ')
  return others.every((b) => b.roomId === a.roomId) ? t('viewings.clash.together', { names }) : t('viewings.clash.different', { names })
}

/** Dòng nhắc nhỏ: lịch chờ tự hết hạn lúc nào, lịch đã xác nhận sẽ được nhắc, lịch đang diễn ra */
export function hintText(t: TFunction, a: Appointment, now: number): string | null {
  const status = displayStatus(a, now)
  if (status === 'Pending') {
    const time = appointmentTime(a.scheduledAt)
    return t('viewings.hint.Pending', { time: time.time, date: time.dayMonth })
  }
  if (status === 'Confirmed') return isUpcoming(a, now) ? t('viewings.hint.Confirmed') : t('viewings.hint.ongoing')
  return null
}

/** Vì sao lịch đã kết thúc: lý do từ chối, ai hủy và lý do, hết hạn vì chưa xác nhận */
export function reasonText(t: TFunction, a: Appointment, now: number): string | null {
  const status = displayStatus(a, now)
  if (status === 'Rejected') return t('viewings.reason.Rejected', { reason: a.rejectReason ?? '' })
  if (status === 'Cancelled')
    return t(a.cancelledById === a.landlord.id ? 'viewings.reason.cancelledByMe' : 'viewings.reason.cancelledByTenant', { reason: a.cancelReason ?? '' })
  if (status === 'Expired') return t('viewings.reason.Expired')
  return null
}
