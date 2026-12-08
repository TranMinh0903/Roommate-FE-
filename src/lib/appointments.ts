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
export function vnDateKey(date: Date): string {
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
  /** "05/12" (vi) hoặc "12/05" (en) */
  dayMonth: string
  /** "09:30 Thứ Bảy, 05/12/2026" (vi) hoặc "Saturday, 12/05/2026, 09:30" (en) */
  full: string
}

/** "05/12" (vi) hoặc "12/05" (en). Intl của tiếng Việt viết ngày tháng không năm là "05-12" nên ghép tay */
function dayMonth(date: Date, locale: string): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: VN_TIME_ZONE, day: '2-digit', month: '2-digit' }).formatToParts(date)
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return locale.startsWith('vi') ? `${part('day')}/${part('month')}` : `${part('month')}/${part('day')}`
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
    dayMonth: dayMonth(date, locale),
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

// ---- Lịch tuần của chủ trọ (FR-APT-04) ----
// Ngày viết dạng "2026-11-23" theo giờ Việt Nam. Tính bằng Date.UTC nên không phụ thuộc múi giờ của máy.

/** Lịch hẹn được đặt trong khung 7:00-21:00 giờ Việt Nam (BR-32) */
export const DAY_START_HOUR = 7
export const DAY_END_HOUR = 21

function utcNoon(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d, 12))
}

/** Cộng `days` ngày vào một ngày dạng "2026-11-23" */
export function addDays(key: string, days: number): string {
  const date = utcNoon(key)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** 0 là Chủ nhật, 1 là thứ Hai... */
export function weekdayOf(key: string): number {
  return utcNoon(key).getUTCDay()
}

/** Thứ Hai đầu tuần của một ngày */
export function weekStartOf(key: string): string {
  return addDays(key, -((weekdayOf(key) + 6) % 7))
}

/** Số tuần chênh nhau giữa hai ngày thứ Hai */
export function weeksBetween(fromMonday: string, toMonday: string): number {
  return Math.round((utcNoon(toMonday).getTime() - utcNoon(fromMonday).getTime()) / (7 * 24 * HOUR))
}

/** Ngày (giờ Việt Nam) và số phút tính từ 0:00 của giờ hẹn */
export function vnSlot(iso: string): { day: string; minutes: number } {
  const date = parseUtc(iso)
  const vn = new Date(date.getTime() + 7 * HOUR)
  return { day: vn.toISOString().slice(0, 10), minutes: vn.getUTCHours() * 60 + vn.getUTCMinutes() }
}

/** "23 – 29/11/2026" (vi) hoặc "Nov 23 – 29, 2026" (en) cho tuần bắt đầu từ thứ Hai `monday` */
export function weekRangeLabel(monday: string): string {
  const start = utcNoon(monday)
  const end = utcNoon(addDays(monday, 6))
  const locale = currentLocale()
  if (!locale.startsWith('vi'))
    return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).formatRange(start, end)
  const dd = (d: Date) => String(d.getUTCDate()).padStart(2, '0')
  const mm = (d: Date) => String(d.getUTCMonth() + 1).padStart(2, '0')
  const tail = `${dd(end)}/${mm(end)}/${end.getUTCFullYear()}`
  if (start.getUTCFullYear() !== end.getUTCFullYear()) return `${dd(start)}/${mm(start)}/${start.getUTCFullYear()} – ${tail}`
  if (start.getUTCMonth() !== end.getUTCMonth()) return `${dd(start)}/${mm(start)} – ${tail}`
  return `${dd(start)} – ${tail}`
}

/** "Thứ Hai, 23/11" (vi) hoặc "Monday, 11/23" (en): tiêu đề một ngày trên lịch tuần dạng một cột (màn hẹp) */
export function dayLabel(key: string): string {
  return new Intl.DateTimeFormat(currentLocale(), { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: 'UTC' }).format(utcNoon(key))
}
