// Trạng thái và giờ của lịch xem phòng (BR-32, BR-33). Giờ hẹn luôn hiện theo giờ Việt Nam, dù máy người dùng để múi giờ nào,
// giống lúc đặt lịch (src/features/room/BookingDialog.tsx).

import type { Appointment, AppointmentStatus } from '@/types/roomDetail'
import { currentLocale } from '@/i18n'
import { parseUtc } from './format'
import { APPOINTMENT_LIFECYCLE } from './rules'

export const VN_TIME_ZONE = 'Asia/Ho_Chi_Minh'

const HOUR = 3_600_000

/**
 * Trạng thái để hiện. Backend đổi trạng thái theo giờ bằng một job chạy 5 phút một lần, nên có lúc trạng thái trả về còn cũ:
 * lịch Chờ xác nhận đã tới giờ hẹn là Hết hạn, lịch Đã xác nhận đã qua giờ hẹn 2 giờ là Đã diễn ra (BR-33).
 */
export function displayStatus(a: Appointment, now = Date.now()): AppointmentStatus {
  const at = parseUtc(a.scheduledAt).getTime()
  if (a.status === 'Pending' && at <= now) return 'Expired'
  if (a.status === 'Confirmed' && at <= now - APPOINTMENT_LIFECYCLE.completeAfterHours * HOUR) return 'Completed'
  return a.status
}

/** Lịch còn hiệu lực và chưa tới giờ hẹn */
export function isUpcoming(a: Appointment, now = Date.now()): boolean {
  return (a.status === 'Pending' || a.status === 'Confirmed') && parseUtc(a.scheduledAt).getTime() > now
}

/** Người thuê hoặc chủ trọ chỉ hủy được lịch Chờ xác nhận hoặc Đã xác nhận, trước giờ hẹn (BR-33) */
export const canCancel = isUpcoming

/** Ngày theo giờ Việt Nam dạng "2026-12-05", để so sánh hai thời điểm có cùng ngày không */
function vnDateKey(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: VN_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}

export type AppointmentTime = {
  /** "05" */
  day: string
  /** "Tháng 12" (vi) hoặc "Dec" (en) */
  month: string
  /** "Thứ Bảy" (vi) hoặc "Saturday" (en) */
  weekday: string
  /** "09:30" */
  time: string
  /** "09:30 Thứ Bảy, 05/12/2026" (vi) hoặc "Saturday, 12/05/2026, 09:30" (en) */
  full: string
}

/** Các phần của giờ hẹn theo giờ Việt Nam, theo ngôn ngữ đang chọn */
export function appointmentTime(iso: string): AppointmentTime {
  const date = parseUtc(iso)
  const locale = currentLocale()
  const fmt = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone: VN_TIME_ZONE, ...options }).format(date)
  return {
    day: fmt({ day: '2-digit' }),
    month: fmt({ month: 'short' }),
    weekday: fmt({ weekday: 'long' }),
    time: fmt({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
    full: fmt({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }),
  }
}

/**
 * Còn bao lâu tới giờ hẹn: "sau 3 giờ nữa" khi trong hôm nay, "Ngày mai", "sau 4 ngày nữa" (theo ngày ở Việt Nam).
 * null khi đã qua giờ hẹn.
 */
export function startsIn(iso: string, now = Date.now()): string | null {
  const at = parseUtc(iso)
  const diff = at.getTime() - now
  if (diff <= 0) return null
  const rtf = new Intl.RelativeTimeFormat(currentLocale(), { numeric: 'auto' })
  const days = Math.round((Date.parse(vnDateKey(at)) - Date.parse(vnDateKey(new Date(now)))) / (24 * HOUR))
  if (days >= 1) return rtf.format(days, 'day')
  const hours = Math.floor(diff / HOUR)
  return hours >= 1 ? rtf.format(hours, 'hour') : rtf.format(Math.max(1, Math.ceil(diff / 60_000)), 'minute')
}
