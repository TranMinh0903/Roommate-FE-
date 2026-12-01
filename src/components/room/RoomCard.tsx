import { Link } from 'react-router-dom'
import { paths } from '@/routes'
import type { RoomSummary } from '@/types/room'
import { formatDayMonth, formatDistance, formatMillions, isRecent } from '@/lib/format'
import { Badge } from '@/components/ui/Badge'
import { Icon } from '@/components/ui/Icon'
import { Photo } from '@/components/ui/Photo'
import styles from './RoomCard.module.css'

type RoomCardProps = {
  room: RoomSummary
  saved?: boolean
  onToggleSave?: (room: RoomSummary) => void
}

// Thẻ phòng gọn dùng ở trang chủ. Trang tìm kiếm dùng RoomResultCard (nhiều thông tin hơn).
export function RoomCard({ room, saved = false, onToggleSave }: RoomCardProps) {
  const badge = room.isFeatured ? (
    <Badge tone="boost">Nổi bật</Badge>
  ) : room.status === 'AvailableSoon' && room.availableFrom ? (
    <Badge tone="white">Trống từ {formatDayMonth(room.availableFrom)}</Badge>
  ) : isRecent(room.updatedAt) ? (
    <Badge tone="white" className={styles.newBadge}>
      Mới cập nhật
    </Badge>
  ) : null

  return (
    <article className={`glass ${styles.card}`}>
      <div className={styles.media}>
        {room.coverImageUrl && <Photo src={room.coverImageUrl} alt={room.title} />}
        {badge && <span className={styles.badge}>{badge}</span>}
        {onToggleSave && (
          <button
            type="button"
            className={styles.save}
            aria-pressed={saved}
            aria-label={saved ? `Bỏ lưu ${room.title}` : `Lưu ${room.title}`}
            onClick={() => onToggleSave(room)}
          >
            <Icon name="heart" size={16} fill={saved ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>
      <div className={styles.body}>
        {/* Cả thẻ bấm được nhờ ::after của link, nút lưu vẫn bấm riêng được */}
        <Link to={paths.room(room.id)} className={styles.title}>
          {room.title}
        </Link>
        <span className={styles.meta}>
          {room.areaM2} m²
          {room.campus && <> · cách trường {formatDistance(room.campus.straightLineMeters)}</>}
        </span>
        <span className={styles.price}>
          {formatMillions(room.monthlyRent)}
          <span>/tháng</span>
        </span>
      </div>
    </article>
  )
}

export function RoomCardSkeleton() {
  return (
    <div className={`glass ${styles.card} ${styles.skeleton}`} aria-hidden="true">
      <div className={styles.media} />
      <div className={styles.body}>
        <span className={styles.line} style={{ width: '80%' }} />
        <span className={styles.line} style={{ width: '55%' }} />
        <span className={styles.line} style={{ width: '40%' }} />
      </div>
    </div>
  )
}
