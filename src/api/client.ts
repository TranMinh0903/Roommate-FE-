// Lớp gọi API dùng chung. Mọi file trong src/api đi qua hàm request() này,
// nên thêm token, đổi địa chỉ backend hay xử lý lỗi chỉ cần sửa ở đây.
//
// Backend RoomMate luôn trả { statusCode, message, content, error } (README backend, mục "Quy ước response cho FE").
// request() bóc sẵn `content` khi thành công và ném ApiError khi lỗi, nên các file khác chỉ làm việc với dữ liệu.

import type { ApiEnvelope } from '@/types/api'
import { errorText } from './errors'

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

// Mặc định dùng dữ liệu giả; chỉ gọi backend thật khi đặt VITE_USE_MOCK=false
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

/** Lỗi khi gọi API. `message` là câu tiếng Việt để hiện cho người dùng. */
export class ApiError extends Error {
  /** Mã HTTP; 0 khi không kết nối được */
  readonly status: number
  /** Mã lỗi cố định của backend (ví dụ INVALID_CREDENTIALS), hoặc NETWORK, BAD_RESPONSE do FE tự đặt */
  readonly code: string
  /** Lỗi theo từng trường (câu tiếng Anh của backend), key camelCase, ví dụ { email: ["..."] } */
  readonly fieldErrors: Record<string, string[]>
  /** Số giây phải chờ khi bị giới hạn (429) */
  readonly retryAfterSeconds: number | null

  constructor(status: number, code: string, fieldErrors: Record<string, string[]> = {}, retryAfterSeconds: number | null = null) {
    super(errorText(code, status))
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
    this.retryAfterSeconds = retryAfterSeconds
  }
}

let accessToken: string | null = null

/** Gọi sau khi đăng nhập thành công; truyền null khi đăng xuất. */
export function setAccessToken(token: string | null) {
  accessToken = token
}

type QueryValue = string | number | boolean | undefined | null
/** Mảng thì lặp lại tên tham số, ví dụ roomTypes=BoardingRoom&roomTypes=Dormitory (cách ASP.NET Core đọc List<T>) */
export type Query = Record<string, QueryValue | readonly QueryValue[]>

type RequestOptions = Omit<RequestInit, 'body'> & {
  query?: Query
  /** Đối tượng sẽ được chuyển thành JSON */
  json?: unknown
}

function isEnvelope(body: unknown): body is ApiEnvelope<unknown> {
  return typeof body === 'object' && body !== null && 'statusCode' in body && 'content' in body
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { query, json, headers, ...init } = options

  const url = new URL(BASE_URL + path, window.location.origin)
  for (const [key, raw] of Object.entries(query ?? {})) {
    const values = Array.isArray(raw) ? raw : [raw]
    for (const value of values) {
      if (value !== undefined && value !== null && value !== '') url.searchParams.append(key, String(value))
    }
  }

  const finalHeaders = new Headers(headers)
  finalHeaders.set('Accept', 'application/json')
  if (json !== undefined) finalHeaders.set('Content-Type', 'application/json')
  if (accessToken) finalHeaders.set('Authorization', `Bearer ${accessToken}`)

  let response: Response
  try {
    response = await fetch(url, { ...init, headers: finalHeaders, body: json !== undefined ? JSON.stringify(json) : undefined })
  } catch (error) {
    // Người dùng rời trang hoặc đổi bộ lọc giữa chừng: để nguyên lỗi hủy, nơi gọi tự bỏ qua
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(0, 'NETWORK')
  }

  const body: unknown = await response.json().catch(() => null)
  const envelope = isEnvelope(body) ? body : null

  if (!response.ok || envelope?.error) {
    const err = envelope?.error
    // Vite báo lỗi 5xx không có body JSON khi không tới được backend (backend chưa chạy, sai cổng)
    const code = err?.code ?? (response.status >= 500 ? 'NETWORK' : `HTTP_${response.status}`)
    const retryHeader = Number(response.headers.get('Retry-After'))
    throw new ApiError(response.status, code, err?.errors ?? {}, err?.retryAfterSeconds ?? (retryHeader || null))
  }
  if (!envelope) throw new ApiError(response.status, 'BAD_RESPONSE')
  return envelope.content as T
}
