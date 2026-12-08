import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { REPORT_DESCRIPTION_MAX, REPORT_REASONS, reportConversation, type ReportReason } from '@/api/reports'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { toast } from '@/components/ui/toast'
import styles from './ChatDialogs.module.css'

// Chặn người dùng và báo cáo cuộc trò chuyện (FR-CHAT-04, BR-31, BR-36).

type BlockDialogProps = {
  /** Tên người sắp chặn; null là đóng */
  name: string | null
  busy: boolean
  onConfirm: () => void
  onClose: () => void
}

export function BlockDialog({ name, busy, onConfirm, onClose }: BlockDialogProps) {
  const { t } = useTranslation()
  return (
    <Dialog
      open={name !== null}
      onClose={onClose}
      title={t('messages.block.title', { name: name ?? '' })}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={onConfirm} loading={busy}>
            {t('messages.block.confirm')}
          </Button>
        </>
      }
    >
      <p className={styles.text}>{t('messages.block.text')}</p>
    </Dialog>
  )
}

type ReportChatDialogProps = {
  conversationId: string
  open: boolean
  onClose: () => void
}

export function ReportChatDialog({ conversationId, open, onClose }: ReportChatDialogProps) {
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
      await reportConversation(conversationId, reason, description.trim() || null)
      toast(t('messages.report.thanks'), { tone: 'success', ms: 6000 })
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
      title={t('messages.report.title')}
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            {t('common.cancel')}
          </Button>
          <Button onClick={submit} disabled={!reason} loading={busy}>
            {t('messages.report.submit')}
          </Button>
        </>
      }
    >
      <div className={styles.body}>
        <fieldset className={styles.group}>
          <legend>{t('messages.report.question')}</legend>
          <div className={styles.reasons}>
            {REPORT_REASONS.map((r) => (
              <label key={r} className={styles.reason}>
                <input type="radio" name="chat-report-reason" checked={reason === r} onChange={() => setReason(r)} />
                {t(`messages.report.reason.${r}`)}
              </label>
            ))}
          </div>
        </fieldset>
        <label className={styles.group}>
          <span className={styles.legend}>{t('messages.report.more')}</span>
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
