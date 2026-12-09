import { HubConnectionBuilder, LogLevel, type HubConnection } from '@microsoft/signalr'
import type { ChatMessage, ReadReceipt } from '@/types/chat'
import type { AppNotification } from '@/types/notification'
import { currentAccessToken, USE_MOCK } from './client'
import { emitRealtime, emitRealtimeSync, realtimeListeners, setRealtimeStatus, type RealtimeListeners } from './realtimeBus'

export { useRealtimeStatus, type RealtimeListeners, type RealtimeStatus } from './realtimeBus'

// Kênh realtime của backend (RealtimeHub.cs): SignalR ở /hubs/realtime, cần access token (gửi qua query access_token,
// thư viện SignalR tự làm). Server chỉ đẩy sự kiện xuống; gửi tin, đánh dấu đã xem đều đi qua REST API.
//   "message" → ChatMessage   tin mới trong hội thoại mình tham gia (cả tin mình vừa gửi, để các tab khác cũng thấy)
//   "read"    → ReadReceipt   người kia đã xem tới tin nào
//   "notification" → AppNotification  thông báo mới của mình (chuông trên thanh menu, màn Thông báo)
//
// Chỉ mở kết nối khi có màn đang nghe (subscribeRealtime), đóng khi không còn ai nghe. Mất kết nối thì tự nối lại;
// mỗi lần nối được (kể cả lần đầu) gọi `sync` để màn tải lại phần có thể đã lỡ trong lúc mất kết nối.
// Chế độ dữ liệu giả: không mở kết nối, src/api/mock/chat.ts phát sự kiện qua emitRealtime (src/api/realtimeBus.ts).

let connection: HubConnection | null = null
let stopTimer: number | undefined
let retryTimer: number | undefined

/** Cùng máy chủ với API: VITE_API_BASE_URL "/api" → "/hubs/realtime"; "https://api.x.vn/api" → "https://api.x.vn/hubs/realtime" */
function hubUrl(): string {
  const api = new URL(import.meta.env.VITE_API_BASE_URL || '/api', window.location.origin)
  return new URL('/hubs/realtime', api).toString()
}

async function start(c: HubConnection) {
  window.clearTimeout(retryTimer)
  setRealtimeStatus('connecting')
  try {
    await c.start()
    if (connection !== c) return
    setRealtimeStatus('connected')
    emitRealtimeSync()
  } catch {
    // Backend chưa chạy, token hết hạn giữa chừng...: thử lại sau, chừng nào còn màn đang nghe
    if (connection !== c) return
    setRealtimeStatus('reconnecting')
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
  c.on('message', (m: ChatMessage) => emitRealtime('message', m))
  c.on('read', (r: ReadReceipt) => emitRealtime('read', r))
  c.on('notification', (n: AppNotification) => emitRealtime('notification', n))
  c.onreconnecting(() => setRealtimeStatus('reconnecting'))
  c.onreconnected(() => {
    setRealtimeStatus('connected')
    emitRealtimeSync()
  })
  // Hết số lần tự nối lại: tự bắt đầu lại từ đầu
  c.onclose(() => {
    if (connection !== c) return
    setRealtimeStatus('reconnecting')
    retryTimer = window.setTimeout(() => connection === c && void start(c), 10_000)
  })
  connection = c
  void start(c)
}

function disconnect() {
  const c = connection
  connection = null
  window.clearTimeout(retryTimer)
  setRealtimeStatus('idle')
  void c?.stop()
}

/** Nghe sự kiện realtime. Trả hàm hủy nghe; hết người nghe thì đóng kết nối (chờ một chút để đổi trang không phải nối lại) */
export function subscribeRealtime(l: RealtimeListeners): () => void {
  realtimeListeners.add(l)
  window.clearTimeout(stopTimer)
  if (USE_MOCK) setRealtimeStatus('connected')
  else connect()
  return () => {
    realtimeListeners.delete(l)
    if (realtimeListeners.size > 0) return
    stopTimer = window.setTimeout(() => (USE_MOCK ? setRealtimeStatus('idle') : disconnect()), 2000)
  }
}
