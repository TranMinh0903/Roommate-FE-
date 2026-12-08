import { useCallback, useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react'
import type { ChatMessage, Conversation, ReadReceipt } from '@/types/chat'
import { blockUser, getConversation, getConversations, getMessages, markConversationRead, sendMessage, unblockUser } from '@/api/chat'
import { ApiError } from '@/api/client'
import { subscribeRealtime } from '@/api/realtime'
import { activityAt, mergeMessages } from '@/lib/chat'
import { parseUtc } from '@/lib/format'
import type { PendingMessage } from './MessageList'

// Trạng thái của màn Tin nhắn: danh sách hội thoại, hội thoại đang mở, tin đang gửi, sự kiện realtime.
// - Danh sách và tin nhắn tải từ REST; tin mới và "đã xem" của người kia tới qua SignalR rồi gộp vào (không trùng id).
// - Mỗi lần kết nối lại realtime: tải lại danh sách và trang tin mới nhất, để không sót tin trong lúc mất mạng.
// - Đang mở một hội thoại và tab đang hiện: tự đánh dấu đã xem tới tin cuối (POST /read), số chưa đọc về 0.

type Thread = {
  id: string
  conversation: Conversation
  /** Tăng dần theo id */
  messages: ChatMessage[]
  nextBefore: number | null
  loadingOlder: boolean
  pending: PendingMessage[]
  /** Mốc đã xem lúc mở, để đặt vạch "Tin mới" (không đổi khi đã đánh dấu xem) */
  readMarker: number | null
}

/** Cờ biết được khi gửi lỗi (backend không trả sẵn trong hội thoại) */
type SendFlags = { otherDeleted?: boolean; roommatePending?: boolean }

const toError = (e: unknown) => (e instanceof Error ? e : new Error(String(e)))
const byActivity = (a: Conversation, b: Conversation) => activityAt(b) - activityAt(a)

/** Tin `m` mới hơn tin cuối đang biết của hội thoại thì thay vào */
function withLastMessage(c: Conversation, m: ChatMessage): Conversation {
  if (c.lastMessage && c.lastMessage.id >= m.id) return c
  const later = !c.lastMessageAt || parseUtc(m.createdAt) > parseUtc(c.lastMessageAt) ? m.createdAt : c.lastMessageAt
  return { ...c, lastMessage: m, lastMessageAt: later }
}

function useDocumentVisible(): boolean {
  return useSyncExternalStore(
    (l) => {
      document.addEventListener('visibilitychange', l)
      return () => document.removeEventListener('visibilitychange', l)
    },
    () => document.visibilityState === 'visible',
  )
}

export function useChat(selectedId: string | null, myId: string) {
  const [conversations, setConversations] = useState<Conversation[] | null>(null)
  const [listError, setListError] = useState<Error | null>(null)
  const [listAttempt, setListAttempt] = useState(0)
  const [thread, setThread] = useState<Thread | null>(null)
  const [threadError, setThreadError] = useState<{ id: string; error: Error } | null>(null)
  const [threadAttempt, setThreadAttempt] = useState(0)
  const [flags, setFlags] = useState<Record<string, SendFlags>>({})
  const visible = useDocumentVisible()
  const readSent = useRef<Record<string, number>>({})

  // ---- Tải danh sách ----
  useEffect(() => {
    let stale = false
    getConversations().then(
      (list) => {
        if (stale) return
        setConversations(list)
        setListError(null)
      },
      (e: unknown) => !stale && setListError(toError(e)),
    )
    return () => {
      stale = true
    }
  }, [listAttempt, myId])

  // ---- Tải hội thoại đang mở: thông tin hội thoại và trang tin mới nhất (gộp với tin đã có khi tải lại) ----
  useEffect(() => {
    if (!selectedId) return
    let stale = false
    Promise.all([getConversation(selectedId), getMessages(selectedId)]).then(
      ([conversation, page]) => {
        if (stale) return
        setThreadError(null)
        setThread((prev) => {
          const same = prev?.id === selectedId ? prev : null
          return {
            id: selectedId,
            conversation,
            messages: mergeMessages(same?.messages ?? [], [...page.items].reverse()),
            // Đã tải thêm tin cũ trước đó thì giữ mốc cũ hơn
            nextBefore: same ? same.nextBefore : page.nextBefore,
            loadingOlder: false,
            pending: same?.pending ?? [],
            readMarker: same ? same.readMarker : conversation.myLastReadMessageId,
          }
        })
        setConversations((prev) => (prev && !prev.some((c) => c.id === conversation.id) ? [...prev, conversation].sort(byActivity) : prev))
      },
      (e: unknown) => !stale && setThreadError({ id: selectedId, error: toError(e) }),
    )
    return () => {
      stale = true
    }
  }, [selectedId, threadAttempt, myId])

  /** Sửa một hội thoại ở cả danh sách và khung đang mở */
  const patchConversation = useCallback((id: string, change: (c: Conversation) => Conversation) => {
    setConversations((prev) => (prev ? prev.map((c) => (c.id === id ? change(c) : c)).sort(byActivity) : prev))
    setThread((prev) => (prev && prev.id === id ? { ...prev, conversation: change(prev.conversation) } : prev))
  }, [])

  // ---- Realtime ----
  const onMessage = useEffectEvent((m: ChatMessage) => {
    const known = conversations?.some((c) => c.id === m.conversationId) || thread?.id === m.conversationId
    if (!known) {
      // Hội thoại mới (ví dụ người thuê vừa nhắn lần đầu cho chủ trọ): lấy về rồi thêm vào danh sách
      getConversation(m.conversationId).then(
        (c) => setConversations((prev) => (prev && !prev.some((x) => x.id === c.id) ? [...prev, c].sort(byActivity) : prev)),
        () => {},
      )
      return
    }
    const viewing = m.conversationId === selectedId && visible
    const fromOther = m.senderId !== null && m.senderId !== myId
    patchConversation(m.conversationId, (c) => {
      const isNew = !c.lastMessage || m.id > c.lastMessage.id
      const next = withLastMessage(c, m)
      if (!fromOther) return { ...next, myLastReadMessageId: Math.max(next.myLastReadMessageId ?? 0, m.id) }
      return isNew && !viewing && m.id > (c.myLastReadMessageId ?? 0) ? { ...next, unreadCount: c.unreadCount + 1 } : next
    })
    setThread((prev) => (prev && prev.id === m.conversationId ? { ...prev, messages: mergeMessages(prev.messages, [m]) } : prev))
  })

  const onRead = useEffectEvent((r: ReadReceipt) => {
    if (r.userId === myId) return
    patchConversation(r.conversationId, (c) =>
      c.type === 'Household' ? c : { ...c, otherLastReadMessageId: Math.max(c.otherLastReadMessageId ?? 0, r.lastReadMessageId) },
    )
  })

  const onSync = useEffectEvent(() => {
    setListAttempt((n) => n + 1)
    if (selectedId) setThreadAttempt((n) => n + 1)
  })

  useEffect(() => subscribeRealtime({ message: (m) => onMessage(m), read: (r) => onRead(r), sync: () => onSync() }), [])

  // ---- Hội thoại đang mở ----
  const activeThread = thread && thread.id === selectedId ? thread : null
  const selected = (selectedId && conversations?.find((c) => c.id === selectedId)) || activeThread?.conversation || null
  const lastId = activeThread?.messages[activeThread.messages.length - 1]?.id ?? null
  const myLastRead = selected?.myLastReadMessageId ?? null

  // Đánh dấu đã xem tới tin cuối khi đang mở và tab đang hiện (FR-CHAT-02)
  useEffect(() => {
    if (!selectedId || lastId === null || !visible) return
    if ((myLastRead ?? 0) >= lastId || (readSent.current[selectedId] ?? 0) >= lastId) return
    readSent.current[selectedId] = lastId
    markConversationRead(selectedId, lastId).then(
      (updated) =>
        patchConversation(selectedId, (c) => ({
          ...c,
          myLastReadMessageId: Math.max(c.myLastReadMessageId ?? 0, updated.myLastReadMessageId ?? 0),
          unreadCount: updated.unreadCount,
        })),
      () => {
        delete readSent.current[selectedId]
      },
    )
  }, [selectedId, lastId, visible, myLastRead, patchConversation])

  // ---- Gửi tin ----
  async function deliver(conversationId: string, key: string, text: string, imageUrls: string[]) {
    try {
      const m = await sendMessage(conversationId, text, imageUrls)
      setThread((prev) =>
        prev && prev.id === conversationId
          ? { ...prev, messages: mergeMessages(prev.messages, [m]), pending: prev.pending.filter((p) => p.key !== key) }
          : prev,
      )
      patchConversation(conversationId, (c) => ({ ...withLastMessage(c, m), myLastReadMessageId: Math.max(c.myLastReadMessageId ?? 0, m.id) }))
    } catch (e) {
      const error = toError(e)
      setThread((prev) =>
        prev && prev.id === conversationId
          ? { ...prev, pending: prev.pending.map((p) => (p.key === key ? { ...p, status: 'failed', error: error.message } : p)) }
          : prev,
      )
      if (!(e instanceof ApiError)) return
      if (e.code === 'BLOCKED_BY_USER') patchConversation(conversationId, (c) => ({ ...c, blockedMe: true }))
      if (e.code === 'USER_DELETED') setFlags((f) => ({ ...f, [conversationId]: { ...f[conversationId], otherDeleted: true } }))
      if (e.code === 'ROOMMATE_NOT_ACCEPTED') setFlags((f) => ({ ...f, [conversationId]: { ...f[conversationId], roommatePending: true } }))
    }
  }

  function send(text: string, imageUrls: string[] = []) {
    if (!selectedId) return
    const key = crypto.randomUUID()
    const item: PendingMessage = { key, content: text, imageUrls, createdAt: new Date().toISOString(), status: 'sending' }
    setThread((prev) => (prev && prev.id === selectedId ? { ...prev, pending: [...prev.pending, item] } : prev))
    void deliver(selectedId, key, text, imageUrls)
  }

  function retry(key: string) {
    if (!selectedId) return
    const item = activeThread?.pending.find((p) => p.key === key)
    if (!item) return
    setThread((prev) => (prev ? { ...prev, pending: prev.pending.map((p) => (p.key === key ? { ...p, status: 'sending', error: undefined } : p)) } : prev))
    void deliver(selectedId, key, item.content, item.imageUrls)
  }

  function discard(key: string) {
    setThread((prev) => (prev ? { ...prev, pending: prev.pending.filter((p) => p.key !== key) } : prev))
  }

  async function loadOlder() {
    const t = activeThread
    if (!t || t.nextBefore === null || t.loadingOlder) return
    setThread((prev) => (prev && prev.id === t.id ? { ...prev, loadingOlder: true } : prev))
    try {
      const page = await getMessages(t.id, t.nextBefore)
      setThread((prev) =>
        prev && prev.id === t.id
          ? { ...prev, messages: mergeMessages(prev.messages, page.items), nextBefore: page.nextBefore, loadingOlder: false }
          : prev,
      )
    } catch {
      setThread((prev) => (prev && prev.id === t.id ? { ...prev, loadingOlder: false } : prev))
    }
  }

  /** Chặn hoặc bỏ chặn: đổi cờ ở mọi hội thoại với người này */
  async function setBlocked(userId: string, block: boolean) {
    await (block ? blockUser(userId) : unblockUser(userId))
    for (const c of conversations ?? []) if (c.otherUser?.id === userId) patchConversation(c.id, (x) => ({ ...x, iBlocked: block }))
    if (activeThread?.conversation.otherUser?.id === userId) patchConversation(activeThread.id, (x) => ({ ...x, iBlocked: block }))
  }

  return {
    conversations,
    listError,
    reloadList: () => {
      setListError(null)
      setListAttempt((n) => n + 1)
    },
    selected,
    thread: activeThread,
    threadError: threadError && threadError.id === selectedId ? threadError.error : null,
    reloadThread: () => {
      setThreadError(null)
      setThreadAttempt((n) => n + 1)
    },
    flags: (selectedId && flags[selectedId]) || {},
    send,
    retry,
    discard,
    loadOlder,
    setBlocked,
  }
}
