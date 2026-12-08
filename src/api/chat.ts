import type { BlockedUser, ChatMessage, Conversation, MessagePage } from '@/types/chat'
import { CHAT } from '@/lib/rules'
import { currentAccessToken, request, USE_MOCK } from './client'
import * as mock from './mock/chat'

// Tin nhắn (ChatController.cs, FR-CHAT-01 đến FR-CHAT-04), cần đăng nhập:
//   GET    /api/conversations                      → Conversation[]  tin mới nhất trước, kèm số tin chưa đọc
//   GET    /api/conversations/{id}                 → Conversation
//   GET    /api/conversations/{id}/messages?before&limit → MessagePage  tin mới nhất trước; before = nextBefore để tải tin cũ hơn
//   POST   /api/conversations/{id}/messages        { content?, imageUrls? } → ChatMessage (201)
//   POST   /api/conversations/{id}/read            { lastMessageId } → Conversation  "đã xem" tới tin này
//   POST   /api/users/{userId}/block               chặn; DELETE cùng đường dẫn để bỏ chặn
//   GET    /api/users/me/blocks                    → BlockedUser[]
// Bắt đầu chat từ trang phòng: startConversation trong src/api/rooms.ts. Báo cáo hội thoại: src/api/reports.ts.
// Tin mới và "đã xem" của người kia tới qua SignalR (src/api/realtime.ts).
//
// Ảnh trong tin: backend nhận imageUrls là link https đã tải lên Cloudinary, nhưng chưa có API tải ảnh lên cho web,
// nên web mới gửi được chữ; ảnh do app gửi vẫn hiện được.

export async function getConversations(signal?: AbortSignal): Promise<Conversation[]> {
  if (USE_MOCK) return mock.mockConversations(await currentAccessToken())
  return request<Conversation[]>('/conversations', { signal })
}

export async function getConversation(id: string, signal?: AbortSignal): Promise<Conversation> {
  if (USE_MOCK) return mock.mockConversation(id, await currentAccessToken())
  return request<Conversation>(`/conversations/${id}`, { signal })
}

export async function getMessages(id: string, before: number | null = null, signal?: AbortSignal): Promise<MessagePage> {
  if (USE_MOCK) return mock.mockMessages(id, await currentAccessToken(), before, CHAT.pageSize)
  return request<MessagePage>(`/conversations/${id}/messages`, { query: { before, limit: CHAT.pageSize }, signal })
}

export async function sendMessage(id: string, content: string): Promise<ChatMessage> {
  if (USE_MOCK) return mock.mockSendMessage(id, await currentAccessToken(), content)
  return request<ChatMessage>(`/conversations/${id}/messages`, { method: 'POST', json: { content } })
}

export async function markConversationRead(id: string, lastMessageId: number): Promise<Conversation> {
  if (USE_MOCK) return mock.mockMarkRead(id, await currentAccessToken(), lastMessageId)
  return request<Conversation>(`/conversations/${id}/read`, { method: 'POST', json: { lastMessageId } })
}

export async function blockUser(userId: string): Promise<void> {
  if (USE_MOCK) {
    await mock.mockBlock(userId, await currentAccessToken())
    return
  }
  await request<null>(`/users/${userId}/block`, { method: 'POST' })
}

export async function unblockUser(userId: string): Promise<void> {
  if (USE_MOCK) {
    await mock.mockUnblock(userId, await currentAccessToken())
    return
  }
  await request<null>(`/users/${userId}/block`, { method: 'DELETE' })
}

export async function getBlockedUsers(): Promise<BlockedUser[]> {
  if (USE_MOCK) return mock.mockBlocks(await currentAccessToken())
  return request<BlockedUser[]>('/users/me/blocks')
}
