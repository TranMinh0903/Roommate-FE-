import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { RoommateDetail } from '@/types/roommate'
import { paths } from '@/routes'
import { ApiError } from '@/api/client'
import { blockUser } from '@/api/chat'
import { getRoommate } from '@/api/roommates'
import { useAsync } from '@/hooks/useAsync'
import { campusLabel, roomTypeLabel } from '@/lib/labels'
import { formatArea, formatDate, formatVnd } from '@/lib/format'
import { budgetRange, criterionValue, formatPoints, guestLabel, personFacts, preferredGenderLabel, sleepLabel } from '@/lib/roommate'
import { Link } from '@/components/nav/AppLink'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Icon } from '@/components/ui/Icon'
import { Photo } from '@/components/ui/Photo'
import { toast } from '@/components/ui/toast'
import { PersonPhoto, ScoreRing } from './Bits'
import { ReportProfileDialog } from './ReportProfileDialog'
import styles from './RoommateDetailDialog.module.css'

type RoommateDetailDialogProps = {
  /** null là đóng */
  userId: string | null
  onClose: () => void
  onInvite: (detail: RoommateDetail) => void
  onHide: (detail: RoommateDetail) => Promise<boolean>
  /** Đã chặn người này: bỏ khỏi danh sách */
  onBlocked: (userId: string) => void
  /** Hồ sơ không còn xem được (đã tắt, bị ẩn, chặn nhau): tải lại danh sách */
  onGone: () => void
}

// Chi tiết hồ sơ ở ghép (FR-RM-04): thông tin công khai, phòng đã có (FR-RM-06), điểm hợp nhau và 8 tiêu chí so với mình
// (bảng 12.5a). Ẩn, chặn, báo cáo hồ sơ (FR-RM-07). Không có số điện thoại, email, ngày sinh (BR-45).
export function RoommateDetailDialog({ userId, onClose, onInvite, onHide, onBlocked, onGone }: RoommateDetailDialogProps) {
  const { t } = useTranslation()
  const detail = useAsync(() => (userId ? getRoommate(userId) : Promise.resolve(null)), [userId])
  const [confirmBlock, setConfirmBlock] = useState(false)
  const [busy, setBusy] = useState<'hide' | 'block' | null>(null)
  const [reporting, setReporting] = useState(false)

  const d = detail.data ?? null
  const gone = detail.error instanceof ApiError && detail.error.code === 'ROOMMATE_PROFILE_NOT_FOUND'

  function close() {
    if (gone) onGone()
    setConfirmBlock(false)
    onClose()
  }

  async function hide() {
    if (!d) return
    setBusy('hide')
    const ok = await onHide(d)
    setBusy(null)
    if (ok) onClose()
  }

  async function block() {
    if (!d) return
    setBusy('block')
    try {
      await blockUser(d.userId)
      toast(t('roommates.block.done', { name: d.fullName }), { tone: 'success' })
      setConfirmBlock(false)
      onBlocked(d.userId)
      onClose()
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), { tone: 'error' })
    } finally {
      setBusy(null)
    }
  }

  let body
  if (detail.error)
    body = (
      <div className={styles.state} role="alert">
        <Icon name="info" size={24} />
        <strong>{gone ? t('roommates.detail.gone') : detail.error.message}</strong>
        {!gone && (
          <Button size="sm" variant="outline" onClick={detail.reload}>
            {t('common.retry')}
          </Button>
        )}
      </div>
    )
  else if (!d || d.userId !== userId)
    body = (
      <div className={styles.state} aria-busy="true">
        {t('common.loading')}
      </div>
    )
  else body = <DetailBody d={d} />

  const ready = d !== null && d.userId === userId && !detail.error
  const footer = ready ? (
    confirmBlock ? (
      <div className={styles.confirm}>
        <p>{t('roommates.block.text', { name: d.fullName })}</p>
        <div className={styles.confirmButtons}>
          <Button variant="ghost" onClick={() => setConfirmBlock(false)}>
            {t('common.cancel')}
          </Button>
          <Button onClick={block} loading={busy === 'block'}>
            {t('roommates.block.confirm')}
          </Button>
        </div>
      </div>
    ) : (
      <div className={styles.foot}>
        <div className={styles.secondary}>
          <Button size="sm" variant="ghost" iconLeft="eyeOff" onClick={hide} loading={busy === 'hide'}>
            {t('roommates.actions.hide')}
          </Button>
          <Button size="sm" variant="ghost" iconLeft="lock" onClick={() => setConfirmBlock(true)}>
            {t('roommates.actions.block')}
          </Button>
          <Button size="sm" variant="ghost" iconLeft="info" className={styles.report} onClick={() => setReporting(true)}>
            {t('roommates.actions.report')}
          </Button>
        </div>
        <Button iconLeft="send" onClick={() => onInvite(d)}>
          {t('roommates.actions.invite')}
        </Button>
      </div>
    )
  ) : undefined

  return (
    <>
      <Dialog open={userId !== null} onClose={close} size="lg" title={ready ? d.fullName : t('roommates.detail.title')} sub={ready ? personFacts(d.age, d.gender) || undefined : undefined} footer={footer}>
        {body}
      </Dialog>
      {ready && <ReportProfileDialog userId={d.userId} name={d.fullName} open={reporting} onClose={() => setReporting(false)} />}
    </>
  )
}

function DetailBody({ d }: { d: RoommateDetail }) {
  const { t } = useTranslation()
  const area = [d.provinceName, ...d.preferredWards.map((w) => w.name)].filter(Boolean)
  return (
    <div className={styles.body}>
      <div className={styles.hero}>
        <PersonPhoto name={d.fullName} url={d.avatarUrl} size="lg" />
        <div className={styles.heroText}>
          <p className={styles.line}>
            <Icon name="cap" size={15} />
            {d.campus ? campusLabel(d.campus) : t('roommates.noCampus')}
          </p>
          {d.hasRoom && (
            <Badge tone="success">
              <Icon name="home" size={12} strokeWidth={2.4} />
              {t('roommates.hasRoom')}
            </Badge>
          )}
          <p className={styles.updated}>{t('roommates.detail.updated', { date: formatDate(d.updatedAt) })}</p>
        </div>
        <ScoreRing score={d.score} size="lg" />
      </div>

      {d.bio && <p className={styles.bio}>{d.bio}</p>}

      <dl className={styles.facts}>
        <div>
          <dt>{t('roommates.fields.budget')}</dt>
          <dd>{t('roommates.budgetPerMonth', { range: budgetRange(d.budgetMin, d.budgetMax) })}</dd>
        </div>
        <div>
          <dt>{t('roommates.fields.moveInDate')}</dt>
          <dd>{formatDate(d.moveInDate)}</dd>
        </div>
        <div>
          <dt>{t('roommates.fields.preferredGender')}</dt>
          <dd>{preferredGenderLabel(d.preferredGender)}</dd>
        </div>
        <div>
          <dt>{t('roommates.fields.habits')}</dt>
          <dd>
            {[sleepLabel(d.sleepSchedule), guestLabel(d.guestFrequency), t(d.smokes ? 'roommates.values.smokes' : 'roommates.values.noSmoking')].join(' · ')}
          </dd>
        </div>
        <div className={styles.wide}>
          <dt>{t('roommates.fields.area')}</dt>
          <dd className={styles.chips}>
            {area.map((a) => (
              <span key={a} className={styles.chip}>
                {a}
              </span>
            ))}
          </dd>
        </div>
      </dl>

      {d.room && (
        <section className={styles.room} aria-label={t('roommates.detail.room')}>
          <span className={styles.roomThumb}>{d.room.coverImageUrl ? <Photo src={d.room.coverImageUrl} alt="" /> : <Icon name="home" size={22} />}</span>
          <div className={styles.roomText}>
            <span className={styles.roomEyebrow}>{t('roommates.detail.room')}</span>
            <strong>{d.room.title}</strong>
            <span>
              {[formatVnd(d.room.monthlyRent) + t('common.perMonth'), d.room.roomType ? roomTypeLabel(d.room.roomType) : null, d.room.areaM2 ? `${formatArea(d.room.areaM2)} m²` : null, d.room.wardName]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </div>
          {d.room.roomId && (
            <Link to={paths.room(d.room.roomId)} className={styles.roomLink}>
              {t('roommates.detail.viewRoom')} <Icon name="arrow" size={14} strokeWidth={2.2} />
            </Link>
          )}
        </section>
      )}

      <section aria-labelledby="rm-breakdown">
        <h3 id="rm-breakdown" className={styles.h3}>
          {t('roommates.detail.breakdown')}
        </h3>
        <p className={styles.hint}>{t('roommates.detail.breakdownHint')}</p>
        <ul className={styles.lines}>
          {d.breakdown.map((line) => (
            <li key={line.criterion} className={styles.row}>
              <div className={styles.rowHead}>
                <span className={styles.criterion}>{t(`roommates.criterion.${line.criterion}`)}</span>
                <Badge tone={line.isSame ? 'success' : line.points === 0 ? 'warning' : 'neutral'}>{t(line.isSame ? 'roommates.detail.same' : 'roommates.detail.different')}</Badge>
                <span className={styles.points}>{t('roommates.detail.points', { points: formatPoints(line.points), max: line.maxPoints })}</span>
              </div>
              <span className={styles.bar} aria-hidden="true">
                <span style={{ width: `${(line.points / line.maxPoints) * 100}%` }} />
              </span>
              <p className={styles.compare}>
                <span>
                  <b>{t('roommates.detail.you')}</b> {criterionValue(line, line.myValue)}
                </span>
                <span>
                  <b>{t('roommates.detail.them')}</b> {criterionValue(line, line.theirValue)}
                </span>
              </p>
            </li>
          ))}
        </ul>
      </section>

      <p className={styles.privacy}>
        <Icon name="shield" size={16} />
        {t('roommates.privacy')}
      </p>
    </div>
  )
}
