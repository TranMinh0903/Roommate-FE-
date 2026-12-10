import { useEffect, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { getUnreadNotificationCount } from '@/api/notifications'
import { subscribeRealtime } from '@/api/realtime'
import { useUser } from '@/auth/session'
import { toast } from '@/components/ui/toast'
import { paths } from '@/routes'
import { notificationView } from './notificationView'

// Số thông báo chưa đọc của người đang đăng nhập, dùng chung cho chuông trên thanh menu, tab Thông báo và màn Thông báo.
// Thanh menu gọi useNotificationsLive() một lần: nghe realtime "notification" để tăng số và báo nhỏ; nối lại thì tải lại số.

type State = { userId: string | null; count: number | null }

let state: State = { userId: null, count: null }
const listeners = new Set<() => void>()

function set(next: State) {
  state = next
  for (const l of listeners) l()
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** Đặt lại số chưa đọc (sau khi tải trang thông báo, đánh dấu đã đọc hết) */
export function setUnreadCount(count: number) {
  set({ ...state, count: Math.max(0, count) })
}

/** Cộng/trừ số chưa đọc (thông báo mới tới, vừa đọc một thông báo) */
export function changeUnreadCount(delta: number) {
  if (state.count !== null) setUnreadCount(state.count + delta)
}

async function refresh(userId: string) {
  try {
    const count = await getUnreadNotificationCount()
    if (state.userId === userId) setUnreadCount(count)
  } catch {
    // Mất mạng hoặc phiên hết hạn: giữ số cũ, lần sau tải lại
  }
}

/** Số thông báo chưa đọc; null khi chưa đăng nhập hoặc chưa tải xong */
export function useUnreadNotifications(): number | null {
  const userId = useUser()?.id ?? null
  const snapshot = useSyncExternalStore(subscribe, () => state)
  useEffect(() => {
    if (!userId) {
      if (state.userId) set({ userId: null, count: null })
    } else if (state.userId !== userId) {
      set({ userId, count: null })
      void refresh(userId)
    }
  }, [userId])
  return snapshot.userId === userId ? snapshot.count : null
}

/** Nghe thông báo mới theo thời gian thực (gọi một lần ở thanh menu): tăng số chưa đọc, hiện báo nhỏ kèm nút mở */
export function useNotificationsLive() {
  const { t } = useTranslation()
  const user = useUser()
  const userId = user?.id ?? null
  const role = user?.role ?? 'Tenant'
  useEffect(() => {
    if (!userId) return
    return subscribeRealtime({
      notification: (n) => {
        changeUnreadCount(1)
        const view = notificationView(n, role, t)
        toast(view.title, { action: { label: t('notifications.toastAction'), to: view.to ?? paths.notifications }, ms: 6000 })
      },
      sync: () => void refresh(userId),
    })
  }, [userId, role, t])
}
