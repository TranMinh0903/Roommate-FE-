import { useTranslation } from 'react-i18next'
import type { Appointment } from '@/types/roomDetail'
import { paths } from '@/routes'
import { Link } from '@/components/nav/AppLink'
import { appointmentTime, displayStatus, isUpcoming } from '@/lib/appointments'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Avatar } from '@/features/messages/Avatar'
import { hintText, reasonText, STATUS_TONE, whenText } from './viewingInfo'
import styles from './ViewingDock.module.css'

type ViewingDockProps = {
  appointment: Appointment
  now: number
  confirming: boolean
  onConfirm: (appointment: Appointment) => void
  onReject: (appointment: Appointment) => void
  onCancel: (appointment: Appointment) => void
  onClose: () => void
}

// Thanh chi tiết của lịch đang chọn, nằm dưới lịch tuần (thiết kế LichXem): người thuê, giờ, phòng, lúc gửi yêu cầu và các nút.
export function ViewingDock({ appointment: a, now, confirming, onConfirm, onReject, onCancel, onClose }: ViewingDockProps) {
  const { t } = useTranslation()
  const status = displayStatus(a, now)
  const sent = appointmentTime(a.createdAt)
  const extra = hintText(t, a, now) ?? reasonText(t, a, now) ?? t(`viewings.status.${status}`)

  return (
    <div className={styles.dock} role="region" aria-label={t('viewings.calendar.detail')}>
      <Avatar person={a.tenant} size="lg" />
      <div className={styles.info}>
        <div className={styles.title}>
          <span className={styles.name}>{a.tenant.fullName}</span>
          <Badge tone={STATUS_TONE[status]}>{t(`viewings.status.${status}`)}</Badge>
        </div>
        <span className={styles.when}>
          {whenText(t, a.scheduledAt)} ·{' '}
          <Link to={paths.room(a.roomId)} className={styles.room}>
            {a.roomTitle}
          </Link>
        </span>
        <span className={styles.meta}>
          {t('viewings.sent', { date: sent.dayMonth, time: sent.time })} · {extra}
        </span>
      </div>
      <div className={styles.actions}>
        {status === 'Pending' && (
          <>
            <Button size="sm" iconLeft="check" loading={confirming} onClick={() => onConfirm(a)}>
              {t('viewings.actions.confirm')}
            </Button>
            <Button size="sm" variant="outline" disabled={confirming} onClick={() => onReject(a)}>
              {t('viewings.actions.reject')}
            </Button>
          </>
        )}
        {status === 'Confirmed' && isUpcoming(a, now) && (
          <Button size="sm" variant="outline" className={styles.danger} onClick={() => onCancel(a)}>
            {t('viewings.actions.cancel')}
          </Button>
        )}
        <button type="button" className={styles.close} aria-label={t('viewings.actions.closeDetail')} onClick={onClose}>
          <Icon name="x" size={16} />
        </button>
      </div>
    </div>
  )
}
