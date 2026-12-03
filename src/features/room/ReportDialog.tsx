import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { REPORT_REASONS, reportRoom, type ReportReason } from '@/api/reports'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { toast } from '@/components/ui/toast'
import styles from './BookingDialog.module.css'
import own from './RoomDetail.module.css'

// Báo cáo tin đăng (FR-RPT-01): chọn lý do, mô tả thêm tối đa 1.000 ký tự.
export function ReportDialog({ roomId, open, onClose }: { roomId: string; open: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const [reason, setReason] = useState<ReportReason | null>(null)
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit() {
    if (!reason) return
    setBusy(true)
    setError(null)
    try {
      await reportRoom(roomId, reason, description.trim() || null)
      toast(t('room.report.thanks'), { tone: 'success', ms: 6000 })
      onClose()
      setReason(null)
      setDescription('')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('room.report.title')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={submit} disabled={!reason || busy}>
            {busy ? t('common.sending') : t('room.report.submit')}
          </Button>
        </>
      }
    >
      <div className={styles.body}>
        <fieldset className={styles.group}>
          <legend>{t('room.report.question')}</legend>
          <div className={own.reasons}>
            {REPORT_REASONS.map((r) => (
              <label key={r} className={own.reason}>
                <input type="radio" name="report-reason" checked={reason === r} onChange={() => setReason(r)} />
                {t(`room.report.reason.${r}`)}
              </label>
            ))}
          </div>
        </fieldset>
        <label className={styles.group}>
          <span className={styles.legend}>{t('room.report.more')}</span>
          <textarea className={styles.note} rows={3} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  )
}
