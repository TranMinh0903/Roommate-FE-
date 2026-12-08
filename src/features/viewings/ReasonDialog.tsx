import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Appointment } from '@/types/roomDetail'
import { cancelAppointment, rejectAppointment } from '@/api/appointments'
import { ApiError } from '@/api/client'
import { APPOINTMENT_LIFECYCLE } from '@/lib/rules'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { toast } from '@/components/ui/toast'
import shared from '@/features/appointments/CancelDialog.module.css'
import { whenText } from './viewingInfo'
import styles from './ReasonDialog.module.css'

// Chủ trọ từ chối (FR-APT-02) hoặc hủy (FR-APT-03) một lịch xem phòng, bắt buộc có lý do (BR-33). Lý do gửi đi là câu đã chọn,
// thêm lời nhắn (nếu có); chọn "Lý do khác" thì phải tự viết. Cả câu tối đa 500 ký tự (AppointmentValidator.MaxReasonLength).

export type ReasonKind = 'reject' | 'cancel'

const REASONS = {
  reject: ['busy', 'deposited', 'repairing', 'other'],
  cancel: ['busy', 'deposited', 'other'],
} as const

type Reason = (typeof REASONS)[ReasonKind][number]

/** Mã lỗi cho biết lịch đã đổi ở nơi khác (người thuê vừa hủy, đã tới giờ...): cần tải lại danh sách */
const STALE_CODES = new Set(['APPOINTMENT_STARTED', 'APPOINTMENT_STATUS_INVALID', 'APPOINTMENT_NOT_FOUND'])

type ReasonDialogProps = {
  /** Lịch đang từ chối hoặc hủy; null là đóng */
  target: { kind: ReasonKind; appointment: Appointment } | null
  onClose: () => void
  onDone: (updated: Appointment) => void
  /** Lịch đã đổi trạng thái ở nơi khác: trang tải lại danh sách */
  onStale: () => void
}

export function ReasonDialog({ target, onClose, onDone, onStale }: ReasonDialogProps) {
  const { t } = useTranslation()
  const kind = target?.kind ?? 'reject'
  // Thiết kế chọn sẵn lý do đầu tiên
  const [reason, setReason] = useState<Reason>('busy')
  const [more, setMore] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const label = reason !== 'other' ? t(`viewings.${kind}.reasons.${reason}` as 'viewings.reject.reasons.busy') : ''
  // Lời nhắn dài tối đa bao nhiêu để cả câu không quá 500 ký tự
  const moreMax = APPOINTMENT_LIFECYCLE.reasonMax - (label ? label.length + 2 : 0)
  const text = label ? (more.trim() ? `${label}. ${more.trim()}` : label) : more.trim()
  const ready = text.length > 0 && text.length <= APPOINTMENT_LIFECYCLE.reasonMax

  function close() {
    onClose()
    setTimeout(() => {
      setReason('busy')
      setMore('')
      setError(null)
    }, 200)
  }

  async function submit() {
    if (!target || !ready) return
    const { appointment } = target
    setBusy(true)
    setError(null)
    try {
      const updated = kind === 'reject' ? await rejectAppointment(appointment.id, text) : await cancelAppointment(appointment.id, text)
      onDone(updated)
      toast(t(`viewings.${kind}.done`, { name: appointment.tenant.fullName }), { tone: 'success' })
      close()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      if (e instanceof ApiError && STALE_CODES.has(e.code)) onStale()
    } finally {
      setBusy(false)
    }
  }

  const a = target?.appointment

  return (
    <Dialog
      open={target !== null}
      onClose={close}
      title={a ? t(`viewings.${kind}.title`, { name: a.tenant.fullName }) : ''}
      sub={a ? t(`viewings.${kind}.sub`, { when: whenText(t, a.scheduledAt), room: a.roomTitle }) : undefined}
      footer={
        <>
          <Button variant="outline" onClick={close}>
            {t('viewings.dialog.back')}
          </Button>
          <Button className={styles.danger} onClick={submit} disabled={!ready} loading={busy}>
            {t(`viewings.${kind}.submit`)}
          </Button>
        </>
      }
    >
      <div className={shared.body}>
        <fieldset className={shared.group}>
          <legend>{t('viewings.dialog.question')}</legend>
          <div className={shared.reasons}>
            {REASONS[kind].map((r) => (
              <label key={r} className={shared.reason}>
                <input type="radio" name="viewing-reason" checked={reason === r} onChange={() => setReason(r)} />
                {t(`viewings.${kind}.reasons.${r}` as 'viewings.reject.reasons.busy')}
              </label>
            ))}
          </div>
        </fieldset>
        <label className={shared.group}>
          <span className={shared.legend}>{reason === 'other' ? t('viewings.dialog.otherLabel') : t('viewings.dialog.more')}</span>
          <textarea
            className={shared.text}
            rows={3}
            maxLength={moreMax}
            value={more}
            required={reason === 'other'}
            placeholder={t('viewings.dialog.placeholder')}
            onChange={(e) => setMore(e.target.value)}
          />
          <span className={shared.counter}>
            {more.length}/{moreMax}
          </span>
        </label>
        {error && (
          <p className={shared.error} role="alert">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  )
}
