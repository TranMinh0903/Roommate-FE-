import { useRef, type ReactNode } from 'react'
import { Link } from '@/components/nav/AppLink'
import { useTranslation } from 'react-i18next'
import { paths } from '@/routes'
import type { RoomSummary, TravelMode } from '@/types/room'
import { formatArea, formatDayMonth, formatMillions, formatRating, timeAgo } from '@/lib/format'
import { roomTypeLabel } from '@/lib/labels'
import { travelText } from '@/lib/travel'
import { claimRoomPhoto, photoTransitionName } from '@/lib/viewTransition'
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
  /** Tin đã gỡ hoặc ngừng hiển thị (trang Đã lưu): không mở được, thẻ nhạt đi */
  unavailable?: boolean
  /** Dòng cuối thẻ (trang Đã lưu: "Lưu ngày 23/11"), thay cho dòng "Cập nhật ..." */
  footer?: ReactNode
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
  unavailable = false,
  footer,
}: RoomResultCardProps) {
  const { t } = useTranslation()
  const media = useRef<HTMLDivElement>(null)
  const travel = travelText(room, travelMode, travelFirst)
  const gender = room.genderRestriction === 'Any' ? '' : ` · ${t(`card.genderOnly.${room.genderRestriction}`)}`
  const badge = unavailable ? (
    <Badge tone="white" className={styles.outBadge}>
      {t('card.unavailable')}
    </Badge>
  ) : outsideLabel ? (
    <Badge tone="white" className={styles.outBadge}>
      {outsideLabel}
    </Badge>
  ) : room.isFeatured ? (
    <Badge tone="boost">{t('card.featured')}</Badge>
  ) : room.status === 'AvailableSoon' && room.availableFrom ? (
    <Badge tone="white" className={styles.soonBadge}>
      {t('card.availableFrom', { date: formatDayMonth(room.availableFrom) })}
    </Badge>
  ) : null

  return (
    <article
      className={[styles.card, 'glass', (outsideLabel || unavailable) && styles.outside, highlighted && styles.on].filter(Boolean).join(' ')}
      data-vt-origin
      onMouseEnter={onHover && (() => onHover(room))}
      onMouseLeave={onHover && (() => onHover(null))}
    >
      <div ref={media} className={styles.media} data-vt-photo style={{ viewTransitionName: photoTransitionName(room.id) }}>
        {room.coverImageUrl && <Photo src={room.coverImageUrl} alt={room.title} />}
        {badge && <span className={styles.badge}>{badge}</span>}
        {onToggleSave && (
          <button
            type="button"
            className={styles.save}
            aria-pressed={saved}
            aria-label={t(saved ? 'card.unsave' : 'card.save', { title: room.title })}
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
            <span>{t('common.perMonth')}</span>
          </span>
          {room.ratingCount > 0 ? (
            <span className={styles.rating} aria-label={t('card.ratingLabel', { rating: formatRating(room.ratingAverage), count: room.ratingCount })}>
              <Icon name="starO" size={14} fill="currentColor" strokeWidth={1.5} className={styles.star} />
              {formatRating(room.ratingAverage)} ({room.ratingCount})
            </span>
          ) : (
            <span className={styles.noRating}>{t('card.noRating')}</span>
          )}
        </div>
        {/* Cả thẻ bấm được nhờ ::after của link, nút lưu vẫn bấm riêng được */}
        {unavailable ? (
          <span className={styles.title}>{room.title}</span>
        ) : (
          <Link to={paths.room(room.id)} state={{ preview: room }} className={styles.title} onClick={() => claimRoomPhoto(room.id, media.current)}>
            {room.title}
          </Link>
        )}
        <span className={styles.meta}>
          {roomTypeLabel(room.roomType)} · {formatArea(room.areaM2)} m² · {t('card.maxOccupants', { count: room.maxOccupants })}
          {gender}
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
              {travel.text} {travel.estimated && <span className={styles.est}>{t('common.estimated')}</span>}
            </span>
          </span>
        )}
        {footer ? <div className={styles.foot}>{footer}</div> : <span className={styles.updated}>{t('card.updated', { time: timeAgo(room.updatedAt) })}</span>}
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
