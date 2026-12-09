import type { AppNotification, NotificationPage } from '@/types/notification'
import { ApiError } from '../client'
import { emitRealtime } from '../realtimeBus'
import { simulate } from './delay'
import { mutate, SAMPLE_LANDLORD_ID, SAMPLE_TENANT_ID, userOf, type Db, type MockNotification, type MockUser } from './db'

// Bản giả của trung tâm thông báo (NotificationService.cs): lưu theo người dùng, trang mới nhất trước, đánh dấu đã đọc.
// Các màn giả gọi notify() ở đúng chỗ backend gọi NotifyAsync (đặt lịch, xác nhận, từ chối, hủy lịch; mời, chấp nhận ở ghép).
// Câu tiếng Anh giống NotificationTemplates.cs; data có "args" như backend để giao diện tự dựng câu theo ngôn ngữ đang chọn.

const MAX_PAGE = 50 // NotificationService.MaxPageSize
const HOUR = 3_600_000

const TEMPLATES: Record<string, [string, string]> = {
  AppointmentRequested: ['New viewing request', '{name} wants to view "{room}" at {time}.'],
  AppointmentConfirmed: ['Viewing confirmed', 'The landlord confirmed your viewing of "{room}" at {time}.'],
  AppointmentRejected: ['Viewing declined', 'Your viewing of "{room}" at {time} was declined: {reason}'],
  AppointmentCancelled: ['Viewing cancelled', '{name} cancelled the viewing of "{room}" at {time}: {reason}'],
  ListingApproved: ['Listing approved', '"{room}" is now visible to tenants.'],
  ListingRejected: ['Listing rejected', '"{room}" was not approved: {reason}. Edit it to resubmit.'],
  ConfirmAvailableReminder: ['Is the room still available?', 'Confirm "{room}" is still available to keep the listing visible.'],
  InvoiceSent: ['New invoice', 'The {period} invoice for "{room}" is {amount} VND, due {due}.'],
  RoommateInvitation: ['Roommate invitation', '{name} wants to be your roommate.'],
  RoommateInvitationAccepted: ['Invitation accepted', '{name} accepted your roommate invitation.'],
  RoommateMatch: ['New roommate matches', '{matches} you 80% or more.'],
}

function render(type: string, args: Record<string, string>): [string, string] {
  const [title, body] = TEMPLATES[type] ?? [type, '']
  const fill = (text: string) =>
    text.replace(/\{(\w+)\}/g, (_, key: string) => {
      const value = args[key] ?? ''
      if (key !== 'time') return value
      const at = new Date(value)
      return `${at.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Ho_Chi_Minh' })}, ${at.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' })}`
    })
  return [fill(title), fill(body)]
}

function toResponse(n: MockNotification): AppNotification {
  const { userId: _userId, ...rest } = n
  return rest
}

/** Người đang đăng nhập ở tab này (chỉ để quyết định có phát realtime hay không) */
function signedInUserId(): string | null {
  try {
    return (JSON.parse(localStorage.getItem('roommate.session') ?? 'null') as { user?: { id?: string } } | null)?.user?.id ?? null
  } catch {
    return null
  }
}

/** Lưu một thông báo (không phát realtime): dùng cho thông báo mẫu và trong notify() */
function add(data: Db, userId: string, type: string, args: Record<string, string>, ids: Record<string, string> = {}, at = new Date().toISOString()) {
  const [title, body] = render(type, args)
  const n: MockNotification = {
    id: crypto.randomUUID(),
    userId,
    type,
    title,
    body,
    data: { ...ids, ...(Object.keys(args).length ? { args } : {}) },
    readAt: null,
    createdAt: at,
  }
  data.notifications.push(n)
  return n
}

/**
 * Thêm một thông báo (NotificationService.NotifyAsync). `ids`: mã để mở đúng màn hình; `args`: giá trị chèn vào câu, lưu kèm
 * trong data.args. Phát sự kiện realtime "notification" sau khi lưu, chỉ khi người nhận đang đăng nhập ở tab này.
 */
export function notify(data: Db, userId: string, type: string, args: Record<string, string>, ids: Record<string, string> = {}) {
  const n = add(data, userId, type, args, ids)
  if (signedInUserId() === userId) window.setTimeout(() => emitRealtime('notification', toResponse(n)), 0)
  return n
}

/** Vài thông báo mẫu cho người thuê mẫu và chủ trọ mẫu, thêm một lần để màn Thông báo có nội dung ngay */
function seed(data: Db, user: MockUser) {
  const seeded = data.notificationsSeeded ?? []
  if (seeded.includes(user.id)) return
  data.notificationsSeeded = [...seeded, user.id]
  const ago = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString()
  const read = (n: MockNotification, hours: number) => (n.readAt = ago(hours))
  // Giờ hẹn mẫu: 9:00 sáng mai giờ Việt Nam
  const vn = new Date(Date.now() + 7 * HOUR + 24 * HOUR)
  const tomorrow9 = new Date(Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate(), 2, 0)).toISOString()
  const rooms = data.listingRooms.filter((r) => !r.deletedAt)
  const room = (code: string) => rooms.find((r) => r.roomCode === code) ?? rooms[0]

  if (user.id === SAMPLE_LANDLORD_ID && rooms.length) {
    const p101 = room('P101')
    read(add(data, user.id, 'ListingApproved', { room: p101.title }, { roomId: p101.id }, ago(96)), 90)
    const p201 = room('P201')
    read(add(data, user.id, 'ConfirmAvailableReminder', { room: p201.title }, { roomId: p201.id }, ago(50)), 40)
    const rejected = rooms.find((r) => r.approvalStatus === 'Rejected') ?? room('P203')
    add(
      data,
      user.id,
      'ListingRejected',
      { room: rejected.title, reason: 'WrongPhotos, WrongInformation: Ảnh thứ 2 bị mờ, diện tích ghi chưa khớp ảnh.', reasons: 'WrongPhotos,WrongInformation', note: 'Ảnh thứ 2 bị mờ, diện tích ghi chưa khớp ảnh.' },
      { roomId: rejected.id },
      ago(5),
    )
    add(data, user.id, 'AppointmentRequested', { name: 'Lê Hoàng Nam', room: p101.title, time: tomorrow9 }, { roomId: p101.id }, ago(0.5))
  }
  if (user.id === SAMPLE_TENANT_ID && rooms.length) {
    const p102 = room('P102')
    read(add(data, user.id, 'InvoiceSent', { period: '2026-11', room: p102.title, amount: '3450000', due: '2026-12-05' }, {}, ago(80)), 70)
    read(add(data, user.id, 'RoommateMatch', { matches: '3 new roommate profiles match' }, { count: '3' }, ago(26)), 20)
    add(data, user.id, 'AppointmentConfirmed', { room: p102.title, time: tomorrow9 }, { roomId: p102.id }, ago(2))
  }
}

export function mockGetNotifications(token: string | null, before: string | null, limit: number): Promise<NotificationPage> {
  return simulate(() => {
    const user = userOf(token)
    return mutate((data) => {
      seed(data, user)
      const mine = data.notifications.filter((n) => n.userId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
      const size = Math.min(Math.max(1, limit), MAX_PAGE)
      const start = before ? mine.findIndex((n) => n.id === before) + 1 : 0
      const items = (start > 0 || !before ? mine.slice(start, start + size) : []).map(toResponse)
      return {
        items,
        unreadCount: mine.filter((n) => !n.readAt).length,
        nextBefore: items.length === size ? items[items.length - 1].id : null,
      }
    })
  }, 300)
}

export function mockUnreadCount(token: string | null): Promise<number> {
  return simulate(() => {
    const user = userOf(token)
    return mutate((data) => {
      seed(data, user)
      return data.notifications.filter((n) => n.userId === user.id && !n.readAt).length
    })
  }, 200)
}

export function mockMarkRead(token: string | null, id: string): Promise<void> {
  return simulate(() => {
    const user = userOf(token)
    mutate((data) => {
      const n = data.notifications.find((x) => x.id === id && x.userId === user.id)
      if (!n) throw new ApiError(404, 'NOTIFICATION_NOT_FOUND')
      n.readAt ??= new Date().toISOString()
    })
  }, 150)
}

export function mockMarkAllRead(token: string | null): Promise<void> {
  return simulate(() => {
    const user = userOf(token)
    const at = new Date().toISOString()
    mutate((data) => {
      for (const n of data.notifications) if (n.userId === user.id && !n.readAt) n.readAt = at
    })
  }, 250)
}
