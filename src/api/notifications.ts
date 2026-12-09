import type { NotificationPage } from '@/types/notification'
import { currentAccessToken, request, USE_MOCK } from './client'
import * as mock from './mock/notifications'

// Trung tâm thông báo (NotificationsController.cs, FR-NOTI-01), cần đăng nhập:
//   GET  /api/notifications?before&limit       → NotificationPage  mới nhất trước, limit 1-50 (mặc định 20); before = nextBefore
//   GET  /api/notifications/unread-count       → { unreadCount }
//   POST /api/notifications/{id}/read          đánh dấu đã đọc (đọc rồi thì không lỗi)
//   POST /api/notifications/read-all           đánh dấu đã đọc hết
// Thông báo mới tới qua realtime, sự kiện "notification" (src/api/realtime.ts). Backend giữ thông báo 90 ngày (BR-38).
// Token FCM và bật/tắt từng loại thông báo đẩy (/api/users/me/push-token, notification-settings) chỉ dùng ở app điện thoại.

export const NOTIFICATION_PAGE_SIZE = 20

export async function getNotifications(before: string | null = null, limit = NOTIFICATION_PAGE_SIZE): Promise<NotificationPage> {
  if (USE_MOCK) return mock.mockGetNotifications(await currentAccessToken(), before, limit)
  const query = new URLSearchParams({ limit: String(limit) })
  if (before) query.set('before', before)
  return request<NotificationPage>(`/notifications?${query}`)
}

export async function getUnreadNotificationCount(): Promise<number> {
  if (USE_MOCK) return mock.mockUnreadCount(await currentAccessToken())
  return (await request<{ unreadCount: number }>('/notifications/unread-count')).unreadCount
}

export async function markNotificationRead(id: string): Promise<void> {
  if (USE_MOCK) return mock.mockMarkRead(await currentAccessToken(), id)
  await request<null>(`/notifications/${id}/read`, { method: 'POST' })
}

export async function markAllNotificationsRead(): Promise<void> {
  if (USE_MOCK) return mock.mockMarkAllRead(await currentAccessToken())
  await request<null>('/notifications/read-all', { method: 'POST' })
}
