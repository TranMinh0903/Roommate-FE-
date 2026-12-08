import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Conversation } from '@/types/chat'
import { paths } from '@/routes'
import { Link } from '@/components/nav/AppLink'
import { conversationTitle, listTime, previewText } from '@/lib/chat'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Avatar } from './Avatar'
import styles from './ConversationList.module.css'

type ConversationListProps = {
  conversations: Conversation[] | null
  error: Error | null
  onRetry: () => void
  selectedId: string | null
  myId: string
  /** Người thuê thấy nút Tìm phòng khi chưa có cuộc trò chuyện nào */
  isTenant: boolean
  /** Link mở một hội thoại (giữ trên URL để tải lại trang vẫn mở đúng) */
  linkTo: (id: string) => string
}

/** Bỏ dấu tiếng Việt để tìm "nguyen" ra "Nguyễn" */
function plain(text: string) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
}

// Danh sách hội thoại (FR-CHAT-02): tin mới nhất trước, kèm số tin chưa đọc; tìm theo tên người, tên nhóm hoặc tên phòng.
export function ConversationList({ conversations, error, onRetry, selectedId, myId, isTenant, linkTo }: ConversationListProps) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const needle = plain(query.trim())
  const rows = (conversations ?? []).filter(
    (c) => !needle || plain(`${conversationTitle(c, t)} ${c.room?.title ?? ''} ${c.household?.name ?? ''}`).includes(needle),
  )

  let body
  if (error)
    body = (
      <div className={styles.state} role="alert">
        <span>{error.message}</span>
        <Button size="sm" variant="outline" onClick={onRetry}>
          {t('common.retry')}
        </Button>
      </div>
    )
  else if (!conversations)
    body = (
      <ul className={styles.list} aria-busy="true">
        {Array.from({ length: 5 }, (_, i) => (
          <li key={i} className={styles.skeleton}>
            <span className={styles.skelAvatar} />
            <span className={styles.skelLines}>
              <span style={{ width: '55%' }} />
              <span style={{ width: '80%' }} />
            </span>
          </li>
        ))}
      </ul>
    )
  else if (conversations.length === 0)
    body = (
      <div className={styles.state}>
        <span className={styles.stateIcon}>
          <Icon name="chat" size={24} />
        </span>
        <strong>{t('messages.empty.title')}</strong>
        <span>{isTenant ? t('messages.empty.tenant') : t('messages.empty.landlord')}</span>
        {isTenant && (
          <Button size="sm" to={paths.search} iconRight="arrow">
            {t('messages.empty.findRooms')}
          </Button>
        )}
      </div>
    )
  else if (rows.length === 0) body = <div className={styles.state}>{t('messages.empty.search')}</div>
  else
    body = (
      <ul className={styles.list}>
        {rows.map((c) => {
          const title = conversationTitle(c, t)
          const unread = c.unreadCount > 0
          const subtitle = c.type === 'RoomInquiry' ? c.room?.title : c.type === 'Household' ? t('messages.members', { count: c.household?.members.length ?? 0 }) : t('messages.type.Roommate')
          return (
            <li key={c.id}>
              <Link
                to={linkTo(c.id)}
                className={[styles.item, c.id === selectedId && styles.on, unread && styles.unread].filter(Boolean).join(' ')}
                aria-current={c.id === selectedId ? 'true' : undefined}
              >
                <Avatar person={c.otherUser} group={c.type === 'Household'} />
                <span className={styles.text}>
                  <span className={styles.row}>
                    <span className={styles.name}>{title}</span>
                    {c.lastMessageAt && <span className={styles.time}>{listTime(c.lastMessageAt)}</span>}
                  </span>
                  {subtitle && <span className={styles.subtitle}>{subtitle}</span>}
                  <span className={styles.row}>
                    <span className={styles.preview}>{previewText(c, myId, t)}</span>
                    {unread && (
                      <span className={styles.badge} aria-label={t('messages.unread', { count: c.unreadCount })}>
                        {c.unreadCount > 99 ? '99+' : c.unreadCount}
                      </span>
                    )}
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    )

  return (
    <nav className={styles.panel} aria-label={t('messages.listLabel')}>
      <div className={styles.head}>
        <h1 className={styles.title}>{t('messages.title')}</h1>
        <label className={styles.search}>
          <Icon name="search" size={16} />
          <input type="search" value={query} placeholder={t('messages.search')} aria-label={t('messages.search')} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>
      {body}
    </nav>
  )
}
