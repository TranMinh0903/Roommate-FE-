import { Link } from 'react-router-dom'
import { paths } from '@/routes'
import type { RoomSummary, TravelMode } from '@/types/room'
import { formatDayMonth, formatMillions, formatRating, timeAgo } from '@/lib/format'
import { ROOM_TYPE_LABEL } from '@/lib/labels'
import { travelText } from '@/lib/travel'
import { Badge } from '@/components/ui/Badge'
import { Icon } from '@/components/ui/Icon'
import { Photo } from '@/components/ui/Photo'
import styles from './RoomResultCard.module.css'

type RoomResultCardProps = {
  room: RoomSummary
  /** Phương tiện đang lọc; không lọc theo thời gian thì hiện số phút đi xe máy */
  travelMode?: TravelMode
  /** Ưu tiên hiện số phút (lọc theo thời gian) hay số km (lọc theo bán kính) trước */
  travelFirst?: 'minutes' | 'distance'
  /** Phòng ngoài vùng đang lọc: nhãn ghi lý do, thẻ nhạt hơn */
  outsideLabel?: string
  /** Đang được trỏ chuột hoặc chọn trên bản đồ */
  highlighted?: boolean
  saved?: boolean
  onToggleSave?: (room: RoomSummary) => void
  onHover?: (room: RoomSummary | null) => void
}

// Thẻ phòng ở trang Tìm kiếm (thiết kế TimKiem): giá và điểm đánh giá, loại phòng, địa chỉ, thời gian đi tới trường.
export function RoomResultCard({
  room,
  travelMode,
  travelFirst = 'distance',
  outsideLabel,
  highlighted = false,
  saved = false,
  onToggleSave,
  onHover,
}: RoomResultCardProps) {
  const travel = travelText(room, travelMode, travelFirst)
  const gender = room.genderRestriction === 'Male' ? ' · chỉ nam' : room.genderRestriction === 'Female' ? ' · chỉ nữ' : ''
  const badge = outsideLabel ? (
    <Badge tone="white" className={styles.outBadge}>
      {outsideLabel}
    </Badge>
  ) : room.isFeatured ? (
    <Badge tone="boost">Nổi bật</Badge>
  ) : room.status === 'AvailableSoon' && room.availableFrom ? (
    <Badge tone="white" className={styles.soonBadge}>
      Sắp trống từ {formatDayMonth(room.availableFrom)}
    </Badge>
  ) : null

  return (
    <article
      className={[styles.card, 'glass', outsideLabel && styles.outside, highlighted && styles.on].filter(Boolean).join(' ')}
      onMouseEnter={onHover && (() => onHover(room))}
      onMouseLeave={onHover && (() => onHover(null))}
    >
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
        <div className={styles.priceRow}>
          <span className={styles.price}>
            {formatMillions(room.monthlyRent)}
            <span>/tháng</span>
          </span>
          {room.ratingCount > 0 ? (
            <span className={styles.rating} aria-label={`Điểm ${formatRating(room.ratingAverage)} trên 5, ${room.ratingCount} đánh giá`}>
              <Icon name="starO" size={14} fill="currentColor" strokeWidth={1.5} className={styles.star} />
              {formatRating(room.ratingAverage)} ({room.ratingCount})
            </span>
          ) : (
            <span className={styles.noRating}>Chưa có đánh giá</span>
          )}
        </div>
        {/* Cả thẻ bấm được nhờ ::after của link, nút lưu vẫn bấm riêng được */}
        <Link to={paths.room(room.id)} className={styles.title}>
          {room.title}
        </Link>
        <span className={styles.meta}>
          {ROOM_TYPE_LABEL[room.roomType]} · {room.areaM2} m² · tối đa {room.maxOccupants} người{gender}
        </span>
        <span className={styles.address} title={`${room.addressLine}, ${room.wardName}, ${room.provinceName}`}>
          <Icon name="pin" size={14} />
          <span>
            {room.addressLine}, {room.wardName}
          </span>
        </span>
        {travel && (
          <span className={styles.travel}>
            <Icon name="clock" size={15} />
            <span>
              {travel.text} {travel.estimated && <span className={styles.est}>(ước tính)</span>}
            </span>
          </span>
        )}
        <span className={styles.updated}>Cập nhật {timeAgo(room.updatedAt)}</span>
      </div>
    </article>
  )
}

export function RoomResultCardSkeleton() {
  return (
    <div className={`glass ${styles.card} ${styles.skeleton}`} aria-hidden="true">
      <div className={styles.media} />
      <div className={styles.body}>
        <span className={styles.line} style={{ width: '45%', height: 16 }} />
        <span className={styles.line} style={{ width: '85%' }} />
        <span className={styles.line} style={{ width: '60%' }} />
        <span className={styles.line} style={{ width: '70%' }} />
      </div>
    </div>
  )
}
