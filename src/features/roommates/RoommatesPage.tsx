import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { InvitationBox, MyRoommateProfile } from '@/types/roommate'
import { paths } from '@/routes'
import { ApiError } from '@/api/client'
import { getMyRoommateProfile, getRoommateInvitations, hideRoommate, setRoommateProfileActive } from '@/api/roommates'
import { getProfile } from '@/api/users'
import { useUser } from '@/auth/session'
import { useAsync } from '@/hooks/useAsync'
import { isAccountReady, pendingCount, toastProfileIncomplete, type AnsweredInvitations } from '@/lib/roommate'
import { PageShell } from '@/components/layout/PageShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Pill } from '@/components/ui/Pill'
import { toast } from '@/components/ui/toast'
import { HiddenTab } from './HiddenTab'
import { InvitationsTab } from './InvitationsTab'
import { InviteDialog, type InviteTarget } from './InviteDialog'
import { ProfileGate } from './ProfileGate'
import { ProfileTab } from './ProfileTab'
import { RoommateDetailDialog } from './RoommateDetailDialog'
import { SuggestionsTab } from './SuggestionsTab'
import styles from './RoommatesPage.module.css'

// Tìm bạn ở ghép (FR-RM-01 đến FR-RM-07), chỉ Người thuê. Không có tấm thiết kế riêng: dựng theo kiểu các màn Đã lưu, Lịch hẹn.
// Bốn mục trên URL (?muc=): Gợi ý (mặc định), Lời mời (loi-moi, ?hop=da-gui là hộp đã gửi), Hồ sơ của tôi (ho-so), Đã ẩn (da-an).
// ?nguoi=<userId> mở sẵn chi tiết hồ sơ một người (ví dụ từ thông báo "hồ sơ mới hợp với bạn" của FR-RM-08).

type Tab = 'suggestions' | 'invitations' | 'profile' | 'hidden'
const TABS: Tab[] = ['suggestions', 'invitations', 'profile', 'hidden']
const SLUG: Record<Tab, string> = { suggestions: '', invitations: 'loi-moi', profile: 'ho-so', hidden: 'da-an' }
const TAB_PARAM = 'muc'
const BOX_PARAM = 'hop'
const SENT_SLUG = 'da-gui'
const PERSON_PARAM = 'nguoi'

/** Hồ sơ của mình; chưa có thì null (backend trả 404 ROOMMATE_PROFILE_NOT_FOUND) */
async function loadMine(): Promise<MyRoommateProfile | null> {
  try {
    return await getMyRoommateProfile()
  } catch (e) {
    if (e instanceof ApiError && e.code === 'ROOMMATE_PROFILE_NOT_FOUND') return null
    throw e
  }
}

export default function RoommatesPage() {
  const { t } = useTranslation()
  const user = useUser()
  const [params, setParams] = useSearchParams()
  const tab = TABS.find((x) => SLUG[x] === (params.get(TAB_PARAM) ?? '')) ?? 'suggestions'
  const box: InvitationBox = params.get(BOX_PARAM) === SENT_SLUG ? 'sent' : 'received'
  const openId = params.get(PERSON_PARAM)

  const mineQuery = useAsync(loadMine, [user?.id])
  const account = useAsync(() => getProfile(), [user?.id])
  // Hồ sơ vừa lưu, bật/tắt ở trang này: dùng ngay bản backend trả về
  const [savedMine, setSavedMine] = useState<MyRoommateProfile | null>(null)
  const mine = savedMine ?? mineQuery.data
  const [reloadKey, setReloadKey] = useState(0)
  const [invKey, setInvKey] = useState(0)
  const received = useAsync(() => getRoommateInvitations('received'), [user?.id, invKey])
  const sent = useAsync(() => getRoommateInvitations('sent'), [user?.id, invKey])
  const [removed, setRemoved] = useState<string[]>([])
  const [hiding, setHiding] = useState<string | null>(null)
  const [inviting, setInviting] = useState<InviteTarget | null>(null)
  const [turningOn, setTurningOn] = useState(false)
  const [answered, setAnswered] = useState<AnsweredInvitations>({})

  const title = t('roommates.title')
  useEffect(() => {
    document.title = `${title} · RoomMate`
  }, [title])

  const { reload: reloadMine } = mineQuery
  const refreshMine = useCallback(() => {
    setSavedMine(null)
    reloadMine()
  }, [reloadMine])

  function go(next: Tab, nextBox?: InvitationBox) {
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev)
        if (next === 'suggestions') p.delete(TAB_PARAM)
        else p.set(TAB_PARAM, SLUG[next])
        if (next === 'invitations' && nextBox === 'sent') p.set(BOX_PARAM, SENT_SLUG)
        else p.delete(BOX_PARAM)
        return p
      },
      { replace: true },
    )
  }

  function openPerson(userId: string | null) {
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev)
        if (userId) p.set(PERSON_PARAM, userId)
        else p.delete(PERSON_PARAM)
        return p
      },
      { replace: true },
    )
  }

  async function hide(target: { userId: string; fullName: string }): Promise<boolean> {
    setHiding(target.userId)
    try {
      await hideRoommate(target.userId)
      setRemoved((prev) => [...prev, target.userId])
      toast(t('roommates.suggestions.hiddenDone', { name: target.fullName }), {
        tone: 'success',
        action: { label: t('roommates.suggestions.viewHidden'), to: `${paths.roommates}?${TAB_PARAM}=${SLUG.hidden}` },
      })
      return true
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), { tone: 'error' })
      return false
    } finally {
      setHiding(null)
    }
  }

  async function turnOn() {
    setTurningOn(true)
    try {
      setSavedMine(await setRoommateProfileActive(true))
      toast(t('roommates.status.turnedOn'), { tone: 'success' })
    } catch (e) {
      if (e instanceof ApiError && e.code === 'PROFILE_INCOMPLETE') {
        toastProfileIncomplete()
        account.reload()
      } else toast(e instanceof Error ? e.message : String(e), { tone: 'error' })
    } finally {
      setTurningOn(false)
    }
  }

  const receivedCount = pendingCount(received.data, answered) ?? 0
  const badge = mine === undefined ? null : !mine ? 'none' : mine.isSuspended ? 'suspended' : mine.isActive ? 'on' : 'off'
  const badgeTone = { none: 'neutral', suspended: 'warning', on: 'success', off: 'neutral' } as const

  let content
  if (tab === 'suggestions')
    content = (
      <SuggestionsTab
        mine={mineQuery.error ? null : mine}
        account={account.data ?? null}
        reloadKey={reloadKey}
        removed={removed}
        onOpen={(card) => openPerson(card.userId)}
        onInvite={(card) => setInviting(card)}
        onHide={(card) => void hide(card)}
        hiding={hiding}
        onGoProfile={() => go('profile')}
        onTurnOn={turnOn}
        turningOn={turningOn}
        onStale={refreshMine}
      />
    )
  else if (tab === 'invitations')
    content = (
      <InvitationsTab
        box={box}
        onBox={(b) => go('invitations', b)}
        received={received}
        sent={sent}
        onOpen={(id) => openPerson(id)}
        hasProfile={Boolean(mine?.isActive)}
        onGoSuggestions={() => go('suggestions')}
        done={answered}
        onDone={(id, status) => setAnswered((prev) => ({ ...prev, [id]: status }))}
      />
    )
  else if (tab === 'hidden') content = <HiddenTab onChanged={() => setReloadKey((k) => k + 1)} />
  else if (mineQuery.error)
    content = (
      <div className={`glass ${styles.state}`} role="alert">
        <strong>{mineQuery.error.message}</strong>
        <Button variant="outline" size="sm" onClick={refreshMine}>
          {t('common.retry')}
        </Button>
      </div>
    )
  else if (mine === undefined || (mine === null && !account.data && !account.error))
    content = (
      <div className={`glass ${styles.state}`} aria-busy="true">
        {t('common.loading')}
      </div>
    )
  else if (mine === null && account.data && !isAccountReady(account.data)) content = <ProfileGate account={account.data} />
  else
    content = (
      <ProfileTab
        key={mine?.userId ?? 'new'}
        mine={mine}
        account={account.data ?? null}
        onSaved={(p) => {
          setSavedMine(p)
          setReloadKey((k) => k + 1)
          if (!mine) {
            // Vừa tạo hồ sơ: sang Gợi ý, tải lại lời mời (có thể đã có người mời)
            setInvKey((k) => k + 1)
            go('suggestions')
          }
        }}
        onIncomplete={account.reload}
      />
    )

  return (
    <PageShell>
      <div className={`container ${styles.page}`}>
        <div className={styles.head}>
          <div className={styles.headText}>
            <h1 className={styles.title}>{title}</h1>
            <p className={styles.sub}>{t('roommates.sub')}</p>
          </div>
          {badge && (
            <Badge tone={badgeTone[badge]} className={styles.badge}>
              {t(`roommates.badge.${badge}`)}
            </Badge>
          )}
        </div>

        <div className={styles.tabs} role="group" aria-label={t('roommates.tabsLabel')}>
          {TABS.map((x) => (
            <Pill key={x} on={x === tab} onClick={() => go(x)} aria-current={x === tab ? 'page' : undefined}>
              {t(`roommates.tabs.${x}`)}
              {x === 'invitations' && receivedCount > 0 && <span className={styles.count}>{receivedCount}</span>}
            </Pill>
          ))}
        </div>

        {content}
      </div>

      <RoommateDetailDialog
        userId={openId}
        onClose={() => openPerson(null)}
        onInvite={(d) => {
          openPerson(null)
          setInviting(d)
        }}
        onHide={hide}
        onBlocked={(id) => {
          setRemoved((prev) => [...prev, id])
          setInvKey((k) => k + 1)
        }}
        onGone={() => setReloadKey((k) => k + 1)}
      />
      <InviteDialog
        target={inviting}
        onClose={() => setInviting(null)}
        onSent={() => setInvKey((k) => k + 1)}
        onShowInvitations={(b) => {
          setInvKey((k) => k + 1)
          go('invitations', b)
        }}
        onGone={() => setReloadKey((k) => k + 1)}
      />
    </PageShell>
  )
}
