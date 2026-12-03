import { useCallback, useEffect, useEffectEvent, useState } from 'react'

type Primitive = string | number | boolean | null | undefined
type Result<T> = { key: string; data?: T; error?: Error }

// Kết quả gần đây của các lần gọi có đặt `cacheKey`. Nhờ vậy khi bấm Quay lại, trang cũ hiện ngay đủ nội dung
// (ảnh phòng bay ngược về đúng thẻ, cuộn về đúng chỗ) rồi mới lặng lẽ tải lại bản mới.
const recent = new Map<string, unknown>()
const RECENT_LIMIT = 40

function keep(key: string, data: unknown) {
  recent.delete(key)
  recent.set(key, data)
  if (recent.size > RECENT_LIMIT) recent.delete(recent.keys().next().value as string)
}

/**
 * Gọi một hàm trả về Promise (thường là hàm trong src/api) và theo dõi trạng thái tải.
 * Chạy lại mỗi khi một giá trị trong `deps` đổi. Kết quả của lần gọi cũ bị bỏ qua nếu đã có lần gọi mới.
 *
 *   const rooms = useAsync(() => getLatestRooms({ campusId }), [campusId], 'latestRooms')
 *   rooms.loading, rooms.data, rooms.error, rooms.reload()
 *
 * `deps` chỉ nhận giá trị đơn giản (chuỗi, số, true/false) để so sánh được.
 * `cacheKey` (không bắt buộc): có thì lần sau gặp lại cùng `deps` sẽ trả ngay kết quả cũ trong lúc tải lại.
 */
export function useAsync<T>(load: () => Promise<T>, deps: readonly Primitive[], cacheKey?: string) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<Result<T> | null>(null)
  const key = JSON.stringify([...deps, attempt])
  const recentKey = cacheKey ? `${cacheKey}:${JSON.stringify(deps)}` : null

  // Luôn gọi phiên bản `load` mới nhất mà không phải đưa nó vào danh sách phụ thuộc
  const run = useEffectEvent(load)

  useEffect(() => {
    let stale = false
    run().then(
      (data) => {
        if (recentKey) keep(recentKey, data)
        if (!stale) setResult({ key, data })
      },
      (error: unknown) => !stale && setResult({ key, error: error instanceof Error ? error : new Error(String(error)) }),
    )
    return () => {
      stale = true
    }
  }, [key, recentKey])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  const fresh = result?.key === key
  const remembered = !fresh && recentKey && recent.has(recentKey) ? (recent.get(recentKey) as T) : undefined
  const loading = !fresh && remembered === undefined
  return { data: fresh ? result.data : (remembered ?? result?.data), error: fresh ? result.error : undefined, loading, reload }
}
