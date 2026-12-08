import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { REPORT_DESCRIPTION_MAX, reportRoommateProfile, type ReportReason } from '@/api/reports'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { toast } from '@/components/ui/toast'
import styles from '@/features/messages/ChatDialogs.module.css'

/** Lý do hợp với hồ sơ ở ghép (bỏ "Phòng đã cho thuê" của tin phòng) */
const REASONS = ['FakeOrScam', 'WrongInformation', 'Inappropriate', 'Other'] as const satisfies readonly ReportReason[]

type ReportProfileDialogProps = {
  userId: string
  name: string
  open: boolean
  onClose: () => void
}

// Báo cáo hồ sơ ở ghép (FR-RM-07, BR-36): POST /api/reports với targetType = RoommateProfile, targetId = id chủ hồ sơ.
export function ReportProfileDialog({ userId, name, open, onClose }: ReportProfileDialogProps) {
  const { t } = useTranslation()
  const [reason, setReason] = useState<ReportReason | null>(null)
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function close() {
    onClose()
    setTimeout(() => {
      setReason(null)
      setDescription('')
      setError(null)
    }, 200)
  }

  async function submit() {
    if (!reason) return
    setBusy(true)
    setError(null)
    try {
      await reportRoommateProfile(userId, reason, description.trim() || null)
      toast(t('roommates.report.thanks'), { tone: 'success', ms: 6000 })
      close()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title={t('roommates.report.title', { name })}
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            {t('common.cancel')}
          </Button>
          <Button onClick={submit} disabled={!reason} loading={busy}>
            {t('roommates.report.submit')}
          </Button>
        </>
      }
    >
      <div className={styles.body}>
        <fieldset className={styles.group}>
          <legend>{t('roommates.report.question')}</legend>
          <div className={styles.reasons}>
            {REASONS.map((r) => (
              <label key={r} className={styles.reason}>
                <input type="radio" name="roommate-report-reason" checked={reason === r} onChange={() => setReason(r)} />
                {t(`roommates.report.reason.${r}`)}
              </label>
            ))}
          </div>
        </fieldset>
        <label className={styles.group}>
          <span className={styles.legend}>{t('roommates.report.more')}</span>
          <textarea className={styles.textarea} rows={3} maxLength={REPORT_DESCRIPTION_MAX} value={description} onChange={(e) => setDescription(e.target.value)} />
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
