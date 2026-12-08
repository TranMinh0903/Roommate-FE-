import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import i18n from '@/i18n'
import type { InvitationBox, RoommateInvitation } from '@/types/roommate'
import type { AnsweredInvitations } from '@/lib/roommate'
import { paths } from '@/routes'
import { ApiError } from '@/api/client'
import { answerRoommateInvitation, type InvitationVerb } from '@/api/roommates'
import { campusLabel } from '@/lib/labels'
import { parseUtc, timeAgo } from '@/lib/format'
import { budgetRange, pendingCount, personFacts } from '@/lib/roommate'
import { ROOMMATE } from '@/lib/rules'
import { useAppNavigate } from '@/components/nav/useAppNavigate'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Segmented } from '@/components/ui/Pill'
import { toast } from '@/components/ui/toast'
import { PersonPhoto, ScoreRing } from './Bits'
import styles from './InvitationsTab.module.css'
import page from './RoommatesPage.module.css'

type ListState = { data?: RoommateInvitation[]; error?: Error; reload: () => void }

type InvitationsTabProps = {
  box: InvitationBox
  onBox: (box: InvitationBox) => void
  received: ListState
  sent: ListState
  onOpen: (userId: string) => void
  /** Đã có hồ sơ đang bật chưa (để gợi ý đi tạo hồ sơ khi hộp trống) */
  hasProfile: boolean
  onGoSuggestions: () => void
  /** Lời mời vừa trả lời ở trang này (giữ ở trang để số trên tab Lời mời cũng đổi theo) */
  done: AnsweredInvitations
  onDone: (conversationId: string, status: AnsweredInvitations[string]) => void
}

/** "hết hạn sau 5 ngày", "hết hạn sau 3 giờ" */
function expiresText(iso: string, now: number): string {
  const ms = parseUtc(iso).getTime() - now
  const hours = Math.max(1, Math.ceil(ms / 3_600_000))
  return hours >= 24 ? i18n.t('roommates.invitations.expiresDays', { count: Math.floor(hours / 24) }) : i18n.t('roommates.invitations.expiresHours', { count: hours })
}

// Lời mời đang chờ (FR-RM-05): hộp đã nhận (chấp nhận, từ chối) và đã gửi (hủy). Lời mời tự hết hạn sau 7 ngày (BR-44).
// Chấp nhận thì thành cuộc chat ở màn Tin nhắn; lời mời đã trả lời không còn trong danh sách (backend chỉ trả lời mời đang chờ).
export function InvitationsTab({ box, onBox, received, sent, onOpen, hasProfile, onGoSuggestions, done, onDone }: InvitationsTabProps) {
  const { t } = useTranslation()
  const navigate = useAppNavigate()
  const [busy, setBusy] = useState<string | null>(null)
  const [declining, setDeclining] = useState<string | null>(null)
  const [now] = useState(() => Date.now())
  const list = box === 'received' ? received : sent

  async function answer(inv: RoommateInvitation, verb: InvitationVerb) {
    setBusy(`${inv.conversationId}:${verb}`)
    try {
      const result = await answerRoommateInvitation(inv.conversationId, verb)
      onDone(inv.conversationId, result.status as AnsweredInvitations[string])
      setDeclining(null)
      if (verb === 'accept')
        toast(t('roommates.invitations.accepted', { name: inv.user.fullName }), {
          tone: 'success',
          ms: 6000,
          action: { label: t('roommates.actions.openChat'), to: `${paths.messages}?hoi-thoai=${result.conversationId}` },
        })
      else toast(t(verb === 'decline' ? 'roommates.invitations.declined' : 'roommates.invitations.cancelled'), { tone: 'success' })
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), { tone: 'error' })
      // Lời mời đã hết hạn, đã được trả lời ở nơi khác hoặc không còn: tải lại hộp
      if (e instanceof ApiError && e.code.startsWith('ROOMMATE_INVITATION_')) list.reload()
    } finally {
      setBusy(null)
    }
  }

  // Số lời mời còn chờ trả lời trong mỗi hộp
  const counts = { received: pendingCount(received.data, done), sent: pendingCount(sent.data, done) }
  const items = (list.data ?? []).filter((i) => done[i.conversationId] !== 'Declined' && done[i.conversationId] !== 'Cancelled')
  const pendingSent = counts.sent ?? 0

  let content
  if (list.error)
    content = (
      <div className={`glass ${page.state}`} role="alert">
        <strong>{list.error.message}</strong>
        <Button variant="outline" size="sm" onClick={list.reload}>
          {t('common.retry')}
        </Button>
      </div>
    )
  else if (!list.data)
    content = (
      <div className={styles.list} aria-busy="true">
        {Array.from({ length: 2 }, (_, i) => (
          <div key={i} className={`glass ${styles.card} ${styles.skeleton}`} />
        ))}
      </div>
    )
  else if (items.length === 0)
    content = (
      <div className={`glass ${page.state}`}>
        <span className={page.stateIcon}>
          <Icon name={box === 'received' ? 'mail' : 'send'} size={26} />
        </span>
        <strong>{t(`roommates.invitations.empty.${box}`)}</strong>
        <span>{t(`roommates.invitations.empty.${box}Text`)}</span>
        {hasProfile && (
          <Button onClick={onGoSuggestions} iconRight="arrow">
            {t('roommates.invitations.goSuggestions')}
          </Button>
        )}
      </div>
    )
  else
    content = (
      <div className={styles.list}>
        {items.map((inv) => {
          const accepted = done[inv.conversationId] === 'Accepted'
          const u = inv.user
          const facts = personFacts(u.age, u.gender)
          return (
            <article key={inv.conversationId} className={`glass ${styles.card} ${accepted ? styles.accepted : ''}`} aria-label={u.fullName}>
              <PersonPhoto name={u.fullName} url={u.avatarUrl} />
              <div className={styles.body}>
                <div className={styles.head}>
                  <h3 className={styles.name}>
                    <button type="button" onClick={() => onOpen(u.userId)}>
                      {u.fullName}
                    </button>
                  </h3>
                  {facts && <span className={styles.facts}>{facts}</span>}
                </div>
                <p className={styles.meta}>
                  {[u.campus ? campusLabel(u.campus) : null, t('roommates.budgetPerMonth', { range: budgetRange(u.budgetMin, u.budgetMax) })].filter(Boolean).join(' · ')}
                </p>
                {inv.message && <blockquote className={styles.message}>{inv.message}</blockquote>}
                <p className={styles.when}>
                  {accepted ? (
                    <Badge tone="success">
                      <Icon name="check" size={12} strokeWidth={2.6} />
                      {t('roommates.invitations.connected')}
                    </Badge>
                  ) : (
                    <>
                      <span>{t(box === 'received' ? 'roommates.invitations.receivedAt' : 'roommates.invitations.sentAt', { time: timeAgo(inv.createdAt) })}</span>
                      <span aria-hidden="true">·</span>
                      <span>{expiresText(inv.expiresAt, now)}</span>
                    </>
                  )}
                </p>
                {declining === inv.conversationId && (
                  <div className={styles.confirm} role="group" aria-label={t('roommates.invitations.declineTitle')}>
                    <p>{t('roommates.invitations.declineText', { name: u.fullName, days: ROOMMATE.reinviteDays })}</p>
                    <div className={styles.confirmButtons}>
                      <Button size="sm" variant="ghost" onClick={() => setDeclining(null)}>
                        {t('common.cancel')}
                      </Button>
                      <Button size="sm" onClick={() => answer(inv, 'decline')} loading={busy === `${inv.conversationId}:decline`}>
                        {t('roommates.invitations.declineConfirm')}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
              <div className={styles.side}>
                {u.score > 0 && <ScoreRing score={u.score} />}
                <div className={styles.actions}>
                  {accepted ? (
                    <Button size="sm" iconLeft="chat" onClick={() => navigate(`${paths.messages}?hoi-thoai=${inv.conversationId}`)}>
                      {t('roommates.actions.openChat')}
                    </Button>
                  ) : box === 'received' ? (
                    <>
                      <Button size="sm" iconLeft="check" onClick={() => answer(inv, 'accept')} loading={busy === `${inv.conversationId}:accept`} disabled={busy !== null}>
                        {t('roommates.invitations.accept')}
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setDeclining(inv.conversationId)} disabled={busy !== null || declining === inv.conversationId}>
                        {t('roommates.invitations.decline')}
                      </Button>
                    </>
                  ) : (
                    <Button size="sm" variant="ghost" iconLeft="x" className={styles.cancel} onClick={() => answer(inv, 'cancel')} loading={busy === `${inv.conversationId}:cancel`}>
                      {t('roommates.invitations.cancel')}
                    </Button>
                  )}
                </div>
              </div>
            </article>
          )
        })}
      </div>
    )

  return (
    <div className={page.tab}>
      <div className={styles.bar}>
        <Segmented
          label={t('roommates.invitations.label')}
          value={box}
          onChange={onBox}
          options={(['received', 'sent'] as const).map((b) => ({
            value: b,
            label: counts[b] !== undefined ? `${t(`roommates.invitations.box.${b}`)} (${counts[b]})` : t(`roommates.invitations.box.${b}`),
          }))}
        />
        <span className={styles.hint}>
          {box === 'sent' ? t('roommates.invitations.sentHint', { count: pendingSent, max: ROOMMATE.maxPendingSent }) : t('roommates.invitations.receivedHint', { days: ROOMMATE.invitationDays })}
        </span>
      </div>
      {content}
      <p className={styles.footnote}>
        <Icon name="chat" size={15} />
        <span>{t('roommates.invitations.footnote')}</span>
        <Button size="sm" variant="ghost" to={paths.messages} iconRight="arrow">
          {t('header.menu.messages')}
        </Button>
      </p>
    </div>
  )
}
