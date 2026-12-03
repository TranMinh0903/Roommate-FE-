import { ApiError } from '../client'

/** Giả lập thời gian chờ mạng để thấy được trạng thái đang tải */
export function delay<T>(value: T, ms = 350): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms))
}

/**
 * Chạy hàm giả lập sau một khoảng chờ. Hàm ném ApiError (giống backend trả lỗi) thì Promise bị từ chối với lỗi đó.
 * Dùng cho các API có kiểm tra (đăng nhập, lưu tin...) để lỗi đi đúng đường như khi gọi backend thật.
 */
export function simulate<T>(run: () => T, ms = 350): Promise<T> {
  return new Promise((resolve, reject) =>
    setTimeout(() => {
      try {
        resolve(run())
      } catch (error) {
        reject(error)
      }
    }, ms),
  )
}

/** Lỗi kiểm tra dữ liệu (400 VALIDATION_FAILED) kèm câu theo từng trường, giống AuthValidator của backend */
export function invalid(errors: Record<string, string[]>): ApiError {
  return new ApiError(400, 'VALIDATION_FAILED', errors)
}
