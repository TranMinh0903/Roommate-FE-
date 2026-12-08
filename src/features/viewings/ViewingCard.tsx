import { useTranslation } from 'react-i18next'
import type { Appointment } from '@/types/roomDetail'
import { paths } from '@/routes'
import { Link } from '@/components/nav/AppLink'
import { displayStatus, isUpcoming } from '@/lib/appointments'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Avatar } from '@/features/messages/Avatar'
import { clashText, hintText, reasonText, STATUS_TONE, whenText } from './viewingInfo'
import styles from './ViewingCard.module.css'

type ViewingCardProps = {
  appointment: Appointment
  /** Cả danh sách, để tìm lịch trùng giờ */
  all: Appointment[]
  now: number
  selected: boolean
  onSelect: (appointment: Appointment) => void
  onConfirm: (appointment: Appointment) => void
  onReject: (appointment: Appointment) => void
  onCancel: (appointment: Appointment) => void
  /** Đang gửi xác nhận lịch này */
  confirming: boolean
  /** Hội thoại đã có với người thuê này; không có thì không hiện nút nhắn tin (chủ trọ không tự mở được hội thoại mới) */
  conversationId: string | null
}

// Một yêu cầu xem phòng trong cột bên trái (thiết kế LichXem): người thuê, phòng, giờ hẹn, ghi chú, gợi ý trùng giờ,
// hạn tự hết hạn và các nút Xác nhận, Từ chối, Nhắn tin, Hủy lịch. Bấm vào thẻ thì lịch tuần nhảy tới tuần của lịch này.
export function ViewingCard({ appointment: a, all, now, selected, onSelect, onConfirm, onReject, onCancel, confirming, conversationId }: ViewingCardProps) {
  const { t } = useTranslation()
  const status = displayStatus(a, now)
  const clash = clashText(t, a, all, now)
  const hint = hintText(t, a, now)
  const reason = reasonText(t, a, now)
  const chatTo = conversationId ? paths.conversation(conversationId) : null

  return (
    <li id={`viewing-${a.id}`} className={[styles.card, selected && styles.on].filter(Boolean).join(' ')}>
      <button
        type="button"
        className={styles.select}
        aria-label={t('viewings.select', { name: a.tenant.fullName })}
        aria-current={selected || undefined}
        onClick={() => onSelect(a)}
      />
      <div className={styles.top}>
        <Avatar person={a.tenant} />
        <span className={styles.who}>
          <span className={styles.name}>{a.tenant.fullName}</span>
          <span className={styles.room}>
            {a.roomTitle} · {a.propertyName}
          </span>
        </span>
        <Badge tone={STATUS_TONE[status]}>{t(`viewings.status.${status}`)}</Badge>
      </div>
      <div className={styles.when}>
        <Icon name="cal" size={16} />
        {whenText(t, a.scheduledAt)}
      </div>
      {a.note && <p className={styles.note}>“{a.note}”</p>}
      {clash && (
        <p className={styles.clash}>
          <Icon name="users" size={15} />
          {clash}
        </p>
      )}
      {reason && <p className={styles.reason}>{reason}</p>}
      {hint && <span className={styles.hint}>{hint}</span>}

      {status === 'Pending' ? (
        <div className={styles.actions}>
          <Button size="sm" iconLeft="check" loading={confirming} onClick={() => onConfirm(a)}>
            {t('viewings.actions.confirm')}
          </Button>
          <Button size="sm" variant="outline" disabled={confirming} onClick={() => onReject(a)}>
            {t('viewings.actions.reject')}
          </Button>
          {chatTo && (
            <Link to={chatTo} className={styles.iconLink} aria-label={t('viewings.actions.messageTo', { name: a.tenant.fullName })}>
              <Icon name="chat" size={16} />
            </Link>
          )}
        </div>
      ) : status === 'Confirmed' && (chatTo || isUpcoming(a, now)) ? (
        <div className={styles.actions}>
          {chatTo && (
            <Button size="sm" variant="outline" iconLeft="chat" to={chatTo}>
              {t('viewings.actions.message')}
            </Button>
          )}
          {isUpcoming(a, now) && (
            <Button size="sm" variant="outline" className={styles.danger} onClick={() => onCancel(a)}>
              {t('viewings.actions.cancel')}
            </Button>
          )}
        </div>
      ) : null}
    </li>
  )
}

/** Khung chờ trong lúc tải danh sách */
export function ViewingCardSkeleton() {
  return (
    <li className={`${styles.card} ${styles.skeleton}`} aria-hidden="true">
      <div className={styles.top}>
        <span className={styles.line} style={{ width: 44, height: 44, borderRadius: '50%' }} />
        <span className={styles.who}>
          <span className={styles.line} style={{ width: '55%', height: 16 }} />
          <span className={styles.line} style={{ width: '80%' }} />
        </span>
      </div>
      <span className={styles.line} style={{ width: '45%', height: 16 }} />
      <span className={styles.line} style={{ width: '70%' }} />
    </li>
  )
}
