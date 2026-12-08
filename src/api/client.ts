// Lớp gọi API dùng chung. Mọi file trong src/api đi qua hàm request() này,
// nên thêm token, đổi địa chỉ backend hay xử lý lỗi chỉ cần sửa ở đây.
//
// Backend RoomMate luôn trả { statusCode, message, content, error } (README backend, mục "Quy ước response cho FE").
// request() bóc sẵn `content` khi thành công và ném ApiError khi lỗi, nên các file khác chỉ làm việc với dữ liệu.
//
// Đăng nhập: request() tự gắn access token (lấy từ src/auth/session.ts qua configureAuth). Token sắp hết hạn thì làm mới
// trước khi gửi; backend vẫn trả 401 thì làm mới một lần rồi gửi lại đúng một lần.

import type { ApiEnvelope } from '@/types/api'
import { errorText } from './errors'

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

// Mặc định dùng dữ liệu giả; chỉ gọi backend thật khi đặt VITE_USE_MOCK=false
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

/** Lỗi khi gọi API. `message` là câu báo lỗi theo ngôn ngữ đang chọn (đổi ngôn ngữ thì câu đổi theo). */
export class ApiError extends Error {
  /** Mã HTTP; 0 khi không kết nối được */
  readonly status: number
  /** Mã lỗi cố định của backend (ví dụ INVALID_CREDENTIALS), hoặc NETWORK, BAD_RESPONSE do FE tự đặt */
  readonly code: string
  /** Lỗi theo từng trường (câu tiếng Anh của backend), key camelCase, ví dụ { email: ["..."] } */
  readonly fieldErrors: Record<string, string[]>
  /** Số giây phải chờ khi bị giới hạn (429) */
  readonly retryAfterSeconds: number | null
  /**
   * Câu tiếng Anh của backend (`message` trong envelope). FE không hiện thẳng câu này, chỉ lấy phần dữ liệu cần thiết,
   * ví dụ lý do khóa tài khoản trong "Your account has been locked. Reason: ..." (BR-07)
   */
  readonly serverMessage: string | null

  constructor(
    status: number,
    code: string,
    fieldErrors: Record<string, string[]> = {},
    retryAfterSeconds: number | null = null,
    serverMessage: string | null = null,
  ) {
    super()
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
    this.retryAfterSeconds = retryAfterSeconds
    this.serverMessage = serverMessage
    // Tính câu báo lỗi lúc đọc (không phải lúc tạo) để đổi ngôn ngữ thì câu đang hiện cũng đổi theo
    Object.defineProperty(this, 'message', { get: () => errorText(code, status, retryAfterSeconds, serverMessage), configurable: true })
  }
}

// ---- Mã thiết bị (BR-26): backend đếm lượt xem của khách theo mã này ----

const DEVICE_KEY = 'roommate.device'
let deviceId: string | null = null

export function getDeviceId(): string {
  if (deviceId) return deviceId
  try {
    deviceId = localStorage.getItem(DEVICE_KEY)
    if (!deviceId) {
      deviceId = crypto.randomUUID()
      localStorage.setItem(DEVICE_KEY, deviceId)
    }
  } catch {
    deviceId ??= crypto.randomUUID() // Trình duyệt chặn lưu: dùng tạm mã cho lần mở trang này
  }
  return deviceId
}

// ---- Token đăng nhập ----

type AuthHooks = {
  /** Access token còn hạn (tự làm mới nếu sắp hết), null khi chưa đăng nhập */
  getAccessToken: () => Promise<string | null>
  /** Làm mới vì `failedToken` bị backend từ chối; trả token mới, null nếu phiên đã hết, ném lỗi nếu mất mạng */
  refresh: (failedToken: string) => Promise<string | null>
}

let auth: AuthHooks | null = null

/** src/auth/session.ts gọi một lần khi tải app */
export function configureAuth(hooks: AuthHooks) {
  auth = hooks
}

/** Access token hiện tại (dùng cho dữ liệu giả và kết nối SignalR) */
export function currentAccessToken(): Promise<string | null> {
  return auth ? auth.getAccessToken() : Promise.resolve(null)
}

type QueryValue = string | number | boolean | undefined | null
/** Mảng thì lặp lại tên tham số, ví dụ roomTypes=BoardingRoom&roomTypes=Dormitory (cách ASP.NET Core đọc List<T>) */
export type Query = Record<string, QueryValue | readonly QueryValue[]>

export type RequestOptions = Omit<RequestInit, 'body'> & {
  query?: Query
  /** Đối tượng sẽ được chuyển thành JSON */
  json?: unknown
  /** false: không gắn token (đăng nhập, làm mới token). Mặc định gắn nếu đang đăng nhập */
  auth?: boolean
}

function isEnvelope(body: unknown): body is ApiEnvelope<unknown> {
  return typeof body === 'object' && body !== null && 'statusCode' in body && 'content' in body
}

async function send<T>(path: string, options: RequestOptions, token: string | null): Promise<T> {
  const { query, json, headers, auth: _auth, ...init } = options

  const url = new URL(BASE_URL + path, window.location.origin)
  for (const [key, raw] of Object.entries(query ?? {})) {
    const values = Array.isArray(raw) ? raw : [raw]
    for (const value of values) {
      if (value !== undefined && value !== null && value !== '') url.searchParams.append(key, String(value))
    }
  }

  const finalHeaders = new Headers(headers)
  finalHeaders.set('Accept', 'application/json')
  finalHeaders.set('X-Device-Id', getDeviceId())
  if (json !== undefined) finalHeaders.set('Content-Type', 'application/json')
  if (token) finalHeaders.set('Authorization', `Bearer ${token}`)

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
    const code = err?.code ?? (response.status === 401 ? 'UNAUTHORIZED' : response.status >= 500 ? 'NETWORK' : `HTTP_${response.status}`)
    const retryHeader = Number(response.headers.get('Retry-After'))
    throw new ApiError(response.status, code, err?.errors ?? {}, err?.retryAfterSeconds ?? (retryHeader || null), envelope?.message ?? null)
  }
  if (!envelope) throw new ApiError(response.status, 'BAD_RESPONSE')
  return envelope.content as T
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = options.auth !== false && auth ? await auth.getAccessToken() : null
  try {
    return await send<T>(path, options, token)
  } catch (error) {
    // Token bị từ chối (hết hạn sớm, bị thu hồi): làm mới một lần rồi gửi lại
    if (token && auth && error instanceof ApiError && error.status === 401) {
      const fresh = await auth.refresh(token)
      if (fresh) return send<T>(path, options, fresh)
      throw new ApiError(401, 'SESSION_EXPIRED')
    }
    throw error
  }
}
