import { useCallback, useEffect, useEffectEvent, useState } from 'react'

type Primitive = string | number | boolean | null | undefined
type Result<T> = { key: string; data?: T; error?: Error }

/**
 * Gọi một hàm trả về Promise (thường là hàm trong src/api) và theo dõi trạng thái tải.
 * Chạy lại mỗi khi một giá trị trong `deps` đổi. Kết quả của lần gọi cũ bị bỏ qua nếu đã có lần gọi mới.
 *
 *   const rooms = useAsync(() => getLatestRooms({ campusId }), [campusId])
 *   rooms.loading, rooms.data, rooms.error, rooms.reload()
 *
 * `deps` chỉ nhận giá trị đơn giản (chuỗi, số, true/false) để so sánh được.
 */
export function useAsync<T>(load: () => Promise<T>, deps: readonly Primitive[]) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<Result<T> | null>(null)
  const key = JSON.stringify([...deps, attempt])

  // Luôn gọi phiên bản `load` mới nhất mà không phải đưa nó vào danh sách phụ thuộc
  const run = useEffectEvent(load)

  useEffect(() => {
    let stale = false
    run().then(
      (data) => !stale && setResult({ key, data }),
      (error: unknown) => !stale && setResult({ key, error: error instanceof Error ? error : new Error(String(error)) }),
    )
    return () => {
      stale = true
    }
  }, [key])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  const loading = result?.key !== key
  return { data: result?.data, error: loading ? undefined : result?.error, loading, reload }
}
