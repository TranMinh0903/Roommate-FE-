// Hiển thị hội thoại và tin nhắn: tên, dòng xem trước, giờ, gộp tin mới vào danh sách mà không trùng.

import type { TFunction } from 'i18next'
import type { ChatMessage, Conversation } from '@/types/chat'
import type { PersonSummary } from '@/types/roomDetail'
import { currentLocale } from '@/i18n'
import { dayMonth, parseUtc } from './format'

/** Tên backend đặt cho tài khoản đã xóa (UserService.DeletedUserName, BR-08) */
const DELETED_USER_NAME = 'Deleted user'

export function isDeletedUser(person: PersonSummary | null | undefined): boolean {
  return person?.fullName === DELETED_USER_NAME
}

export function personName(person: PersonSummary | null | undefined, t: TFunction): string {
  if (!person) return t('messages.formerMember')
  return isDeletedUser(person) ? t('messages.deletedUser') : person.fullName
}

/** Tên hội thoại: tên nhóm phòng (chat nhóm) hoặc tên người kia */
export function conversationTitle(c: Conversation, t: TFunction): string {
  if (c.type === 'Household') return c.household?.name ?? t('messages.type.Household')
  return personName(c.otherUser, t)
}

/** Người gửi một tin trong hội thoại (null với tin hệ thống, thẻ phòng hoặc thành viên đã rời nhóm) */
export function senderOf(c: Conversation, senderId: string | null): PersonSummary | null {
  if (!senderId) return null
  if (c.otherUser?.id === senderId) return c.otherUser
  return c.household?.members.find((m) => m.id === senderId) ?? null
}

/** Nội dung ngắn của một tin, dùng cho danh sách hội thoại */
export function messageSummary(m: ChatMessage, t: TFunction): string {
  if (m.type === 'RoomCard') return t('messages.roomCardPreview', { title: m.content ?? '' })
  const text = m.content?.replace(/\s+/g, ' ').trim()
  if (text) return text
  return m.imageUrls.length ? t('messages.photos', { count: m.imageUrls.length }) : ''
}

/** Dòng xem trước dưới tên hội thoại: thêm "Bạn: " khi tin cuối là của mình */
export function previewText(c: Conversation, myId: string, t: TFunction): string {
  const m = c.lastMessage
  if (!m) return ''
  const text = messageSummary(m, t)
  return m.senderId === myId ? t('messages.you', { text }) : text
}

function sameLocalDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

/** "09:30" theo giờ của máy */
export function clockTime(iso: string): string {
  return parseUtc(iso).toLocaleTimeString(currentLocale(), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
}

/** Giờ ở danh sách hội thoại: hôm nay ghi giờ, trong tuần ghi thứ, xa hơn ghi ngày */
export function listTime(iso: string, now = new Date()): string {
  const date = parseUtc(iso)
  if (sameLocalDay(date, now)) return clockTime(iso)
  const days = (now.getTime() - date.getTime()) / 86_400_000
  if (days < 6) return date.toLocaleDateString(currentLocale(), { weekday: 'short' })
  return dayMonth(date)
}

/** Dòng chia ngày trong khung chat: "Hôm nay", "Hôm qua", hoặc "Thứ Hai, 30/11/2026" */
export function dayLabel(iso: string, now = new Date()): string {
  const date = parseUtc(iso)
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const diff = Math.round((startOf(now) - startOf(date)) / 86_400_000)
  if (diff === 0 || diff === 1) {
    const text = new Intl.RelativeTimeFormat(currentLocale(), { numeric: 'auto' }).format(-diff, 'day')
    return text.charAt(0).toUpperCase() + text.slice(1)
  }
  return date.toLocaleDateString(currentLocale(), { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })
}

export function isSameDay(a: string, b: string): boolean {
  return sameLocalDay(parseUtc(a), parseUtc(b))
}

/** Gộp tin mới vào danh sách (tăng dần theo id), bỏ tin trùng id: tin vừa gửi có thể tới qua cả API lẫn realtime */
export function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  if (incoming.length === 0) return current
  const byId = new Map(current.map((m) => [m.id, m]))
  for (const m of incoming) byId.set(m.id, m)
  return [...byId.values()].sort((a, b) => a.id - b.id)
}

/** Thời điểm để xếp hội thoại: tin cuối, hoặc lúc tạo */
export function activityAt(c: Conversation): number {
  return parseUtc(c.lastMessageAt ?? c.createdAt).getTime()
}

/** Thay (hoặc thêm) một hội thoại rồi xếp lại, mới nhất trước */
export function upsertConversation(list: Conversation[], c: Conversation): Conversation[] {
  return [c, ...list.filter((x) => x.id !== c.id)].sort((a, b) => activityAt(b) - activityAt(a))
}
