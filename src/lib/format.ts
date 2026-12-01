const vnd = new Intl.NumberFormat('vi-VN')

/** 3200000 → "3.200.000 đ" */
export function formatVnd(amount: number): string {
  return `${vnd.format(Math.round(amount))} đ`
}

/** 3200000 → "3,2 triệu" (làm tròn 1 chữ số thập phân) */
export function formatMillions(amount: number): string {
  const millions = Math.round(amount / 100_000) / 10
  return `${millions.toLocaleString('vi-VN')} triệu`
}

/** 3200000 → "3,2tr", 850000 → "850k". Dùng cho ghim trên bản đồ, chỗ hẹp */
export function formatRentShort(amount: number): string {
  if (amount < 1_000_000) return `${Math.round(amount / 1000)}k`
  return `${(Math.round(amount / 100_000) / 10).toLocaleString('vi-VN')}tr`
}

/** 800 → "800 m", 1250 → "1,3 km" */
export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters / 10) * 10} m`
  return `${(Math.round(meters / 100) / 10).toLocaleString('vi-VN')} km`
}

/** 4.56 → "4,6" */
export function formatRating(value: number): string {
  return (Math.round(value * 10) / 10).toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}

/** "2026-12-05" → "05/12" */
export function formatDayMonth(isoDate: string): string {
  const [, month, day] = isoDate.slice(0, 10).split('-')
  return `${day}/${month}`
}

/** Thời điểm trong vòng `days` ngày gần đây */
export function isRecent(isoDate: string, days = 3, now = new Date()): boolean {
  const diff = now.getTime() - new Date(isoDate).getTime()
  return diff >= 0 && diff < days * 24 * 60 * 60 * 1000
}

/** "35 phút trước", "2 giờ trước", "3 ngày trước", quá 30 ngày thì ghi ngày */
export function timeAgo(isoDate: string, now = new Date()): string {
  const then = new Date(isoDate)
  const minutes = Math.max(0, Math.round((now.getTime() - then.getTime()) / 60_000))
  if (minutes < 1) return 'vừa xong'
  if (minutes < 60) return `${minutes} phút trước`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} giờ trước`
  const days = Math.floor(hours / 24)
  if (days <= 30) return `${days} ngày trước`
  return then.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
}
