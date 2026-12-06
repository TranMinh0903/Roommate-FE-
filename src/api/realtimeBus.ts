import { useSyncExternalStore } from 'react'
import type { ChatMessage, ReadReceipt } from '@/types/chat'

// Nơi các màn đăng ký nghe sự kiện realtime và nơi phát sự kiện tới họ. Tách khỏi src/api/realtime.ts (kết nối SignalR)
// để dữ liệu giả (src/api/mock/chat.ts) phát được sự kiện mà không kéo thư viện SignalR vào các trang khác.

export type RealtimeStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting'

export type RealtimeListeners = {
  message?: (message: ChatMessage) => void
  read?: (receipt: ReadReceipt) => void
  /** Vừa kết nối hoặc kết nối lại: tải lại dữ liệu để không sót tin */
  sync?: () => void
}

export const realtimeListeners = new Set<RealtimeListeners>()

export function emitRealtime(event: 'message', payload: ChatMessage): void
export function emitRealtime(event: 'read', payload: ReadReceipt): void
export function emitRealtime(event: 'message' | 'read', payload: ChatMessage | ReadReceipt) {
  for (const l of realtimeListeners) {
    if (event === 'message') l.message?.(payload as ChatMessage)
    else l.read?.(payload as ReadReceipt)
  }
}

export function emitRealtimeSync() {
  for (const l of realtimeListeners) l.sync?.()
}

// ---- Trạng thái kết nối ----

let status: RealtimeStatus = 'idle'
const statusListeners = new Set<() => void>()

export function setRealtimeStatus(next: RealtimeStatus) {
  if (status === next) return
  status = next
  for (const l of statusListeners) l()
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
