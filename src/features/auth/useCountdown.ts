import { useEffect, useState } from 'react'
import { parseUtc } from '@/lib/format'

/** Số giây còn lại tới thời điểm `until` (ISO), đếm lùi mỗi giây; null hoặc đã qua thì 0 */
export function useCountdown(until: string | null): number {
  const target = until ? parseUtc(until).getTime() : 0
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    // Mốc mới (vừa gửi mã): lấy lại giờ hiện tại ngay, không đợi 1 giây (giờ lúc mở trang làm đếm sai mấy giây đầu)
    const first = window.setTimeout(() => setNow(Date.now()), 0)
    if (target <= Date.now()) return () => window.clearTimeout(first)
    const timer = window.setInterval(() => {
      setNow(Date.now())
      if (Date.now() >= target) window.clearInterval(timer)
    }, 1000)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(timer)
    }
  }, [target])
  return Math.max(0, Math.ceil((target - now) / 1000))
}

/** 75 → "1:15" */
export function formatSeconds(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
