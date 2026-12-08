import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Profile } from '@/types/auth'
import type { MyRoommateProfile, RoommateCard, RoommateSuggestionQuery } from '@/types/roommate'
import { ApiError } from '@/api/client'
import { getCampuses } from '@/api/catalog'
import { getRoommateSuggestions } from '@/api/roommates'
import { useAsync } from '@/hooks/useAsync'
import { campusLabel } from '@/lib/labels'
import { isAccountReady } from '@/lib/roommate'
import { Button } from '@/components/ui/Button'
import { FieldSelect } from '@/components/ui/FieldSelect'
import { Icon } from '@/components/ui/Icon'
import { Pill } from '@/components/ui/Pill'
import { Pager } from '@/features/search/Pager'
import { ProfileGate } from './ProfileGate'
import { SuggestionCard, SuggestionCardSkeleton } from './SuggestionCard'
import styles from './RoommatesPage.module.css'

/** Mức ngân sách lọc thêm (FR-RM-03): khoảng ngân sách của người kia phải giao với mức này */
const BUDGETS = {
  lt2: { budgetMax: 2_000_000 },
  '2-3': { budgetMin: 2_000_000, budgetMax: 3_000_000 },
  '3-5': { budgetMin: 3_000_000, budgetMax: 5_000_000 },
  gt5: { budgetMin: 5_000_000 },
} as const satisfies Record<string, Pick<RoommateSuggestionQuery, 'budgetMin' | 'budgetMax'>>
type Budget = keyof typeof BUDGETS

type SuggestionsTabProps = {
  /** undefined: đang tải; null: chưa có hồ sơ */
  mine: MyRoommateProfile | null | undefined
  account: Profile | null
  /** Đổi thì tải lại gợi ý (vừa ẩn, bỏ ẩn, chặn, mời) */
  reloadKey: number
  /** Người vừa ẩn/chặn ở trang này: bỏ khỏi danh sách ngay */
  removed: string[]
  onOpen: (card: RoommateCard) => void
  onInvite: (card: RoommateCard) => void
  onHide: (card: RoommateCard) => void
  hiding: string | null
  onGoProfile: () => void
  onTurnOn: () => void
  turningOn: boolean
  /** Backend báo hồ sơ mình không còn bật (ROOMMATE_PROFILE_REQUIRED): tải lại hồ sơ */
  onStale: () => void
}

// Danh sách gợi ý (FR-RM-03): chỉ người qua lọc cứng BR-42, điểm hợp nhau giảm dần, 20 người mỗi trang.
// Lọc thêm theo trường, ngân sách của người kia, "đã có phòng". Cần hồ sơ của mình đang bật và không bị tạm ẩn.
export function SuggestionsTab(props: SuggestionsTabProps) {
  const { mine, account, onStale } = props
  const { t } = useTranslation()
  const [campusId, setCampusId] = useState('')
  const [budget, setBudget] = useState<Budget | ''>('')
  const [hasRoom, setHasRoom] = useState(false)
  const [page, setPage] = useState(1)
  const campuses = useAsync(() => getCampuses(), [], 'campuses')

  const canSee = Boolean(mine && mine.isActive && !mine.isSuspended)
  const list = useAsync(
    () =>
      canSee
        ? getRoommateSuggestions({ campusId: campusId || null, ...(budget ? BUDGETS[budget] : {}), hasRoom: hasRoom || null, page })
        : Promise.resolve(null),
    [canSee, campusId, budget, hasRoom, page, props.reloadKey, mine?.updatedAt],
  )

  const required = list.error instanceof ApiError && list.error.code === 'ROOMMATE_PROFILE_REQUIRED'
  useEffect(() => {
    if (required) onStale()
  }, [required, onStale])

  const filtered = Boolean(campusId || budget || hasRoom)
  function filter(apply: () => void) {
    apply()
    setPage(1)
  }

  if (mine === undefined)
    return (
      <div className={styles.grid} aria-busy="true">
        {Array.from({ length: 3 }, (_, i) => (
          <SuggestionCardSkeleton key={i} />
        ))}
      </div>
    )

  if (mine === null)
    return account && !isAccountReady(account) ? (
      <ProfileGate account={account} />
    ) : (
      <div className={`glass ${styles.state}`}>
        <span className={styles.stateIcon}>
          <Icon name="users" size={26} />
        </span>
        <strong>{t('roommates.suggestions.noProfileTitle')}</strong>
        <span>{t('roommates.suggestions.noProfileText')}</span>
        <Button onClick={props.onGoProfile} iconRight="arrow">
          {t('roommates.suggestions.createProfile')}
        </Button>
      </div>
    )

  if (mine.isSuspended)
    return (
      <div className={`glass ${styles.state}`}>
        <span className={styles.stateIcon}>
          <Icon name="shield" size={26} />
        </span>
        <strong>{t('roommates.suggestions.suspendedTitle')}</strong>
        <span>{t('roommates.suggestions.suspendedText')}</span>
      </div>
    )

  // Hồ sơ đang tắt mà tài khoản thiếu ảnh hoặc giới tính: bật lại cũng bị từ chối (BR-40), nên chỉ cách bổ sung trước
  if (!mine.isActive && account && !isAccountReady(account)) return <ProfileGate account={account} />

  if (!mine.isActive)
    return (
      <div className={`glass ${styles.state}`}>
        <span className={styles.stateIcon}>
          <Icon name="eyeOff" size={26} />
        </span>
        <strong>{t('roommates.suggestions.offTitle')}</strong>
        <span>{t('roommates.suggestions.offText')}</span>
        <Button onClick={props.onTurnOn} loading={props.turningOn}>
          {t('roommates.suggestions.turnOn')}
        </Button>
      </div>
    )

  const items = (list.data?.items ?? []).filter((c) => !props.removed.includes(c.userId))
  const total = list.data ? Math.max(0, list.data.totalCount - (list.data.items.length - items.length)) : 0

  let content
  if (list.error && !required)
    content = (
      <div className={`glass ${styles.state}`} role="alert">
        <strong>{list.error.message}</strong>
        <Button variant="outline" size="sm" onClick={list.reload}>
          {t('common.retry')}
        </Button>
      </div>
    )
  else if (!list.data)
    content = (
      <div className={styles.grid} aria-busy="true">
        {Array.from({ length: 6 }, (_, i) => (
          <SuggestionCardSkeleton key={i} />
        ))}
      </div>
    )
  else if (items.length === 0)
    content = filtered ? (
      <div className={`glass ${styles.state}`}>
        <span>{t('roommates.suggestions.filteredEmpty')}</span>
        <Button variant="outline" size="sm" onClick={() =>
            filter(() => {
              setCampusId('')
              setBudget('')
              setHasRoom(false)
            })
          }
        >
          {t('roommates.suggestions.clearFilters')}
        </Button>
      </div>
    ) : (
      <div className={`glass ${styles.state}`}>
        <span className={styles.stateIcon}>
          <Icon name="search" size={26} />
        </span>
        <strong>{t('roommates.suggestions.emptyTitle')}</strong>
        <span>{t('roommates.suggestions.emptyText')}</span>
        <Button variant="outline" onClick={props.onGoProfile}>
          {t('roommates.suggestions.editProfile')}
        </Button>
      </div>
    )
  else
    content = (
      <>
        <div className={styles.grid}>
          {items.map((card) => (
            <SuggestionCard key={card.userId} card={card} mine={mine} onOpen={props.onOpen} onInvite={props.onInvite} onHide={props.onHide} hiding={props.hiding === card.userId} />
          ))}
        </div>
        {list.data.totalCount > list.data.pageSize && (
          <Pager
            page={page}
            totalCount={list.data.totalCount}
            onPage={(n) => {
              setPage(n)
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
          />
        )}
      </>
    )

  return (
    <div className={styles.tab}>
      <div className={styles.toolbar} role="group" aria-label={t('roommates.suggestions.filters')}>
        <FieldSelect label={t('roommates.suggestions.campus')} value={campusId} onChange={(e) => filter(() => setCampusId(e.target.value))}>
          <option value="">{t('roommates.suggestions.anyCampus')}</option>
          {(campuses.data ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {campusLabel(c)}
            </option>
          ))}
        </FieldSelect>
        <FieldSelect label={t('roommates.suggestions.budget')} value={budget} onChange={(e) => filter(() => setBudget(e.target.value as Budget | ''))}>
          <option value="">{t('roommates.suggestions.anyBudget')}</option>
          {(Object.keys(BUDGETS) as Budget[]).map((b) => (
            <option key={b} value={b}>
              {t(`roommates.suggestions.budgets.${b}`)}
            </option>
          ))}
        </FieldSelect>
        <Pill on={hasRoom} onClick={() => filter(() => setHasRoom(!hasRoom))}>
          <Icon name="home" size={15} /> {t('roommates.suggestions.hasRoom')}
        </Pill>
      </div>
      <p className={styles.tabHint}>
        {list.data && <strong>{t('roommates.suggestions.count', { count: total })} · </strong>}
        {t('roommates.suggestions.note')}
      </p>
      {content}
    </div>
  )
}
