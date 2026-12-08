import { useTranslation } from 'react-i18next'
import type { Appointment, AppointmentStatus } from '@/types/roomDetail'
import { paths } from '@/routes'
import { Link } from '@/components/nav/AppLink'
import { appointmentTime, canCancel, displayStatus, startsIn } from '@/lib/appointments'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Photo } from '@/components/ui/Photo'
import styles from './AppointmentCard.module.css'

const TONE: Record<AppointmentStatus, BadgeTone> = {
  Pending: 'warning',
  Confirmed: 'success',
  Completed: 'info',
  Rejected: 'danger',
  Cancelled: 'neutral',
  Expired: 'neutral',
}

/** Link Google Maps tìm theo địa chỉ dãy trọ (lịch hẹn không kèm tọa độ) */
function directionsUrl(a: Appointment): string {
  const address = [a.addressLine, a.wardName, a.provinceName].filter(Boolean).join(', ')
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
}

type AppointmentCardProps = {
  appointment: Appointment
  /** Mốc thời gian để tính trạng thái và "còn bao lâu" (cả danh sách dùng chung một mốc) */
  now: number
  onCancel: (appointment: Appointment) => void
  onMessage: (appointment: Appointment) => void
  /** Đang mở cuộc trò chuyện với chủ trọ của lịch này */
  messaging?: boolean
}

// Một lịch xem phòng nhìn từ người thuê (FR-APT-04): giờ hẹn theo giờ Việt Nam, phòng, chủ trọ, trạng thái và lý do (BR-33).
export function AppointmentCard({ appointment: a, now, onCancel, onMessage, messaging = false }: AppointmentCardProps) {
  const { t } = useTranslation()
  const status = displayStatus(a, now)
  const time = appointmentTime(a.scheduledAt)
  const soon = startsIn(a.scheduledAt, now)
  const upcoming = canCancel(a, now)
  const roomLink = paths.room(a.roomId)
  const address = [a.addressLine, a.wardName, a.provinceName].filter(Boolean).join(', ')

  let detail: string
  if (status === 'Cancelled') detail = t(a.cancelledById === a.tenant.id ? 'appointments.detail.cancelledByMe' : 'appointments.detail.cancelledByLandlord')
  else if (status === 'Confirmed' && a.confirmedAt) detail = t('appointments.detail.confirmedAt', { time: appointmentTime(a.confirmedAt).full })
  else detail = t(`appointments.detail.${status}`)
  const reason = status === 'Rejected' ? a.rejectReason : status === 'Cancelled' ? a.cancelReason : null

  return (
    <article className={['glass', styles.card, !upcoming && styles.closed].filter(Boolean).join(' ')} aria-label={`${a.roomTitle} · ${time.full}`}>
      <div className={styles.when}>
        <span className={styles.month}>{time.month}</span>
        <span className={styles.day}>{time.day}</span>
        <span className={styles.weekday}>{time.weekday}</span>
        <span className={styles.time}>
          <Icon name="clock" size={14} strokeWidth={2.2} />
          {time.time}
        </span>
      </div>

      <Link to={roomLink} className={styles.thumb} tabIndex={-1} aria-hidden="true">
        {a.roomCoverImageUrl ? (
          <Photo src={a.roomCoverImageUrl} alt="" />
        ) : (
          <span className={styles.noPhoto}>
            <Icon name="home" size={26} />
          </span>
        )}
      </Link>

      <div className={styles.body}>
        <div className={styles.tags}>
          <Badge tone={TONE[status]}>{t(`appointments.status.${status}`)}</Badge>
          {upcoming && soon && <span className={styles.soon}>{soon}</span>}
        </div>
        <h3 className={styles.title}>
          <Link to={roomLink}>{a.roomTitle}</Link>
        </h3>
        <p className={styles.meta}>
          <Icon name="pin" size={15} />
          <span>
            {a.propertyName} · {address}
          </span>
        </p>
        <p className={styles.meta}>
          <Icon name="user" size={15} />
          <span>{t('appointments.landlord', { name: a.landlord.fullName })}</span>
        </p>
        {a.note && (
          <p className={styles.note}>
            <b>{t('appointments.yourNote')}:</b> {a.note}
          </p>
        )}
        <p className={[styles.detail, status === 'Rejected' && styles.rejected].filter(Boolean).join(' ')}>
          {detail}
          {reason && (
            <>
              {' '}
              <span className={styles.reason}>{t('appointments.reason', { reason })}</span>
            </>
          )}
        </p>
      </div>

      <div className={styles.actions}>
        {upcoming ? (
          <>
            <Button size="sm" variant="outline" iconLeft="chat" loading={messaging} onClick={() => onMessage(a)}>
              {t('appointments.actions.message')}
            </Button>
            {status === 'Confirmed' && (
              <Button size="sm" variant="ghost" iconLeft="pin" href={directionsUrl(a)} target="_blank" rel="noopener noreferrer">
                {t('appointments.actions.directions')}
              </Button>
            )}
            <Button size="sm" variant="ghost" iconLeft="x" className={styles.cancel} onClick={() => onCancel(a)}>
              {t('appointments.actions.cancel')}
            </Button>
          </>
        ) : status === 'Completed' ? (
          <Button size="sm" variant="outline" to={roomLink} iconRight="arrow">
            {t('appointments.actions.viewRoom')}
          </Button>
        ) : (
          <Button size="sm" variant="outline" to={paths.roomBooking(a.roomId)} iconLeft="cal">
            {t('appointments.actions.rebook')}
          </Button>
        )}
      </div>
    </article>
  )
}

/** Khung chờ trong lúc tải danh sách */
export function AppointmentCardSkeleton() {
  return (
    <div className={`glass ${styles.card} ${styles.skeleton}`} aria-hidden="true">
      <div className={styles.when}>
        <span className={styles.line} style={{ width: 40 }} />
        <span className={styles.line} style={{ width: 52, height: 30 }} />
        <span className={styles.line} style={{ width: 56 }} />
      </div>
      <div className={styles.thumb} />
      <div className={styles.body}>
        <span className={styles.line} style={{ width: 110, height: 22 }} />
        <span className={styles.line} style={{ width: '70%', height: 18 }} />
        <span className={styles.line} style={{ width: '55%' }} />
        <span className={styles.line} style={{ width: '40%' }} />
      </div>
    </div>
  )
}
