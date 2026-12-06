// Kiểu dữ liệu tin nhắn, khớp RoomMate.Domain/DTO/ResponseModel/ChatResponses.cs (và HouseholdSummary trong TenancyResponses.cs).
// Id tin nhắn là số (long trong database, tăng dần); id hội thoại, người dùng là chuỗi (Guid).

import type { RoomStatus } from './room'
import type { PersonSummary } from './roomDetail'

/**
 * RoomInquiry: người thuê hỏi chủ trọ về một phòng (FR-CHAT-01, BR-30).
 * Roommate: hai người ở ghép, sau khi lời mời được chấp nhận (BR-45).
 * Household: chat nhóm của những người đang ở cùng một lượt thuê (FR-TEN-06), không có chủ trọ.
 */
export type ConversationType = 'RoomInquiry' | 'Roommate' | 'Household'

/** RoomCard: thẻ phòng tự đính kèm ở đầu cuộc chat hỏi phòng (BR-30). System: tin của hệ thống, không có người gửi */
export type MessageType = 'Text' | 'Image' | 'System' | 'RoomCard'

/** Thẻ phòng của cuộc chat hỏi phòng. isAvailable = false: tin không còn mở được (đã gỡ, bị ẩn, chưa duyệt) */
export interface ChatRoomCard {
  id: string
  title: string
  coverImageUrl: string | null
  monthlyRent: number
  status: RoomStatus
  isAvailable: boolean
}

export interface ChatMessage {
  id: number
  conversationId: string
  /** null với tin hệ thống và thẻ phòng */
  senderId: string | null
  type: MessageType
  content: string | null
  imageUrls: string[]
  /** ISO 8601 UTC */
  createdAt: string
}

/** Nhóm ở cùng một lượt thuê: tên phòng và những thành viên đang ở */
export interface HouseholdSummary {
  tenancyId: string
  name: string
  members: PersonSummary[]
}

/**
 * Một hội thoại nhìn từ người đang đăng nhập (ConversationResponse).
 * otherLastReadMessageId: tin cuối bên kia đã xem, để hiện "Đã xem" (FR-CHAT-02). Chat nhóm luôn null.
 * iBlocked: mình đang chặn người kia. blockedMe: người kia chặn mình, không gửi được tin (BR-31).
 * Chat nhóm: otherUser null, household có tên phòng và các thành viên.
 * Tài khoản đã xóa hiện tên "Deleted user", không có ảnh (BR-08).
 */
export interface Conversation {
  id: string
  type: ConversationType
  room: ChatRoomCard | null
  otherUser: PersonSummary | null
  lastMessage: ChatMessage | null
  unreadCount: number
  myLastReadMessageId: number | null
  otherLastReadMessageId: number | null
  iBlocked: boolean
  blockedMe: boolean
  lastMessageAt: string | null
  createdAt: string
  household?: HouseholdSummary | null
}

/** Tin mới nhất trước. nextBefore: gửi lại làm `before` để tải tin cũ hơn; null là hết */
export interface MessagePage {
  items: ChatMessage[]
  nextBefore: number | null
}

/** Sự kiện realtime "read": `userId` đã xem tới tin `lastReadMessageId` */
export interface ReadReceipt {
  conversationId: string
  userId: string
  lastReadMessageId: number
}

export interface BlockedUser {
  user: PersonSummary
  blockedAt: string
}
