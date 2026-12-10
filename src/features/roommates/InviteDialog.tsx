import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { RoommateInvitation } from '@/types/roommate'
import { paths } from '@/routes'
import { ApiError } from '@/api/client'
import { invitationConversationId, inviteRoommate } from '@/api/roommates'
import { containsContactInfo } from '@/lib/listing'
import { ROOMMATE } from '@/lib/rules'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { toast } from '@/components/ui/toast'
import { PersonPhoto, ScoreRing } from './Bits'
import styles from './InviteDialog.module.css'

export type InviteTarget = { userId: string; fullName: string; avatarUrl: string | null; score: number }

type InviteDialogProps = {
  /** null là đóng */
  target: InviteTarget | null
  onClose: () => void
  onSent: (invitation: RoommateInvitation) => void
  /** Mở tab Lời mời ở hộp đã nhận hoặc đã gửi */
  onShowInvitations: (box: 'received' | 'sent') => void
  /** Không mời được vì hồ sơ không còn xem được: tải lại gợi ý */
  onGone: () => void
}

type Problem = { text: string; action?: { label: string; to?: string; onClick?: () => void } }

// Gửi lời mời ở ghép kèm lời nhắn (FR-RM-05, BR-44): tối đa 500 ký tự, mỗi người tối đa 10 lời mời đang chờ, hết hạn sau 7 ngày.
// Người nhận chấp nhận thì lời nhắn thành tin đầu tiên của cuộc chat.
export function InviteDialog({ target, onClose, onSent, onShowInvitations, onGone }: InviteDialogProps) {
  const { t } = useTranslation()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [gone, setGone] = useState(false)
  const tooLong = message.trim().length > ROOMMATE.messageMax
  // BR-44: người nhận đọc lời nhắn trước khi chấp nhận, nên không gửi kèm số điện thoại, email hay link
  const hasContact = containsContactInfo(message)

  function close() {
    if (gone) onGone()
    onClose()
    setTimeout(() => {
      setMessage('')
      setProblem(null)
      setGone(false)
    }, 200)
  }

  function explain(e: unknown): Problem {
    if (!(e instanceof ApiError)) return { text: e instanceof Error ? e.message : String(e) }
    const conversationId = invitationConversationId(e)
    switch (e.code) {
      case 'ROOMMATE_INVITATION_RECEIVED':
        return { text: t('roommates.invite.received'), action: { label: t('roommates.invite.openReceived'), onClick: () => { close(); onShowInvitations('received') } } }
      case 'ROOMMATE_INVITATION_PENDING':
        return { text: e.message, action: { label: t('roommates.invite.openSent'), onClick: () => { close(); onShowInvitations('sent') } } }
      case 'ROOMMATE_ALREADY_CONNECTED':
        return { text: e.message, action: conversationId ? { label: t('roommates.actions.openChat'), to: `${paths.messages}?hoi-thoai=${conversationId}` } : undefined }
      case 'ROOMMATE_REINVITE_TOO_SOON':
        return { text: t('roommates.invite.tooSoon', { count: Math.max(1, Math.ceil((e.retryAfterSeconds ?? 0) / 86_400)) }) }
      case 'ROOMMATE_PROFILE_NOT_FOUND':
        setGone(true)
        return { text: t('roommates.invite.gone') }
      case 'VALIDATION_FAILED':
        if (!e.fieldErrors.message) return { text: e.message }
        return { text: tooLong ? t('roommates.invite.tooLong', { max: ROOMMATE.messageMax }) : t('roommates.invite.contact') }
      default:
        return { text: e.message }
    }
  }

  async function send() {
    if (!target) return
    setBusy(true)
    setProblem(null)
    try {
      const invitation = await inviteRoommate(target.userId, message.trim() || null)
      toast(t('roommates.invite.sent', { name: target.fullName }), { tone: 'success' })
      onSent(invitation)
      close()
    } catch (e) {
      setProblem(explain(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={target !== null}
      onClose={close}
      title={t('roommates.invite.title', { name: target?.fullName ?? '' })}
      sub={t('roommates.invite.sub', { days: ROOMMATE.invitationDays })}
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            {t('common.cancel')}
          </Button>
          <Button iconLeft="send" onClick={send} loading={busy} disabled={tooLong || hasContact || gone}>
            {t('roommates.invite.submit')}
          </Button>
        </>
      }
    >
      {target && (
        <div className={styles.body}>
          <div className={styles.person}>
            <PersonPhoto name={target.fullName} url={target.avatarUrl} size="sm" />
            <strong>{target.fullName}</strong>
            <ScoreRing score={target.score} />
          </div>
          <label className={styles.field}>
            <span className={styles.label}>
              {t('roommates.invite.message')} <span className={styles.optional}>{t('form.optional')}</span>
            </span>
            <textarea
              className={styles.textarea}
              rows={4}
              value={message}
              placeholder={t('roommates.invite.placeholder')}
              aria-invalid={tooLong || hasContact || undefined}
              aria-describedby={hasContact ? 'invite-contact-error' : undefined}
              onChange={(e) => setMessage(e.target.value)}
            />
            <span className={tooLong ? `${styles.counter} ${styles.over}` : styles.counter}>
              {message.trim().length}/{ROOMMATE.messageMax}
            </span>
            {hasContact && (
              <span id="invite-contact-error" className={styles.error} role="alert">
                {t('roommates.invite.contact')}
              </span>
            )}
          </label>
          <p className={styles.note}>{t('roommates.invite.note')}</p>
          {problem && (
            <div className={styles.problem} role="alert">
              <span>{problem.text}</span>
              {problem.action &&
                (problem.action.to ? (
                  <Button size="sm" variant="outline" to={problem.action.to}>
                    {problem.action.label}
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" onClick={problem.action.onClick}>
                    {problem.action.label}
                  </Button>
                ))}
            </div>
          )}
        </div>
      )}
    </Dialog>
  )
}
