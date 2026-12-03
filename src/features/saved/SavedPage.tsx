import { useEffect, useMemo, useState } from 'react'
import { Link } from '@/components/nav/AppLink'
import { useTranslation } from 'react-i18next'
import type { SavedRoom } from '@/types/roomDetail'
import { paths } from '@/routes'
import { getSavedRooms, getViewedRooms } from '@/api/saved'
import { useAsync } from '@/hooks/useAsync'
import { formatDayMonth, timeAgo } from '@/lib/format'
import { PageShell } from '@/components/layout/PageShell'
import { FieldSelect } from '@/components/ui/FieldSelect'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { RoomResultCard, RoomResultCardSkeleton } from '@/components/room/RoomResultCard'
import { AccountNav } from '@/features/account/AccountNav'
import { useSavedRooms } from './useSavedRooms'
import styles from './SavedPage.module.css'

// Tin đã lưu (FR-FAV-01, thiết kế DaLuu) và phòng đã xem gần đây (FR-SRCH-10), cùng một khung.
// Tin đã gỡ hoặc ngừng hiển thị vẫn nằm trong danh sách, ghi "Không còn hiển thị" và gợi ý tìm phòng tương tự (BR-37).
// Bỏ tim ở trang Đã lưu: thẻ vẫn còn tới khi rời trang, để lỡ tay thì bấm lại được.

type Kind = 'saved' | 'viewed'
type Sort = 'recent' | 'price_asc' | 'price_desc'
const SORTS: Sort[] = ['recent', 'price_asc', 'price_desc']

/** Link tìm phòng cùng loại, cùng tầm giá quanh vị trí phòng cũ */
function similarSearch(item: SavedRoom): string {
  const { room } = item
  const d = 0.02
  const params = new URLSearchParams({
    loai: room.roomType,
    vung: [room.latitude + d, room.latitude - d, room.longitude + d, room.longitude - d].map((n) => n.toFixed(5)).join(','),
  })
  return `${paths.search}?${params}`
}

export default function SavedPage({ kind }: { kind: Kind }) {
  const { t } = useTranslation()
  const saved = useSavedRooms()
  const list = useAsync(() => (kind === 'saved' ? getSavedRooms() : getViewedRooms()), [kind])
  const [sort, setSort] = useState<Sort>('recent')

  const title = t(`saved.${kind}.title`)
  useEffect(() => {
    document.title = `${title} · RoomMate`
  }, [title])

  const items = useMemo(() => {
    const rows = [...(list.data ?? [])]
    if (sort === 'price_asc') rows.sort((a, b) => a.room.monthlyRent - b.room.monthlyRent)
    if (sort === 'price_desc') rows.sort((a, b) => b.room.monthlyRent - a.room.monthlyRent)
    // Tin không còn hiển thị xuống cuối
    return rows.sort((a, b) => Number(b.isAvailable) - Number(a.isAvailable))
  }, [list.data, sort])

  const gone = items.filter((i) => !i.isAvailable).length
  const summary = list.data
    ? [t('saved.count', { count: items.length }), gone ? t('saved.goneCount', { count: gone }) : null, kind === 'viewed' ? t('saved.viewed.note') : null].filter(Boolean).join(' · ')
    : ''

  return (
    <PageShell>
      <div className={`container ${styles.page}`}>
        <AccountNav savedCount={saved.ready ? saved.count : undefined} />

        <div className={styles.head}>
          <div>
            <h1 className={styles.title}>{title}</h1>
            <p className={styles.sub}>{summary || ' '}</p>
          </div>
          {items.length > 1 && (
            <FieldSelect label={t('search.sort.label')} inline value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              {SORTS.map((s) => (
                <option key={s} value={s}>
                  {t(`saved.sort.${kind === 'viewed' && s === 'recent' ? 'recentViewed' : s}`)}
                </option>
              ))}
            </FieldSelect>
          )}
        </div>

        {list.error ? (
          <div className={`glass ${styles.state}`} role="alert">
            <strong>{list.error.message}</strong>
            <Button variant="outline" size="sm" onClick={list.reload}>
              {t('common.retry')}
            </Button>
          </div>
        ) : !list.data ? (
          <div className={styles.grid} aria-busy="true">
            {Array.from({ length: 6 }, (_, i) => (
              <RoomResultCardSkeleton key={i} />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className={`glass ${styles.state}`}>
            <span className={styles.stateIcon}>
              <Icon name={kind === 'saved' ? 'heart' : 'clock'} size={26} />
            </span>
            <strong>{t(`saved.${kind}.emptyTitle`)}</strong>
            <span>{t(`saved.${kind}.emptyText`)}</span>
            <Button to={paths.search} iconRight="arrow">
              {t('saved.findRooms')}
            </Button>
          </div>
        ) : (
          <div className={styles.grid}>
            {items.map((item) => (
              <RoomResultCard
                key={item.room.id}
                room={item.room}
                unavailable={!item.isAvailable}
                saved={saved.isSaved(item.room.id)}
                onToggleSave={(room) => saved.toggle(room.id)}
                footer={
                  <>
                    <span>
                      {kind === 'saved' ? t('saved.savedOn', { date: formatDayMonth(item.at) }) : t('saved.viewedAt', { time: timeAgo(item.at) })}
                    </span>
                    {!item.isAvailable && (
                      <Link to={similarSearch(item)} className={styles.similar}>
                        {t('saved.similar')} <Icon name="arrow" size={14} strokeWidth={2.2} />
                      </Link>
                    )}
                  </>
                }
              />
            ))}
          </div>
        )}
      </div>
    </PageShell>
  )
}
