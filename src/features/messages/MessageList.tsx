import { Fragment, useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { ChatMessage, Conversation } from '@/types/chat'
import { paths } from '@/routes'
import { Link } from '@/components/nav/AppLink'
import { clockTime, dayLabel, isSameDay, personName, senderOf } from '@/lib/chat'
import { formatVnd } from '@/lib/format'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Photo } from '@/components/ui/Photo'
import styles from './MessageList.module.css'

/** Tin đang gửi hoặc gửi lỗi, chưa có id của server */
export type PendingMessage = {
  key: string
  content: string
  /** Link ảnh đã tải lên Cloudinary, gửi kèm tin */
  imageUrls: string[]
  createdAt: string
  status: 'sending' | 'failed'
  error?: string
}

type MessageListProps = {
  conversation: Conversation
  /** Tăng dần theo id */
  messages: ChatMessage[]
  pending: PendingMessage[]
  myId: string
  /** Mốc đã xem lúc mở hội thoại: tin của người khác sau mốc này đứng sau vạch "Tin mới" */
  readMarker: number | null
  hasOlder: boolean
  loadingOlder: boolean
  onLoadOlder: () => void
  onRetry: (key: string) => void
  onDiscard: (key: string) => void
}

/** Cách đáy dưới chừng này thì coi như đang ở cuối (tin mới tới thì tự cuộn xuống) */
const NEAR_BOTTOM = 120

// Khung tin nhắn (FR-CHAT-02): chia theo ngày, thẻ phòng ở đầu (BR-30), "Đã xem" dưới tin cuối của mình (chat hai người).
export function MessageList({ conversation: c, messages, pending, myId, readMarker, hasOlder, loadingOlder, onLoadOlder, onRetry, onDiscard }: MessageListProps) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)
  const atBottom = useRef(true)
  const previous = useRef<{ first: number | null; height: number; top: number; count: number }>({ first: null, height: 0, top: 0, count: 0 })

  // Giữ vị trí cuộn: tải tin cũ hơn thì đứng yên chỗ đang đọc; có tin mới khi đang ở cuối, hoặc mình vừa gửi, thì cuộn xuống
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const prev = previous.current
    const first = messages[0]?.id ?? null
    const count = messages.length + pending.length
    const prepended = prev.first !== null && first !== null && first < prev.first
    if (prepended) el.scrollTop = el.scrollHeight - prev.height + prev.top
    else if (atBottom.current || count > prev.count) {
      const last = messages[messages.length - 1]
      const mineJustSent = pending.length > 0 || last?.senderId === myId
      if (atBottom.current || mineJustSent || prev.count === 0) el.scrollTop = el.scrollHeight
    }
    previous.current = { first, height: el.scrollHeight, top: el.scrollTop, count }
  }, [messages, pending, myId])

  function onScroll() {
    const el = ref.current
    if (!el) return
    atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM
    previous.current = { ...previous.current, height: el.scrollHeight, top: el.scrollTop }
  }

  const household = c.type === 'Household'
  // Tin cuối của mình (chat hai người): hiện "Đã xem" nếu người kia đã xem tới tin đó
  const myLast = household ? null : [...messages].reverse().find((m) => m.senderId === myId)
  const firstNew = readMarker === null ? null : messages.find((m) => m.id > readMarker && m.senderId !== null && m.senderId !== myId)?.id

  return (
    <div ref={ref} className={styles.scroller} onScroll={onScroll} role="log" aria-live="polite" aria-relevant="additions">
      <div className={styles.inner}>
        <div className={styles.top}>
          {hasOlder ? (
            <Button size="sm" variant="ghost" loading={loadingOlder} onClick={onLoadOlder}>
              {t('messages.loadOlder')}
            </Button>
          ) : (
            <span className={styles.beginning}>{t('messages.beginning')}</span>
          )}
        </div>

        {messages.map((m, i) => {
          const prev = messages[i - 1]
          const newDay = !prev || !isSameDay(prev.createdAt, m.createdAt)
          const mine = m.senderId === myId
          // Chat nhóm: ghi tên người gửi ở tin đầu của mỗi lượt
          const showName = household && !mine && m.senderId !== null && (newDay || prev?.senderId !== m.senderId)
          return (
            <Fragment key={m.id}>
              {newDay && (
                <div className={styles.day}>
                  <span>{dayLabel(m.createdAt)}</span>
                </div>
              )}
              {m.id === firstNew && (
                <div className={styles.newDivider}>
                  <span>{t('messages.newMessages')}</span>
                </div>
              )}
              {m.type === 'RoomCard' ? (
                <RoomCardMessage conversation={c} fallbackTitle={m.content} />
              ) : m.type === 'System' ? (
                <p className={styles.system}>{m.content}</p>
              ) : (
                <div className={mine ? `${styles.row} ${styles.mine}` : styles.row}>
                  {showName && <span className={styles.sender}>{personName(senderOf(c, m.senderId), t)}</span>}
                  <div className={styles.bubble}>
                    {m.imageUrls.length > 0 && (
                      <div className={m.imageUrls.length > 1 ? `${styles.photos} ${styles.photoGrid}` : styles.photos}>
                        {m.imageUrls.map((url, n) => (
                          <a key={url} href={url} target="_blank" rel="noopener noreferrer">
                            <Photo src={url} alt={t('messages.photoAlt', { n: n + 1 })} />
                          </a>
                        ))}
                      </div>
                    )}
                    {m.content && <p className={styles.text}>{m.content}</p>}
                    <time className={styles.time} dateTime={m.createdAt}>
                      {clockTime(m.createdAt)}
                    </time>
                  </div>
                  {myLast?.id === m.id && pending.length === 0 && (
                    <span className={styles.receipt}>
                      {c.otherLastReadMessageId !== null && c.otherLastReadMessageId >= m.id ? (
                        <>
                          <Icon name="check" size={13} strokeWidth={2.6} /> {t('messages.seen')}
                        </>
                      ) : (
                        t('messages.sent')
                      )}
                    </span>
                  )}
                </div>
              )}
            </Fragment>
          )
        })}

        {pending.map((p) => (
          <div key={p.key} className={`${styles.row} ${styles.mine}`}>
            <div className={`${styles.bubble} ${p.status === 'failed' ? styles.failed : styles.sendingBubble}`}>
              {p.imageUrls.length > 0 && (
                <div className={p.imageUrls.length > 1 ? `${styles.photos} ${styles.photoGrid}` : styles.photos}>
                  {p.imageUrls.map((url, n) => (
                    <Photo key={url} src={url} alt={t('messages.photoAlt', { n: n + 1 })} />
                  ))}
                </div>
              )}
              {p.content && <p className={styles.text}>{p.content}</p>}
            </div>
            {p.status === 'sending' ? (
              <span className={styles.receipt}>{t('messages.sending')}</span>
            ) : (
              <span className={styles.failedNote} role="alert">
                {p.error ?? t('messages.failed')}{' '}
                <button type="button" onClick={() => onRetry(p.key)}>
                  {t('messages.retry')}
                </button>
                <button type="button" onClick={() => onDiscard(p.key)}>
                  {t('messages.discard')}
                </button>
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

/** Thẻ phòng ở đầu cuộc chat hỏi phòng (BR-30); tin đã gỡ hoặc bị ẩn thì không mở được */
function RoomCardMessage({ conversation, fallbackTitle }: { conversation: Conversation; fallbackTitle: string | null }) {
  const { t } = useTranslation()
  const room = conversation.room
  const content = (
    <>
      <span className={styles.roomPhoto}>{room?.coverImageUrl ? <Photo src={room.coverImageUrl} alt="" /> : <Icon name="home" size={22} />}</span>
      <span className={styles.roomText}>
        <b>{room?.title ?? fallbackTitle}</b>
        {room && (
          <span>
            {formatVnd(room.monthlyRent)}
            {t('common.perMonth')}
          </span>
        )}
        <span className={room?.isAvailable ? styles.roomLink : styles.roomGone}>
          {room?.isAvailable ? (
            <>
              {t('messages.room.view')} <Icon name="arrow" size={13} strokeWidth={2.2} />
            </>
          ) : (
            t('messages.room.unavailable')
          )}
        </span>
      </span>
    </>
  )
  return room?.isAvailable ? (
    <Link to={paths.room(room.id)} className={styles.roomCard}>
      {content}
    </Link>
  ) : (
    <div className={styles.roomCard}>{content}</div>
  )
}
