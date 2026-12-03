// Định dạng tiền, khoảng cách, ngày giờ theo ngôn ngữ đang chọn (vi: 3.200.000 đ, 3,2 triệu; en: 3,200,000 ₫, 3.2M ₫).

import i18n, { currentLocale } from '@/i18n'

function number(value: number, fractionDigits = 0): string {
  return value.toLocaleString(currentLocale(), { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits })
}

/** 3200000 → "3.200.000 đ" */
export function formatVnd(amount: number): string {
  return i18n.t('format.vnd', { value: number(Math.round(amount)) })
}

/** 3200000 → "3,2 triệu"; 3000000 → "3 triệu" (làm tròn 1 chữ số thập phân) */
export function formatMillions(amount: number): string {
  const millions = Math.round(amount / 100_000) / 10
  return i18n.t('format.millions', { value: number(millions, Number.isInteger(millions) ? 0 : 1) })
}

/** 3200000 → "3,2tr", 850000 → "850k". Dùng cho ghim trên bản đồ, chỗ hẹp */
export function formatRentShort(amount: number): string {
  if (amount < 1_000_000) return i18n.t('format.thousandsShort', { value: Math.round(amount / 1000) })
  const millions = Math.round(amount / 100_000) / 10
  return i18n.t('format.millionsShort', { value: number(millions, Number.isInteger(millions) ? 0 : 1) })
}

/** 800 → "800 m", 1250 → "1,3 km" */
export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters / 10) * 10} m`
  return `${number(Math.round(meters / 100) / 10, 1)} km`
}

/** 4.56 → "4,6" */
export function formatRating(value: number): string {
  return number(Math.round(value * 10) / 10, 1)
}

/** 26.5 → "26,5"; 26 → "26" */
export function formatArea(value: number): string {
  return number(value, Number.isInteger(value) ? 0 : 1)
}

/**
 * Backend trả thời điểm UTC dạng ISO; phòng khi thiếu "Z" (DateTime không ghi múi giờ) thì coi là UTC.
 * Ngày không có giờ ("2026-12-05") giữ nguyên là ngày đó, không đổi múi giờ.
 */
export function parseUtc(value: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number)
    return new Date(y, m - 1, d)
  }
  return new Date(/[zZ]|[+-]\d{2}:?\d{2}$/.test(value) ? value : `${value}Z`)
}

/**
 * Date → "05/12" (vi) hoặc "12/05" (en). Tự ghép bằng "/" vì Intl tiếng Việt in ngày tháng không có năm thành "05-12".
 * `timeZone`: múi giờ để lấy ngày (ví dụ giờ Việt Nam cho lịch hẹn), bỏ trống là múi giờ của máy.
 */
export function dayMonth(date: Date, timeZone?: string): string {
  const parts = new Intl.DateTimeFormat(currentLocale(), { day: '2-digit', month: '2-digit', timeZone }).formatToParts(date)
  const day = parts.find((p) => p.type === 'day')?.value ?? ''
  const month = parts.find((p) => p.type === 'month')?.value ?? ''
  return currentLocale() === 'vi-VN' ? `${day}/${month}` : `${month}/${day}`
}

/** "2026-12-05" → "05/12" (vi) hoặc "12/05" (en) */
export function formatDayMonth(isoDate: string): string {
  return dayMonth(parseUtc(isoDate))
}

/** "05/12/2026" (vi) hoặc "12/05/2026" (en) */
export function formatDate(isoDate: string): string {
  return parseUtc(isoDate).toLocaleDateString(currentLocale(), { day: '2-digit', month: '2-digit', year: 'numeric' })
}

/** "tháng 3 năm 2024" (vi) hoặc "March 2024" (en) */
export function formatMonthYear(isoDate: string): string {
  return parseUtc(isoDate).toLocaleDateString(currentLocale(), { month: 'long', year: 'numeric' })
}

/** Thời điểm trong vòng `days` ngày gần đây */
export function isRecent(isoDate: string, days = 3, now = new Date()): boolean {
  const diff = now.getTime() - parseUtc(isoDate).getTime()
  return diff >= 0 && diff < days * 24 * 60 * 60 * 1000
}

/** "35 phút trước", "2 giờ trước", "3 ngày trước"; quá 30 ngày thì ghi ngày */
export function timeAgo(isoDate: string, now = new Date()): string {
  const then = parseUtc(isoDate)
  const minutes = Math.max(0, Math.round((now.getTime() - then.getTime()) / 60_000))
  if (minutes < 1) return i18n.t('format.justNow')
  const rtf = new Intl.RelativeTimeFormat(currentLocale(), { numeric: 'always' })
  if (minutes < 60) return rtf.format(-minutes, 'minute')
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return rtf.format(-hours, 'hour')
  const days = Math.floor(hours / 24)
  if (days <= 30) return rtf.format(-days, 'day')
  return formatDate(isoDate)
}

/** "Trần Minh Anh" → "MA": chữ đầu của hai từ cuối (tên và chữ lót), dùng cho ảnh đại diện chưa có ảnh */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return (words.length > 1 ? words.slice(-2) : words).map((w) => w[0]!.toUpperCase()).join('')
}
