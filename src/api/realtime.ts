import { HubConnectionBuilder, LogLevel, type HubConnection } from '@microsoft/signalr'
import { useSyncExternalStore } from 'react'
import type { ChatMessage, ReadReceipt } from '@/types/chat'
import { currentAccessToken, USE_MOCK } from './client'

// Kênh realtime của backend (RealtimeHub.cs): SignalR ở /hubs/realtime, cần access token (gửi qua query access_token,
// thư viện SignalR tự làm). Server chỉ đẩy sự kiện xuống; gửi tin, đánh dấu đã xem đều đi qua REST API.
//   "message" → ChatMessage   tin mới trong hội thoại mình tham gia (cả tin mình vừa gửi, để các tab khác cũng thấy)
//   "read"    → ReadReceipt   người kia đã xem tới tin nào
//   ("notification" cho trung tâm thông báo: chưa dùng ở web)
//
// Chỉ mở kết nối khi có màn đang nghe (subscribeRealtime), đóng khi không còn ai nghe. Mất kết nối thì tự nối lại;
// mỗi lần nối được (kể cả lần đầu) gọi `sync` để màn tải lại phần có thể đã lỡ trong lúc mất kết nối.
// Chế độ dữ liệu giả: không mở kết nối, src/api/mock/chat.ts phát sự kiện qua emitMockRealtime.

export type RealtimeStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting'

export type RealtimeListeners = {
  message?: (message: ChatMessage) => void
  read?: (receipt: ReadReceipt) => void
  /** Vừa kết nối hoặc kết nối lại: tải lại dữ liệu để không sót tin */
  sync?: () => void
}

const listeners = new Set<RealtimeListeners>()
let connection: HubConnection | null = null
let stopTimer: number | undefined
let retryTimer: number | undefined
let status: RealtimeStatus = 'idle'
const statusListeners = new Set<() => void>()

function setStatus(next: RealtimeStatus) {
  if (status === next) return
  status = next
  for (const l of statusListeners) l()
}

/** Cùng máy chủ với API: VITE_API_BASE_URL "/api" → "/hubs/realtime"; "https://api.x.vn/api" → "https://api.x.vn/hubs/realtime" */
function hubUrl(): string {
  const api = new URL(import.meta.env.VITE_API_BASE_URL || '/api', window.location.origin)
  return new URL('/hubs/realtime', api).toString()
}

function emit<K extends 'message' | 'read'>(event: K, payload: Parameters<NonNullable<RealtimeListeners[K]>>[0]) {
  for (const l of listeners) (l[event] as ((p: typeof payload) => void) | undefined)?.(payload)
}

function emitSync() {
  for (const l of listeners) l.sync?.()
}

async function start(c: HubConnection) {
  window.clearTimeout(retryTimer)
  setStatus('connecting')
  try {
    await c.start()
    if (connection !== c) return
    setStatus('connected')
    emitSync()
  } catch {
    // Backend chưa chạy, token hết hạn giữa chừng...: thử lại sau, chừng nào còn màn đang nghe
    if (connection !== c) return
    setStatus('reconnecting')
    retryTimer = window.setTimeout(() => connection === c && void start(c), 5000)
  }
}

function connect() {
  if (USE_MOCK || connection) return
  const c = new HubConnectionBuilder()
    .withUrl(hubUrl(), { accessTokenFactory: async () => (await currentAccessToken()) ?? '' })
    .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
    .configureLogging(import.meta.env.DEV ? LogLevel.Warning : LogLevel.None)
    .build()
  c.on('message', (m: ChatMessage) => emit('message', m))
  c.on('read', (r: ReadReceipt) => emit('read', r))
  c.onreconnecting(() => setStatus('reconnecting'))
  c.onreconnected(() => {
    setStatus('connected')
    emitSync()
  })
  // Hết số lần tự nối lại: tự bắt đầu lại từ đầu
  c.onclose(() => {
    if (connection !== c) return
    setStatus('reconnecting')
    retryTimer = window.setTimeout(() => connection === c && void start(c), 10_000)
  })
  connection = c
  void start(c)
}

function disconnect() {
  const c = connection
  connection = null
  window.clearTimeout(retryTimer)
  setStatus('idle')
  void c?.stop()
}

/** Nghe sự kiện realtime. Trả hàm hủy nghe; hết người nghe thì đóng kết nối (chờ một chút để đổi trang không phải nối lại) */
export function subscribeRealtime(l: RealtimeListeners): () => void {
  listeners.add(l)
  window.clearTimeout(stopTimer)
  if (USE_MOCK) setStatus('connected')
  else connect()
  return () => {
    listeners.delete(l)
    if (listeners.size > 0) return
    stopTimer = window.setTimeout(() => (USE_MOCK ? setStatus('idle') : disconnect()), 2000)
  }
}

/** Trạng thái kết nối, để màn chat báo "Đang kết nối lại…" */
export function useRealtimeStatus(): RealtimeStatus {
  return useSyncExternalStore(
    (l) => {
      statusListeners.add(l)
      return () => statusListeners.delete(l)
    },
    () => status,
  )
}

/** Dữ liệu giả phát sự kiện như server (src/api/mock/chat.ts) */
export function emitMockRealtime(event: 'message', payload: ChatMessage): void
export function emitMockRealtime(event: 'read', payload: ReadReceipt): void
export function emitMockRealtime(event: 'message' | 'read', payload: ChatMessage | ReadReceipt) {
  if (event === 'message') emit('message', payload as ChatMessage)
  else emit('read', payload as ReadReceipt)
}
