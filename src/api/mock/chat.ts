import type { BlockedUser, ChatMessage, ChatRoomCard, Conversation, MessagePage } from '@/types/chat'
import type { PersonSummary } from '@/types/roomDetail'
import { CHAT } from '@/lib/rules'
import { ApiError } from '../client'
import { emitRealtime } from '../realtimeBus'
import { mockRooms, type MockRoom } from './data'
import { invalid, simulate } from './delay'
import { mutate, read, requireRole, SAMPLE_LANDLORD_ID, SAMPLE_TENANT_ID, SAMPLE_VIEWERS, userOf, type Db, type MockConversation } from './db'
import { isDeletedRoom, readMockRoom, sampleLandlordRooms } from './landlord'
import { isSampleRoommate, SAMPLE_ROOMMATE_REPLY } from './roommateSeed'
import { detailOf } from './rooms'
import { isUploadedImageUrl } from './uploads'

// Bản giả của ChatService (backend): hội thoại hỏi phòng, hội thoại ở ghép, tin nhắn, đã xem, chặn. Có cùng kiểm tra và mã lỗi như backend.
// Sự kiện realtime ("message", "read") phát qua emitRealtime (src/api/realtimeBus.ts) thay cho SignalR.
// Để thử được giao diện realtime: tin đầu tiên người thuê gửi trong một hội thoại, chủ trọ giả (hoặc bạn ở ghép mẫu) "xem" sau
// 2 giây và trả lời một lần sau 4 giây. Chủ trọ giả không có tài khoản đăng nhập được (chỉ có tên lấy từ tin phòng); phòng của chủ trọ mẫu
// chutro@roommate.vn thì không tự trả lời, vì đó là tài khoản thật: đăng nhập chủ trọ mẫu để trả lời.
// Chủ trọ mẫu có sẵn hai hội thoại với người thuê giả (SAMPLE_VIEWERS) có lịch xem phòng, để nút nhắn tin ở Lịch xem phòng dùng được.
// Lời mời ở ghép chưa được chấp nhận (src/api/mock/roommates.ts) không phải cuộc chat: không hiện trong danh sách, mở thì 404,
// gửi tin thì 403 ROOMMATE_NOT_ACCEPTED (BR-45).

const MINUTE = 60_000

type OldConversation = { id: string; roomId: string; tenantId: string }

/** Phòng của hội thoại, kể cả phòng chủ trọ đã xóa (thẻ phòng vẫn hiện, ghi là không còn); hội thoại ở ghép không có phòng */
function roomOf(roomId: string | null): MockRoom | undefined {
  return roomId ? readMockRoom(roomId, true) : undefined
}

/** Phòng mở được như trang chi tiết: Đã duyệt, không Ẩn, chưa xóa */
function isOpenable(room: MockRoom): boolean {
  return (room.approvalStatus ?? 'Approved') === 'Approved' && room.status !== 'Hidden' && !read((data) => isDeletedRoom(data, room.id))
}

function landlordOf(room: MockRoom): PersonSummary {
  const { id, fullName } = detailOf(room, false).landlord
  return { id, fullName, avatarUrl: null }
}

export function nextMessageId(data: Db): number {
  return data.messages.reduce((max, m) => Math.max(max, m.id), 1000) + 1
}

function newConversation(data: Db, room: MockRoom, tenantId: string, at: number): MockConversation {
  const createdAt = new Date(at).toISOString()
  const conversation: MockConversation = {
    id: crypto.randomUUID(),
    type: 'RoomInquiry',
    roomId: room.id,
    userAId: tenantId,
    userBId: landlordOf(room).id,
    userALastReadId: null,
    userBLastReadId: null,
    createdAt,
    lastMessageAt: createdAt,
  }
  data.conversations.push(conversation)
  // BR-30: cuộc chat tự đính kèm thẻ phòng ở đầu
  data.messages.push({ id: nextMessageId(data), conversationId: conversation.id, senderId: null, type: 'RoomCard', content: room.title, imageUrls: [], createdAt })
  return conversation
}

export function addText(data: Db, c: MockConversation, senderId: string, content: string | null, at: number, imageUrls: string[] = []): ChatMessage {
  // ChatService: tin chỉ có ảnh là type Image, có chữ là Text
  const type = content === null ? 'Image' : 'Text'
  const message: ChatMessage = { id: nextMessageId(data), conversationId: c.id, senderId, type, content, imageUrls, createdAt: new Date(at).toISOString() }
  data.messages.push(message)
  c.lastMessageAt = message.createdAt
  // Người gửi đã xem tin của chính mình
  if (senderId === c.userAId) c.userALastReadId = message.id
  else c.userBLastReadId = message.id
  return message
}

/** Dữ liệu cũ (trước khi có màn Tin nhắn) chỉ lưu { id, roomId, tenantId }; thêm hội thoại mẫu cho người thuê mẫu một lần */
function prepare(data: Db) {
  data.conversations = data.conversations.flatMap((raw) => {
    const c = raw as MockConversation | OldConversation
    if ('userAId' in c) return [c]
    const room = roomOf(c.roomId)
    if (!room) return []
    const createdAt = new Date().toISOString()
    data.messages.push({ id: nextMessageId(data), conversationId: c.id, senderId: null, type: 'RoomCard', content: room.title, imageUrls: [], createdAt })
    return [{ id: c.id, type: 'RoomInquiry', roomId: room.id, userAId: c.tenantId, userBId: landlordOf(room).id, userALastReadId: null, userBLastReadId: null, createdAt, lastMessageAt: createdAt } satisfies MockConversation]
  })
  seedLandlord(data)
  if (data.chatSeeded) return
  data.chatSeeded = true
  if (!data.users.some((u) => u.id === SAMPLE_TENANT_ID) || data.conversations.some((c) => c.type === 'RoomInquiry' && c.userAId === SAMPLE_TENANT_ID)) return

  const now = Date.now()
  const at = (minutesAgo: number) => now - minutesAgo * MINUTE
  const tenant = SAMPLE_TENANT_ID

  // Phòng có lịch hẹn đã xác nhận (src/api/mock/appointments.ts): đã đọc hết
  const first = mockRooms[4 % mockRooms.length]
  const a = newConversation(data, first, tenant, at(26 * 60))
  const landlordA = a.userBId
  addText(data, a, tenant, 'Chào anh/chị, phòng này còn trống không ạ? Em là sinh viên năm hai.', at(26 * 60 - 1))
  addText(data, a, landlordA, 'Còn em nhé. Em qua xem lúc nào cũng được, nhớ đặt lịch trong app giúp chị.', at(25 * 60))
  addText(data, a, tenant, 'Dạ em vừa đặt lịch sáng mai 9:30 rồi ạ.', at(24 * 60))
  const lastA = addText(data, a, landlordA, 'Ok em, chị xác nhận rồi. Tới cổng thì gọi chị nhé.', at(3 * 60))
  a.userALastReadId = lastA.id

  // Phòng có lịch đang chờ: chủ trọ nhắn hai tin chưa đọc
  const second = mockRooms[11 % mockRooms.length]
  const b = newConversation(data, second, tenant, at(5 * 60))
  const landlordB = b.userBId
  addText(data, b, tenant, 'Phòng có chỗ để xe máy không ạ? Gửi xe có tính thêm tiền không?', at(5 * 60 - 2))
  b.userBLastReadId = data.messages[data.messages.length - 1].id
  addText(data, b, landlordB, 'Có em, để xe trong nhà, tính chung 100 nghìn mỗi người.', at(40))
  addText(data, b, landlordB, 'Cổng khóa vân tay nên về trễ cũng được nha.', at(38))
}

/** Hội thoại mẫu của chủ trọ mẫu với hai người thuê giả đang có lịch xem phòng (src/api/mock/appointments.ts) */
function seedLandlord(data: Db) {
  if (data.landlordChatSeeded) return
  data.landlordChatSeeded = true
  if (!data.users.some((u) => u.id === SAMPLE_LANDLORD_ID) || sampleLandlordRooms.length < 3) return
  if (data.conversations.some((c) => c.userBId === SAMPLE_LANDLORD_ID && SAMPLE_VIEWERS.some((v) => v.id === c.userAId))) return

  const now = Date.now()
  const at = (minutesAgo: number) => now - minutesAgo * MINUTE
  const landlord = SAMPLE_LANDLORD_ID

  // Quốc Bảo hỏi chỗ để xe rồi đặt lịch; tin cuối chủ trọ chưa đọc
  const bao = SAMPLE_VIEWERS[0].id
  const a = newConversation(data, sampleLandlordRooms[1], bao, at(15 * 60))
  addText(data, a, bao, 'Chị ơi phòng này còn trống không ạ? Em với bạn có 2 xe máy.', at(15 * 60 - 1))
  addText(data, a, landlord, 'Còn em nhé. Xe để trong nhà, cổng khóa vân tay. Em đặt lịch trong app rồi qua xem.', at(14 * 60 + 30))
  addText(data, a, bao, 'Dạ em vừa đặt lịch xem lúc 18:30 rồi ạ, chị xác nhận giúp em nha.', at(14 * 60))

  // Ngọc Trâm đã được xác nhận lịch; đã đọc hết
  const tram = SAMPLE_VIEWERS[3].id
  const b = newConversation(data, sampleLandlordRooms[2], tram, at(52 * 60))
  addText(data, b, tram, 'Chị cho em hỏi tiền điện nước tính thế nào ạ?', at(52 * 60 - 1))
  const last = addText(data, b, landlord, 'Điện nước tính đúng bảng giá ghi trong tin phòng em nhé. Chị xác nhận lịch rồi, hẹn em sáng hôm đó.', at(40 * 60))
  b.userALastReadId = last.id
}

function isParticipant(c: MockConversation, userId: string) {
  return c.userAId === userId || c.userBId === userId
}

/** Lời mời ở ghép chưa được chấp nhận chưa phải cuộc chat (BR-45) */
function isUnacceptedRoommate(c: MockConversation) {
  return c.type === 'Roommate' && c.requestStatus !== 'Accepted'
}

/** Hội thoại mình tham gia; lời mời ở ghép chưa chấp nhận coi như không có, trừ khi gửi tin (để trả 403 rõ ràng) */
function findConversation(data: Db, id: string, userId: string, includeUnacceptedRoommate = false): MockConversation {
  const c = data.conversations.find((x) => x.id === id)
  if (!c || !isParticipant(c, userId) || (!includeUnacceptedRoommate && isUnacceptedRoommate(c))) throw new ApiError(404, 'CONVERSATION_NOT_FOUND')
  return c
}

function isBlocked(data: Db, blockerId: string, blockedId: string) {
  return data.blocks.some((b) => b.blockerId === blockerId && b.blockedId === blockedId)
}

/** Người có tài khoản lấy từ users (kèm ảnh đại diện); chủ trọ giả lấy theo phòng của hội thoại */
function personOf(data: Db, c: MockConversation | undefined, userId: string): PersonSummary {
  const user = data.users.find((u) => u.id === userId)
  if (user) return { id: user.id, fullName: user.fullName, avatarUrl: data.profiles[user.id]?.avatarUrl ?? null }
  // Người dùng đã xóa tài khoản (BR-08): tên thành "Deleted user", ảnh ẩn
  if (data.deletedUsers.some((u) => u.id === userId)) return { id: userId, fullName: 'Deleted user', avatarUrl: null }
  const viewer = SAMPLE_VIEWERS.find((v) => v.id === userId)
  if (viewer) return viewer
  const room = roomOf(c?.roomId ?? null)
  return room ? landlordOf(room) : { id: userId, fullName: 'Deleted user', avatarUrl: null }
}

function roomCard(roomId: string | null): ChatRoomCard | null {
  const room = roomOf(roomId)
  if (!room) return null
  return { id: room.id, title: room.title, coverImageUrl: room.coverImageUrl, monthlyRent: room.monthlyRent, status: room.status, isAvailable: isOpenable(room) }
}

function toConversation(data: Db, c: MockConversation, userId: string): Conversation {
  const mine = c.userAId === userId
  const otherId = mine ? c.userBId : c.userAId
  const myLastRead = mine ? c.userALastReadId : c.userBLastReadId
  const messages = data.messages.filter((m) => m.conversationId === c.id)
  const last = messages.reduce<ChatMessage | null>((best, m) => (!best || m.id > best.id ? m : best), null)
  return {
    id: c.id,
    type: c.type,
    room: roomCard(c.roomId),
    otherUser: personOf(data, c, otherId),
    lastMessage: last,
    // Giống ChatRepository.CountUnreadAsync: tin của người khác (không tính thẻ phòng, tin hệ thống) sau mốc đã xem
    unreadCount: messages.filter((m) => m.senderId !== null && m.senderId !== userId && m.id > (myLastRead ?? 0)).length,
    myLastReadMessageId: myLastRead,
    otherLastReadMessageId: mine ? c.userBLastReadId : c.userALastReadId,
    iBlocked: isBlocked(data, userId, otherId),
    blockedMe: isBlocked(data, otherId, userId),
    lastMessageAt: c.lastMessageAt,
    createdAt: c.createdAt,
    household: null,
  }
}

export function mockStartConversation(roomId: string, token: string | null): Promise<Conversation> {
  return simulate(() => {
    const user = requireRole(token, 'Tenant')
    const room = roomOf(roomId)
    if (!room || !isOpenable(room)) throw new ApiError(404, 'ROOM_NOT_FOUND')
    return mutate((data) => {
      prepare(data)
      const existing = data.conversations.find((c) => c.roomId === roomId && c.userAId === user.id)
      return toConversation(data, existing ?? newConversation(data, room, user.id, Date.now()), user.id)
    })
  }, 300)
}

export function mockConversations(token: string | null): Promise<Conversation[]> {
  return simulate(() => {
    const user = userOf(token)
    return mutate((data) => {
      prepare(data)
      return data.conversations
        .filter((c) => isParticipant(c, user.id) && !isUnacceptedRoommate(c))
        .sort((a, b) => Date.parse(b.lastMessageAt) - Date.parse(a.lastMessageAt))
        .map((c) => toConversation(data, c, user.id))
    })
  })
}

export function mockConversation(id: string, token: string | null): Promise<Conversation> {
  return simulate(() => {
    const user = userOf(token)
    return mutate((data) => {
      prepare(data)
      return toConversation(data, findConversation(data, id, user.id), user.id)
    })
  }, 200)
}

export function mockMessages(id: string, token: string | null, before: number | null, limit: number): Promise<MessagePage> {
  return simulate(() => {
    const user = userOf(token)
    return mutate((data) => {
      prepare(data)
      findConversation(data, id, user.id)
      const size = Math.min(Math.max(limit, 1), 100)
      const items = data.messages
        .filter((m) => m.conversationId === id && (before === null || m.id < before))
        .sort((a, b) => b.id - a.id)
        .slice(0, size)
      return { items, nextBefore: items.length === size ? items[items.length - 1].id : null }
    })
  }, 250)
}

export function mockSendMessage(id: string, token: string | null, content: string, imageUrls: string[] = []): Promise<ChatMessage> {
  return simulate(() => {
    const user = userOf(token)
    // Cùng quy tắc với ChatValidator.ValidateMessage
    const text = content.trim() || null
    const images = imageUrls.map((u) => u.trim())
    const errors: Record<string, string[]> = {}
    if (text && text.length > CHAT.contentMax) errors.content = [`A message can have at most ${CHAT.contentMax} characters.`]
    if (images.length > CHAT.imagesMax) errors.imageUrls = [`A message can have at most ${CHAT.imagesMax} photos.`]
    else if (images.some((u) => !isUploadedImageUrl(u) || (u.startsWith('https://') && (u.length > 500 || !/\.(jpe?g|png|webp)$/i.test(new URL(u).pathname)))))
      errors.imageUrls = ['Each photo must be an https URL to a JPG, PNG or WEBP file.']
    if (!text && images.length === 0) errors.content = ['Write a message or attach a photo.']
    if (Object.keys(errors).length) throw invalid(errors)
    const { message, conversation, otherId, autoReply } = mutate((data) => {
      const c = findConversation(data, id, user.id, true)
      // BR-45: hai người chỉ chat được sau khi lời mời ở ghép được chấp nhận
      if (isUnacceptedRoommate(c)) throw new ApiError(403, 'ROOMMATE_NOT_ACCEPTED')
      const otherId = c.userAId === user.id ? c.userBId : c.userAId
      if (isBlocked(data, otherId, user.id)) throw new ApiError(403, 'BLOCKED_BY_USER')
      // Bên kia là chủ trọ giả (hỏi phòng; chủ trọ mẫu là tài khoản thật nên không trả lời thay) hoặc bạn ở ghép mẫu: tự trả lời một lần
      const bot = c.type === 'RoomInquiry' ? user.id === c.userAId && !data.users.some((u) => u.id === c.userBId) : isSampleRoommate(otherId)
      const autoReply = bot && !c.autoReplied && !isBlocked(data, user.id, otherId)
      if (autoReply) c.autoReplied = true
      return { message: addText(data, c, user.id, text, Date.now(), images), conversation: { ...c }, otherId, autoReply }
    })
    emitRealtime('message', message)
    if (autoReply) simulateReply(conversation, otherId, message)
    return message
  }, 300)
}

/** Bên kia (chủ trọ giả, bạn ở ghép mẫu) xem tin rồi trả lời một lần, để thấy "Đã xem" và tin đến theo thời gian thực */
function simulateReply(c: MockConversation, otherId: string, message: ChatMessage) {
  const otherIsA = c.userAId === otherId
  window.setTimeout(() => {
    mutate((data) => {
      const live = data.conversations.find((x) => x.id === c.id)
      if (!live) return
      if (otherIsA) live.userALastReadId = Math.max(live.userALastReadId ?? 0, message.id)
      else live.userBLastReadId = Math.max(live.userBLastReadId ?? 0, message.id)
    })
    emitRealtime('read', { conversationId: c.id, userId: otherId, lastReadMessageId: message.id })
  }, 2000)
  window.setTimeout(() => {
    const reply = mutate((data) => {
      const live = data.conversations.find((x) => x.id === c.id)
      if (!live || isBlocked(data, live.userAId, live.userBId) || isBlocked(data, live.userBId, live.userAId)) return null
      const text = c.type === 'Roommate' ? SAMPLE_ROOMMATE_REPLY : 'Chào bạn, mình nhận được tin rồi nhé. Bạn muốn qua xem phòng hôm nào?'
      return addText(data, live, otherId, text, Date.now())
    })
    if (reply) emitRealtime('message', reply)
  }, 4000)
}

export function mockMarkRead(id: string, token: string | null, lastMessageId: number): Promise<Conversation> {
  return simulate(() => {
    const user = userOf(token)
    return mutate((data) => {
      const c = findConversation(data, id, user.id)
      if (!data.messages.some((m) => m.id === lastMessageId && m.conversationId === id))
        throw invalid({ lastMessageId: ['Send the id of a message in this conversation.'] })
      // Không lùi mốc đã xem
      if (c.userAId === user.id) c.userALastReadId = Math.max(c.userALastReadId ?? 0, lastMessageId)
      else c.userBLastReadId = Math.max(c.userBLastReadId ?? 0, lastMessageId)
      return toConversation(data, c, user.id)
    })
  }, 150)
}

export function mockBlock(userId: string, token: string | null): Promise<null> {
  return simulate(() => {
    const user = userOf(token)
    if (userId === user.id) throw new ApiError(400, 'VALIDATION_FAILED')
    return mutate((data) => {
      if (!isBlocked(data, user.id, userId)) data.blocks.push({ blockerId: user.id, blockedId: userId, at: new Date().toISOString() })
      return null
    })
  })
}

export function mockUnblock(userId: string, token: string | null): Promise<null> {
  return simulate(() => {
    const user = userOf(token)
    return mutate((data) => {
      data.blocks = data.blocks.filter((b) => !(b.blockerId === user.id && b.blockedId === userId))
      return null
    })
  })
}

export function mockBlocks(token: string | null): Promise<BlockedUser[]> {
  return simulate(() => {
    const user = userOf(token)
    return read((data) =>
      data.blocks
        .filter((b) => b.blockerId === user.id)
        .map((b) => {
          const c = data.conversations.find((x) => isParticipant(x, b.blockedId))
          const person = personOf(data, c, b.blockedId)
          return { user: person, blockedAt: b.at }
        }),
    )
  })
}
