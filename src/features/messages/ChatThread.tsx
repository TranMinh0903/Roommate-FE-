import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ChatMessage, Conversation } from '@/types/chat'
import { paths } from '@/routes'
import { ApiError } from '@/api/client'
import { useRealtimeStatus } from '@/api/realtime'
import { useUser } from '@/auth/session'
import { Link } from '@/components/nav/AppLink'
import { useAppNavigate } from '@/components/nav/useAppNavigate'
import { conversationTitle, isDeletedUser, personName } from '@/lib/chat'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { toast } from '@/components/ui/toast'
import { Avatar } from './Avatar'
import { BlockDialog, ReportChatDialog } from './ChatDialogs'
import { Composer } from './Composer'
import { MessageList, type PendingMessage } from './MessageList'
import styles from './ChatThread.module.css'

/** Lời mời ở ghép (hộp đã nhận) và hồ sơ ở ghép của một người, trên màn Tìm bạn ở ghép */
const ROOMMATE_INVITATIONS = `${paths.roommates}?muc=loi-moi`
const roommateProfile = (userId: string) => `${paths.roommates}?nguoi=${userId}`

type ChatThreadProps = {
  conversation: Conversation | null
  /** null khi đang tải */
  data: { messages: ChatMessage[]; pending: PendingMessage[]; nextBefore: number | null; loadingOlder: boolean; readMarker: number | null } | null
  error: Error | null
  onReload: () => void
  myId: string
  flags: { otherDeleted?: boolean; roommatePending?: boolean }
  onBack: () => void
  onSend: (text: string, imageUrls: string[]) => void
  onRetry: (key: string) => void
  onDiscard: (key: string) => void
  onLoadOlder: () => void
  onSetBlocked: (userId: string, block: boolean) => Promise<void>
}

// Một cuộc trò chuyện: đầu khung (người, phòng, tùy chọn), tin nhắn, ô soạn tin.
export function ChatThread(props: ChatThreadProps) {
  const { conversation: c, data, error, onReload, myId, flags, onBack } = props
  const { t } = useTranslation()
  const user = useUser()
  const navigate = useAppNavigate()
  const status = useRealtimeStatus()
  const [menuOpen, setMenuOpen] = useState(false)
  const [blocking, setBlocking] = useState(false)
  const [blockBusy, setBlockBusy] = useState(false)
  const [reporting, setReporting] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  // Đóng menu khi bấm ra ngoài hoặc bấm Esc
  useEffect(() => {
    if (!menuOpen) return
    const onPointer = (e: PointerEvent) => !menuRef.current?.contains(e.target as Node) && setMenuOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false)
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  // Không mở được (sai link, không còn trong hội thoại, mất mạng): báo lỗi thay cho khung chat
  if (error)
    return (
      <section className={styles.thread}>
        <ThreadBack onBack={onBack} />
        <div className={styles.state} role="alert">
          <Icon name="chat" size={26} />
          <span>{error instanceof ApiError && error.code === 'CONVERSATION_NOT_FOUND' ? t('messages.notFound') : error.message}</span>
          <Button size="sm" variant="outline" onClick={onReload}>
            {t('common.retry')}
          </Button>
          {/* Lời mời ở ghép chưa được chấp nhận chưa phải cuộc chat (BR-45): backend trả 404, lời mời nằm ở màn Tìm bạn ở ghép */}
          {user?.role === 'Tenant' && error instanceof ApiError && error.code === 'CONVERSATION_NOT_FOUND' && (
            <Button size="sm" variant="ghost" to={ROOMMATE_INVITATIONS} iconRight="arrow">
              {t('messages.roommate.invitations')}
            </Button>
          )}
        </div>
      </section>
    )

  if (!c)
    return (
      <section className={styles.thread} aria-busy="true">
        <ThreadBack onBack={onBack} />
        <div className={styles.state}>{t('common.loading')}</div>
      </section>
    )

  const title = conversationTitle(c, t)
  const other = c.otherUser
  const household = c.type === 'Household'
  const otherDeleted = flags.otherDeleted || isDeletedUser(other)
  const canBlock = !household && other !== null && !otherDeleted

  let blockedText: string | null = null
  let blockedAction: { label: string; onClick: () => void } | null = null
  if (c.iBlocked && other) {
    blockedText = t('messages.blocked.byMe', { name: personName(other, t) })
    blockedAction = { label: t('messages.menu.unblock'), onClick: () => void toggleBlock(false) }
  } else if (c.blockedMe) blockedText = t('messages.blocked.me')
  else if (otherDeleted && !household) blockedText = t('messages.blocked.deleted')
  else if (flags.roommatePending) {
    blockedText = t('messages.blocked.roommate')
    blockedAction = { label: t('messages.roommate.invitations'), onClick: () => navigate(ROOMMATE_INVITATIONS) }
  }

  async function toggleBlock(block: boolean) {
    if (!other) return
    setBlockBusy(true)
    try {
      await props.onSetBlocked(other.id, block)
      toast(t(block ? 'messages.block.done' : 'messages.block.undone', { name: personName(other, t) }), { tone: 'success' })
      setBlocking(false)
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), { tone: 'error' })
    } finally {
      setBlockBusy(false)
    }
  }

  const subtitle =
    c.type === 'RoomInquiry' && c.room ? (
      c.room.isAvailable ? (
        <Link to={paths.room(c.room.id)}>{c.room.title}</Link>
      ) : (
        <span>{c.room.title}</span>
      )
    ) : household ? (
      <span>{t('messages.members', { count: c.household?.members.length ?? 0 })}</span>
    ) : other && !otherDeleted ? (
      <Link to={roommateProfile(other.id)}>{t('messages.roommate.profile')}</Link>
    ) : (
      <span>{t('messages.type.Roommate')}</span>
    )

  return (
    <section className={styles.thread} aria-label={title}>
      <header className={styles.head}>
        <ThreadBack onBack={onBack} />
        <Avatar person={other} group={household} />
        <div className={styles.who}>
          <h2 className={styles.name}>{title}</h2>
          <p className={styles.sub}>
            <span className={styles.type}>{t(`messages.type.${c.type}`)}</span>
            {subtitle}
          </p>
        </div>
        <div className={styles.menuWrap} ref={menuRef}>
          <button type="button" className={styles.menuButton} aria-label={t('messages.menu.label')} aria-expanded={menuOpen} aria-haspopup="menu" onClick={() => setMenuOpen((o) => !o)}>
            <Icon name="more" size={18} />
          </button>
          {menuOpen && (
            <div className={`glass ${styles.menu}`} role="menu">
              {c.room?.isAvailable && (
                <Link to={paths.room(c.room.id)} role="menuitem" className={styles.menuItem}>
                  <Icon name="home" size={16} /> {t('messages.menu.viewRoom')}
                </Link>
              )}
              {c.type === 'Roommate' && other && !otherDeleted && (
                <Link to={roommateProfile(other.id)} role="menuitem" className={styles.menuItem}>
                  <Icon name="users" size={16} /> {t('messages.roommate.profile')}
                </Link>
              )}
              {canBlock && (
                <button
                  type="button"
                  role="menuitem"
                  className={styles.menuItem}
                  onClick={() => {
                    setMenuOpen(false)
                    if (c.iBlocked) void toggleBlock(false)
                    else setBlocking(true)
                  }}
                >
                  <Icon name="lock" size={16} /> {c.iBlocked ? t('messages.menu.unblock') : t('messages.menu.block')}
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                className={`${styles.menuItem} ${styles.danger}`}
                onClick={() => {
                  setMenuOpen(false)
                  setReporting(true)
                }}
              >
                <Icon name="info" size={16} /> {t('messages.menu.report')}
              </button>
            </div>
          )}
        </div>
      </header>

      {status === 'reconnecting' && (
        <p className={styles.banner} role="status">
          {t('messages.connection.reconnecting')}
        </p>
      )}

      {data ? (
        <MessageList
          conversation={c}
          messages={data.messages}
          pending={data.pending}
          myId={myId}
          readMarker={data.readMarker}
          hasOlder={data.nextBefore !== null}
          loadingOlder={data.loadingOlder}
          onLoadOlder={props.onLoadOlder}
          onRetry={props.onRetry}
          onDiscard={props.onDiscard}
        />
      ) : (
        <div className={styles.state} aria-busy="true">
          {t('common.loading')}
        </div>
      )}

      <Composer key={c.id} onSend={props.onSend} blockedText={blockedText} blockedAction={blockedAction} />

      <BlockDialog name={blocking && other ? personName(other, t) : null} busy={blockBusy} onConfirm={() => void toggleBlock(true)} onClose={() => setBlocking(false)} />
      <ReportChatDialog conversationId={c.id} open={reporting} onClose={() => setReporting(false)} />
    </section>
  )
}

/** Nút về danh sách (chỉ hiện trên màn hẹp, khi danh sách và khung chat không đứng cạnh nhau) */
function ThreadBack({ onBack }: { onBack: () => void }) {
  const { t } = useTranslation()
  return (
    <button type="button" className={styles.back} onClick={onBack} aria-label={t('messages.back')}>
      <Icon name="back" size={18} strokeWidth={2.2} />
    </button>
  )
}
