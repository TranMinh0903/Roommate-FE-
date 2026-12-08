import { useTranslation } from 'react-i18next'
import type { MyRoommateProfile, RoommateCard } from '@/types/roommate'
import { campusLabel } from '@/lib/labels'
import { formatDate } from '@/lib/format'
import { budgetRange, cardReasons, personFacts } from '@/lib/roommate'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { PersonPhoto, ScoreRing } from './Bits'
import styles from './SuggestionCard.module.css'

type SuggestionCardProps = {
  card: RoommateCard
  mine: MyRoommateProfile | null
  onOpen: (card: RoommateCard) => void
  onInvite: (card: RoommateCard) => void
  onHide: (card: RoommateCard) => void
  /** Đang ẩn người này */
  hiding?: boolean
}

// Thẻ một người trong danh sách gợi ý (FR-RM-03): ảnh, tên, tuổi, trường, ngân sách, ngày dọn vào, % hợp nhau và vài lý do.
// Không có số điện thoại, email, ngày sinh (BR-45). Bấm tên hoặc "Xem hồ sơ" mở chi tiết với điểm từng tiêu chí.
export function SuggestionCard({ card, mine, onOpen, onInvite, onHide, hiding = false }: SuggestionCardProps) {
  const { t } = useTranslation()
  const facts = personFacts(card.age, card.gender)
  const reasons = cardReasons(card, mine)

  return (
    <article className={`glass ${styles.card}`} aria-label={card.fullName}>
      <div className={styles.top}>
        <PersonPhoto name={card.fullName} url={card.avatarUrl} />
        <div className={styles.who}>
          <h3 className={styles.name}>
            <button type="button" onClick={() => onOpen(card)}>
              {card.fullName}
            </button>
          </h3>
          {facts && <p className={styles.facts}>{facts}</p>}
        </div>
        <ScoreRing score={card.score} />
      </div>

      <ul className={styles.meta}>
        <li>
          <Icon name="cap" size={15} />
          <span>{card.campus ? campusLabel(card.campus) : t('roommates.noCampus')}</span>
        </li>
        <li>
          <Icon name="home" size={15} />
          <span>{t('roommates.budgetPerMonth', { range: budgetRange(card.budgetMin, card.budgetMax) })}</span>
        </li>
        <li>
          <Icon name="cal" size={15} />
          <span>{t('roommates.moveIn', { date: formatDate(card.moveInDate) })}</span>
        </li>
      </ul>

      {(card.hasRoom || reasons.length > 0) && (
        <div className={styles.tags}>
          {card.hasRoom && (
            <Badge tone="success">
              <Icon name="home" size={12} strokeWidth={2.4} />
              {t('roommates.hasRoom')}
            </Badge>
          )}
          {reasons.map((r) => (
            <Badge key={r} tone="info">
              <Icon name="check" size={12} strokeWidth={2.6} />
              {r}
            </Badge>
          ))}
        </div>
      )}

      <div className={styles.actions}>
        <Button size="sm" variant="outline" onClick={() => onOpen(card)}>
          {t('roommates.actions.view')}
        </Button>
        <Button size="sm" iconLeft="send" onClick={() => onInvite(card)}>
          {t('roommates.actions.invite')}
        </Button>
        <button type="button" className={styles.hide} onClick={() => onHide(card)} disabled={hiding} aria-label={t('roommates.actions.hideNamed', { name: card.fullName })} title={t('roommates.actions.hide')}>
          <Icon name="eyeOff" size={17} />
        </button>
      </div>
    </article>
  )
}

/** Khung chờ trong lúc tải gợi ý */
export function SuggestionCardSkeleton() {
  return (
    <div className={`glass ${styles.card} ${styles.skeleton}`} aria-hidden="true">
      <div className={styles.top}>
        <span className={styles.dot} />
        <div className={styles.who}>
          <span className={styles.line} style={{ width: '70%', height: 18 }} />
          <span className={styles.line} style={{ width: '45%' }} />
        </div>
      </div>
      <span className={styles.line} style={{ width: '80%' }} />
      <span className={styles.line} style={{ width: '60%' }} />
      <span className={styles.line} style={{ width: '50%' }} />
    </div>
  )
}
