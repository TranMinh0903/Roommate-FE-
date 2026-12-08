import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Appointment } from '@/types/roomDetail'
import { paths } from '@/routes'
import { cancelAppointment } from '@/api/appointments'
import { ApiError } from '@/api/client'
import { appointmentTime } from '@/lib/appointments'
import { APPOINTMENT_LIFECYCLE } from '@/lib/rules'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { toast } from '@/components/ui/toast'
import styles from './CancelDialog.module.css'

// Hủy lịch xem phòng (FR-APT-03, BR-33): trước giờ hẹn, bắt buộc chọn lý do. Lý do gửi cho chủ trọ là câu đã chọn,
// thêm phần người thuê viết (nếu có); chọn "Lý do khác" thì phải tự viết. Cả câu tối đa 500 ký tự (AppointmentValidator).

const REASONS = ['busy', 'foundOther', 'reschedule', 'other'] as const
type Reason = (typeof REASONS)[number]

/** Mã lỗi cho biết lịch đã đổi ở nơi khác (chủ trọ vừa từ chối, đã tới giờ...): cần tải lại danh sách */
const STALE_CODES = new Set(['APPOINTMENT_STARTED', 'APPOINTMENT_STATUS_INVALID', 'APPOINTMENT_NOT_FOUND'])

type CancelDialogProps = {
  /** Lịch đang hủy; null là đóng */
  appointment: Appointment | null
  onClose: () => void
  onCancelled: (updated: Appointment) => void
  /** Lịch đã đổi trạng thái ở nơi khác: trang tải lại danh sách */
  onStale: () => void
}

export function CancelDialog({ appointment, onClose, onCancelled, onStale }: CancelDialogProps) {
  const { t } = useTranslation()
  const [reason, setReason] = useState<Reason | null>(null)
  const [more, setMore] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const label = reason && reason !== 'other' ? t(`appointments.cancel.reasons.${reason}`) : ''
  // Phần tự viết được dài tối đa bao nhiêu để cả câu không quá 500 ký tự
  const moreMax = APPOINTMENT_LIFECYCLE.reasonMax - (label ? label.length + 2 : 0)
  const text = label ? (more.trim() ? `${label}. ${more.trim()}` : label) : more.trim()
  // Đổi từ "Lý do khác" sang câu có sẵn thì phần đã viết có thể làm cả câu dài quá: chưa cho gửi tới khi rút ngắn
  const ready = reason !== null && text.length > 0 && text.length <= APPOINTMENT_LIFECYCLE.reasonMax

  function close() {
    onClose()
    setTimeout(() => {
      setReason(null)
      setMore('')
      setError(null)
    }, 200)
  }

  async function submit() {
    if (!appointment || !ready) return
    setBusy(true)
    setError(null)
    try {
      const updated = await cancelAppointment(appointment.id, text)
      onCancelled(updated)
      toast(t('appointments.cancel.done'), {
        tone: 'success',
        action: reason === 'reschedule' ? { label: t('appointments.cancel.rebookNow'), to: paths.roomBooking(updated.roomId) } : undefined,
        ms: reason === 'reschedule' ? 8000 : undefined,
      })
      close()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      if (e instanceof ApiError && STALE_CODES.has(e.code)) onStale()
    } finally {
      setBusy(false)
    }
  }

  const time = appointment ? appointmentTime(appointment.scheduledAt).full : ''

  return (
    <Dialog
      open={appointment !== null}
      onClose={close}
      title={t('appointments.cancel.title')}
      sub={appointment ? `${appointment.roomTitle} · ${time}` : undefined}
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            {t('appointments.cancel.keep')}
          </Button>
          <Button onClick={submit} disabled={!ready} loading={busy}>
            {t('appointments.cancel.submit')}
          </Button>
        </>
      }
    >
      <div className={styles.body}>
        <fieldset className={styles.group}>
          <legend>{t('appointments.cancel.question')}</legend>
          <div className={styles.reasons}>
            {REASONS.map((r) => (
              <label key={r} className={styles.reason}>
                <input type="radio" name="cancel-reason" checked={reason === r} onChange={() => setReason(r)} />
                {t(`appointments.cancel.reasons.${r}`)}
              </label>
            ))}
          </div>
        </fieldset>
        {reason && (
          <label className={styles.group}>
            <span className={styles.legend}>{reason === 'other' ? t('appointments.cancel.otherLabel') : t('appointments.cancel.more')}</span>
            <textarea
              className={styles.text}
              rows={3}
              maxLength={moreMax}
              value={more}
              required={reason === 'other'}
              onChange={(e) => setMore(e.target.value)}
            />
            <span className={styles.counter}>
              {more.length}/{moreMax}
            </span>
          </label>
        )}
        <p className={styles.notice}>
          {t('appointments.cancel.notice')}
          {reason === 'reschedule' && <> {t('appointments.cancel.rescheduleHint')}</>}
        </p>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  )
}
