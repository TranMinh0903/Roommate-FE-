import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { paths } from '@/routes'
import { useUser } from '@/auth/session'
import { PageShell } from '@/components/layout/PageShell'
import { Icon } from '@/components/ui/Icon'
import { AccountNav } from '@/features/account/AccountNav'
import { ChatThread } from './ChatThread'
import { ConversationList } from './ConversationList'
import { useChat } from './useChat'
import styles from './MessagesPage.module.css'

// Tin nhắn (FR-CHAT-01 đến FR-CHAT-04): danh sách hội thoại bên trái, cuộc trò chuyện đang mở bên phải.
// Hội thoại đang mở nằm trên URL (?hoi-thoai=<id>): nút "Nhắn tin" ở trang phòng và trang Lịch hẹn mở thẳng tới đây.
// Màn hẹp: chỉ hiện một bên, danh sách hoặc cuộc trò chuyện.

const PARAM = 'hoi-thoai'

export default function MessagesPage() {
  const { t } = useTranslation()
  const user = useUser()
  const [params, setParams] = useSearchParams()
  const selectedId = params.get(PARAM)
  const chat = useChat(selectedId, user?.id ?? '')

  // Tiêu đề tab có số tin chưa đọc, ví dụ "(2) Tin nhắn · RoomMate"
  const unread = (chat.conversations ?? []).reduce((sum, c) => sum + c.unreadCount, 0)
  const title = t('messages.title')
  useEffect(() => {
    document.title = `${unread ? `(${unread}) ` : ''}${title} · RoomMate`
  }, [unread, title])

  if (!user) return null

  function back() {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete(PARAM)
        return next
      },
      { replace: false },
    )
  }

  return (
    <PageShell>
      <div className={`container ${styles.page}`}>
        <AccountNav />
        <div className={`glass ${styles.panel} ${selectedId ? styles.showThread : styles.showList}`}>
          <ConversationList
            conversations={chat.conversations}
            error={chat.listError}
            onRetry={chat.reloadList}
            selectedId={selectedId}
            myId={user.id}
            isTenant={user.role === 'Tenant'}
            linkTo={(id) => `${paths.messages}?${PARAM}=${id}`}
          />
          {selectedId ? (
            <ChatThread
              conversation={chat.selected}
              data={chat.thread}
              error={chat.threadError}
              onReload={chat.reloadThread}
              myId={user.id}
              flags={chat.flags}
              onBack={back}
              onSend={chat.send}
              onRetry={chat.retry}
              onDiscard={chat.discard}
              onLoadOlder={chat.loadOlder}
              onSetBlocked={chat.setBlocked}
            />
          ) : (
            <div className={styles.pick}>
              <span className={styles.pickIcon}>
                <Icon name="chat" size={28} />
              </span>
              <strong>{t('messages.pick.title')}</strong>
              <span>{t('messages.pick.text')}</span>
            </div>
          )}
        </div>
      </div>
    </PageShell>
  )
}
