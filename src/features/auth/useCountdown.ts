import { useEffect, useState } from 'react'
import type { OtpSent } from '@/types/auth'
import { parseUtc } from '@/lib/format'

/** Số giây còn lại tới thời điểm `until` (ISO), đếm lùi mỗi giây; null hoặc đã qua thì 0 */
export function useCountdown(until: string | null): number {
  const target = until ? parseUtc(until).getTime() : 0
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (target <= Date.now()) return
    const timer = window.setInterval(() => {
      setNow(Date.now())
      if (Date.now() >= target) window.clearInterval(timer)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [target])
  return Math.max(0, Math.ceil((target - now) / 1000))
}

/** 75 → "1:15" */
export function formatSeconds(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/** Mã OTP kèm số phút còn hiệu lực, tính ngay lúc nhận (để màn hình không phải đọc đồng hồ khi vẽ) */
export type SentCode = OtpSent & { validMinutes: number }

export function withMinutes(sent: OtpSent): SentCode {
  return { ...sent, validMinutes: Math.max(1, Math.round((parseUtc(sent.expiresAt).getTime() - Date.now()) / 60_000)) }
}
