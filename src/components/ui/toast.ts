import { useSyncExternalStore } from 'react'

// Thông báo nhỏ góc dưới màn hình ("Đã lưu tin", "Đã chép đường dẫn", lỗi khi lưu...). Gọi toast() ở bất kỳ đâu.

export type ToastTone = 'info' | 'success' | 'error'
export type ToastItem = { id: number; text: string; tone: ToastTone; action?: { label: string; to: string } }

let items: ToastItem[] = []
let nextId = 1
const listeners = new Set<() => void>()

function emit() {
  for (const l of listeners) l()
}

export function toast(text: string, options: { tone?: ToastTone; action?: ToastItem['action']; ms?: number } = {}) {
  const id = nextId++
  // Tối đa 3 thông báo cùng lúc, cái cũ nhất đi trước
  items = [...items.slice(-2), { id, text, tone: options.tone ?? 'info', action: options.action }]
  emit()
  window.setTimeout(() => dismissToast(id), options.ms ?? (options.tone === 'error' ? 6000 : 3500))
}

export function dismissToast(id: number) {
  if (!items.some((t) => t.id === id)) return
  items = items.filter((t) => t.id !== id)
  emit()
}

export function useToasts(): ToastItem[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => items,
  )
}
