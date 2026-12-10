import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AppNotification } from '@/types/notification'
import { getNotifications, markAllNotificationsRead, markNotificationRead } from '@/api/notifications'
import { subscribeRealtime } from '@/api/realtime'
import { useUser } from '@/auth/session'
import { formatDate, parseUtc, timeAgo } from '@/lib/format'
import { Link } from '@/components/nav/AppLink'
import { PageShell } from '@/components/layout/PageShell'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Segmented } from '@/components/ui/Pill'
import { toast } from '@/components/ui/toast'
import { AccountNav } from '@/features/account/AccountNav'
import { notificationView } from './notificationView'
import { changeUnreadCount, setUnreadCount, useUnreadNotifications } from './unread'
import styles from './NotificationsPage.module.css'

// Trung tâm thông báo (FR-NOTI-01). Không có tấm thiết kế riêng: dựng theo kiểu các màn Đã lưu, Lịch hẹn (thẻ kính, Segmented).
// Mới nhất trước, chia theo ngày (giờ Việt Nam); bấm một thông báo là đánh dấu đã đọc rồi mở đúng màn hình; thông báo mới tới
// qua realtime thì hiện ngay đầu danh sách. Backend giữ thông báo 90 ngày (BR-38).

type Filter = 'all' | 'unread'

const VN_TIME_ZONE = 'Asia/Ho_Chi_Minh'
const dayKey = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: VN_TIME_ZONE }).format(parseUtc(iso))

export default function NotificationsPage() {
  const { t } = useTranslation()
  const user = useUser()!
  const unread = useUnreadNotifications()
  const [filter, setFilter] = useState<Filter>('all')
  const [items, setItems] = useState<AppNotification[] | null>(null)
  const [next, setNext] = useState<string | null>(null)
  const [error, setError] = useState<Error | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [markingAll, setMarkingAll] = useState(false)
  const [attempt, setAttempt] = useState(0)
  // Mốc "bây giờ" cho nhóm Hôm nay / Hôm qua, cập nhật mỗi phút để qua nửa đêm thì nhóm tự đổi
  const [now, setNow] = useState(() => Date.now())

  const title = t('notifications.title')
  useEffect(() => {
    document.title = `${title} · RoomMate`
  }, [title])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  // Trang đầu; nối lại realtime thì tải lại để không sót thông báo tới lúc mất kết nối
  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  useEffect(() => {
    let stale = false
    getNotifications(null).then(
      (page) => {
        if (stale) return
        setItems(page.items)
        setNext(page.nextBefore)
        setError(null)
        setUnreadCount(page.unreadCount)
      },
      (e: unknown) => !stale && setError(e instanceof Error ? e : new Error(String(e))),
    )
    return () => {
      stale = true
    }
  }, [attempt, user.id])

  useEffect(
    () =>
      subscribeRealtime({
        notification: (n) => setItems((prev) => (prev && !prev.some((x) => x.id === n.id) ? [n, ...prev] : prev)),
        sync: reload,
      }),
    [reload],
  )

  async function loadMore() {
    if (!next || !items) return
    setLoadingMore(true)
    try {
      const page = await getNotifications(next)
      setItems((prev) => [...(prev ?? []), ...page.items.filter((n) => !prev?.some((x) => x.id === n.id))])
      setNext(page.nextBefore)
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), { tone: 'error' })
    } finally {
      setLoadingMore(false)
    }
  }

  /** Đánh dấu đã đọc ngay trên giao diện; lỗi mạng thì thôi (lần tải sau lấy lại trạng thái thật) */
  function open(n: AppNotification) {
    if (n.readAt) return
    const at = new Date().toISOString()
    setItems((prev) => prev?.map((x) => (x.id === n.id ? { ...x, readAt: at } : x)) ?? prev)
    changeUnreadCount(-1)
    markNotificationRead(n.id).catch(() => {})
  }

  async function markAll() {
    setMarkingAll(true)
    try {
      await markAllNotificationsRead()
      const at = new Date().toISOString()
      setItems((prev) => prev?.map((x) => (x.readAt ? x : { ...x, readAt: at })) ?? prev)
      setUnreadCount(0)
      toast(t('notifications.markedAll'), { tone: 'success' })
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), { tone: 'error' })
    } finally {
      setMarkingAll(false)
    }
  }

  const shown = useMemo(() => (items ?? []).filter((n) => filter === 'all' || !n.readAt), [items, filter])
  const groups = useMemo(() => {
    const today = dayKey(new Date(now).toISOString())
    const yesterday = dayKey(new Date(now - 86_400_000).toISOString())
    const out: { key: string; label: string; items: AppNotification[] }[] = []
    for (const n of shown) {
      const key = dayKey(n.createdAt)
      const label = key === today ? t('notifications.today') : key === yesterday ? t('notifications.yesterday') : formatDate(n.createdAt)
      const group = out.at(-1)
      if (group?.key === key) group.items.push(n)
      else out.push({ key, label, items: [n] })
    }
    return out
  }, [shown, t, now])

  const unreadCount = unread ?? items?.filter((n) => !n.readAt).length ?? 0
  const summary = items ? (unreadCount ? t('notifications.unreadCount', { count: unreadCount }) : t('notifications.allRead')) : ''

  return (
    <PageShell>
      <div className={`container ${styles.page}`}>
        <AccountNav />

        <div className={styles.head}>
          <div>
            <h1 className={styles.title}>{title}</h1>
            <p className={styles.sub}>{summary || ' '}</p>
          </div>
          <div className={styles.actions}>
            <Segmented
              label={t('notifications.filterLabel')}
              value={filter}
              options={[
                { value: 'all', label: t('notifications.all') },
                { value: 'unread', label: unreadCount ? `${t('notifications.unread')} · ${unreadCount}` : t('notifications.unread') },
              ]}
              onChange={setFilter}
            />
            <Button variant="outline" size="sm" iconLeft="check" onClick={markAll} loading={markingAll} disabled={!unreadCount || !items}>
              {t('notifications.markAll')}
            </Button>
          </div>
        </div>

        {error ? (
          <div className={`glass ${styles.state}`} role="alert">
            <strong>{error.message}</strong>
            <Button variant="outline" size="sm" onClick={reload}>
              {t('common.retry')}
            </Button>
          </div>
        ) : !items ? (
          <div className={`glass ${styles.list}`} aria-busy="true">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className={styles.skeleton} />
            ))}
          </div>
        ) : shown.length === 0 ? (
          <div className={`glass ${styles.state}`}>
            <span className={styles.stateIcon}>
              <Icon name="bell" size={26} />
            </span>
            <strong>{t(filter === 'unread' && items.length ? 'notifications.emptyUnreadTitle' : 'notifications.emptyTitle')}</strong>
            <span>{t(filter === 'unread' && items.length ? 'notifications.emptyUnreadText' : 'notifications.emptyText')}</span>
          </div>
        ) : (
          <>
            {groups.map((group) => (
              <section key={group.key} className={styles.group} aria-labelledby={`day-${group.key}`}>
                <h2 id={`day-${group.key}`} className={styles.day}>
                  {group.label}
                </h2>
                <ul className={`glass ${styles.list}`}>
                  {group.items.map((n) => {
                    const view = notificationView(n, user.role, t)
                    const content = (
                      <>
                        <span className={styles.icon} data-tone={view.tone} aria-hidden="true">
                          <Icon name={view.icon} size={18} />
                        </span>
                        <span className={styles.text}>
                          <span className={styles.itemTitle}>{view.title}</span>
                          <span className={styles.body} lang={view.bodyLang}>
                            {view.body}
                          </span>
                          {!view.to && <span className={styles.hint}>{t('notifications.appOnly')}</span>}
                        </span>
                        <span className={styles.meta}>
                          <time dateTime={n.createdAt}>{timeAgo(n.createdAt)}</time>
                          {!n.readAt && <span className={styles.dot} role="img" aria-label={t('notifications.unreadLabel')} />}
                        </span>
                      </>
                    )
                    const cls = n.readAt ? styles.item : `${styles.item} ${styles.isUnread}`
                    return (
                      <li key={n.id}>
                        {view.to ? (
                          <Link to={view.to} className={cls} onClick={() => open(n)}>
                            {content}
                          </Link>
                        ) : (
                          <button type="button" className={cls} onClick={() => open(n)}>
                            {content}
                          </button>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))}
            {next && (
              <div className={styles.more}>
                <Button variant="outline" onClick={loadMore} loading={loadingMore}>
                  {t('notifications.loadMore')}
                </Button>
              </div>
            )}
            <p className={styles.retention}>{t('notifications.retention')}</p>
          </>
        )}
      </div>
    </PageShell>
  )
}
