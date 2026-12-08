import { useTranslation } from 'react-i18next'
import type { Amenity } from '@/types/room'
import { Badge } from '@/components/ui/Badge'
import { Icon } from '@/components/ui/Icon'
import { Photo } from '@/components/ui/Photo'
import { formatArea, formatMillions, formatVnd } from '@/lib/format'
import { amenityLabel } from '@/lib/labels'
import type { CheckKey } from './checklist'
import type { RoomDraft } from './roomDraft'
import styles from './ListingPage.module.css'

type ListingPreviewProps = {
  room: RoomDraft
  address: string | null
  amenities: Amenity[] | undefined
  checks: { key: CheckKey; ok: boolean }[]
  onCheck: (key: CheckKey) => void
}

/** Số tiện ích hiện thành nhãn trên thẻ xem trước, còn lại gộp "+N" */
const TAGS = 4

// Cột phải (thiết kế DangTin): thẻ tin như sinh viên sẽ thấy, cập nhật theo từng ô đang nhập; danh sách "Trước khi gửi duyệt".
export function ListingPreview({ room, address, amenities, checks, onCheck }: ListingPreviewProps) {
  const { t } = useTranslation()
  const rent = room.monthlyRent ? Number(room.monthlyRent) : null
  const deposit = room.deposit === '' ? null : Number(room.deposit)
  const months = rent && deposit ? Math.round((deposit / rent) * 10) / 10 : 0
  const chosen = (amenities ?? []).filter((a) => room.amenityIds.includes(a.id))
  const passed = checks.filter((c) => c.ok).length
  const floor = room.floor === '' ? null : room.floor === '0' ? t('room.info.ground') : t('listing.review.floor', { floor: room.floor })

  return (
    <aside className={styles.side} aria-label={t('listing.preview.label')}>
      <div className={`glass ${styles.previewBox}`}>
        <span className={styles.previewKicker}>{t('listing.preview.kicker')}</span>
        <article className={styles.card}>
          <div className={styles.cardPhoto}>
            {room.images[0] ? (
              <Photo src={room.images[0].url} alt="" />
            ) : (
              <span className={styles.noPhoto}>
                <Icon name="photo" size={22} /> {t('listing.preview.noPhoto')}
              </span>
            )}
            <Badge tone="white" className={styles.newBadge}>
              {t('listing.preview.new')}
            </Badge>
          </div>
          <div className={styles.cardBody}>
            <span className={styles.cardTitle}>{room.title.trim() || t('listing.preview.title')}</span>
            <span className={styles.cardMeta}>
              {[room.areaM2 ? `${formatArea(Number(room.areaM2))} m²` : '— m²', floor, t('listing.preview.people', { count: room.maxOccupants })].filter(Boolean).join(' · ')}
            </span>
            <span className={styles.cardMeta}>{address || t('listing.preview.address')}</span>
            <span className={styles.cardPrice}>
              <strong>{rent ? t('listing.preview.price', { value: formatMillions(rent) }) : t('listing.preview.noPrice')}</strong>
              <span>
                {deposit === null ? '' : deposit === 0 ? t('listing.room.noDeposit') : Number.isInteger(months) && months > 0 ? t('listing.preview.depositMonths', { count: months }) : t('listing.preview.deposit', { value: formatVnd(deposit) })}
              </span>
            </span>
            {chosen.length > 0 && (
              <span className={styles.tags}>
                {chosen.slice(0, TAGS).map((a) => (
                  <span key={a.id} className={styles.tag}>
                    {amenityLabel(a)}
                  </span>
                ))}
                {chosen.length > TAGS && <span className={styles.tag}>+{chosen.length - TAGS}</span>}
              </span>
            )}
          </div>
        </article>
      </div>

      <div className={`glass ${styles.checkBox}`}>
        <div className={styles.blockHead}>
          <h2 className={styles.checkTitle}>{t('listing.checks.heading')}</h2>
          <span className={passed === checks.length ? styles.passOk : styles.passNo}>{t('listing.checks.passed', { count: passed, total: checks.length })}</span>
        </div>
        <ul className={styles.checks}>
          {checks.map((c) => (
            <li key={c.key}>
              <button type="button" className={c.ok ? styles.checkOk : styles.checkNo} onClick={() => onCheck(c.key)}>
                <span className={styles.checkIcon} aria-hidden="true">
                  {c.ok && <Icon name="check" size={13} strokeWidth={3} />}
                </span>
                <span>{t(`listing.checks.${c.key}`)}</span>
                <span className="sr-only">{c.ok ? t('form.passwordRules.met') : t('form.passwordRules.notMet')}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  )
}
