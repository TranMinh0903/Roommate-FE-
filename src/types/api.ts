// Dạng dữ liệu chung của backend RoomMate (RoomMate.Domain/DTO/APIResponse.cs).

/** Mọi API trả cùng một dạng. Thành công: `content` là dữ liệu, `error` là null. Lỗi: `content` là null. */
export interface ApiEnvelope<T> {
  /** Luôn trùng mã HTTP */
  statusCode: number
  /** Tiếng Anh: "Success", "Created successfully" hoặc câu báo lỗi. FE không hiện câu này, dịch theo error.code */
  message: string
  content: T | null
  error: ApiErrorBody | null
}

export interface ApiErrorBody {
  /** Mã lỗi cố định, ví dụ VALIDATION_FAILED, INVALID_CREDENTIALS. Bản dịch ở src/api/errors.ts */
  code: string
  /** Lỗi theo từng trường, key viết camelCase giống tên trường gửi lên, ví dụ { email: ["..."] } */
  errors?: Record<string, string[]> | null
  /** Số giây phải chờ khi bị giới hạn (HTTP 429) */
  retryAfterSeconds?: number | null
}

/** PagedResponse<T> của backend. Tìm phòng luôn 20 kết quả mỗi trang (BR-21). */
export interface PagedResult<T> {
  items: T[]
  page: number
  pageSize: number
  totalCount: number
}
