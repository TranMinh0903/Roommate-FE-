import { useTranslation } from 'react-i18next'
import type { LandlordProperty, LandlordRoom } from '@/types/listing'
import type { Amenity } from '@/types/room'
import { Photo } from '@/components/ui/Photo'
import { formatArea, formatDate, formatVnd } from '@/lib/format'
import { amenityLabel, genderLabel, roomStatusLabel, roomTypeLabel } from '@/lib/labels'
import { fullAddress } from '@/features/properties/roomInfo'
import type { PropertyDraft } from '@/features/properties/propertyDraft'
import { changedKeyFields, editOutcome, type RoomDraft } from './roomDraft'
import type { WizardStep } from './drafts'
import styles from './ListingPage.module.css'

type StepReviewProps = {
  room: RoomDraft
  property: LandlordProperty | null
  newProperty: PropertyDraft | null
  amenities: Amenity[] | undefined
  /** Tin đang sửa (null khi đăng mới) */
  original: LandlordRoom | null
  failed: number
  onEdit: (step: WizardStep) => void
}

// Bước 4 (thiết kế DangTin): xem lại từng nhóm thông tin (nút Sửa về đúng bước), ảnh, cảnh báo còn điều kiện chưa đạt, và cho biết
// gửi xong thì tin ở trạng thái nào (BR-11: tin mới và tin sửa trường quan trọng phải chờ duyệt; BR-18: tin bị từ chối sửa là gửi lại).
export function StepReview({ room, property, newProperty, amenities, original, failed, onEdit }: StepReviewProps) {
  const { t } = useTranslation()
  const none = t('listing.review.none')
  const rent = room.monthlyRent ? Number(room.monthlyRent) : null
  const description = room.description.trim()
  const groups: { title: string; step: WizardStep; rows: [string, string][] }[] = [
    {
      title: t('listing.review.property'),
      step: 1,
      rows: [
        [t('listing.review.name'), property?.name ?? newProperty?.name ?? none],
        [t('listing.review.address'), property ? fullAddress(property) : newProperty?.addressLine || none],
        [t('properties.fees.electricity'), property ? `${formatVnd(property.electricityPrice)}/kWh` : newProperty?.electricityPrice ? `${formatVnd(Number(newProperty.electricityPrice))}/kWh` : none],
      ],
    },
    {
      title: t('listing.review.room'),
      step: 2,
      rows: [
        [t('listing.room.title'), room.title.trim() || none],
        [t('listing.room.code'), room.roomCode.trim() || '—'],
        [t('listing.room.type'), roomTypeLabel(room.roomType)],
        [
          t('listing.review.size'),
          `${room.areaM2 ? `${formatArea(Number(room.areaM2))} m²` : none} · ${room.floor === '' ? t('listing.review.noFloor') : room.floor === '0' ? t('room.info.ground') : t('listing.review.floor', { floor: room.floor })}`,
        ],
        [t('listing.review.people'), `${t('listing.room.peopleCount', { count: room.maxOccupants })} · ${genderLabel(room.genderRestriction)}`],
        [
          t('listing.room.status'),
          original
            ? roomStatusLabel(original.status)
            : room.status === 'AvailableSoon'
              ? t('listing.review.soon', { date: room.availableFrom ? formatDate(room.availableFrom) : none })
              : roomStatusLabel('Available'),
        ],
      ],
    },
    {
      title: t('listing.review.price'),
      step: 2,
      rows: [
        [t('listing.room.rent'), rent ? t('listing.review.perMonth', { value: formatVnd(rent) }) : none],
        [t('listing.room.deposit'), room.deposit === '' ? none : Number(room.deposit) ? formatVnd(Number(room.deposit)) : t('listing.room.noDeposit')],
        [
          t('listing.room.amenities'),
          amenities
            ?.filter((a) => room.amenityIds.includes(a.id))
            .map(amenityLabel)
            .join(', ') || t('listing.review.noAmenities'),
        ],
      ],
    },
    {
      title: t('listing.description.title'),
      step: 3,
      rows: [
        [t('listing.review.length'), t('listing.review.characters', { count: description.length })],
        [t('listing.review.start'), description ? `${description.slice(0, 90)}${description.length > 90 ? '…' : ''}` : none],
      ],
    },
  ]

  const outcome = original ? editOutcome(room, original) : null
  const changed = original ? changedKeyFields(room, original) : []

  return (
    <div className={styles.block}>
      <h2 className={styles.blockTitle}>{t('listing.review.heading')}</h2>
      {groups.map((g) => (
        <div key={g.title} className={styles.review}>
          <div className={styles.reviewHead}>
            <span>{g.title}</span>
            <button type="button" className={styles.linkButton} onClick={() => onEdit(g.step)}>
              {t('listing.review.edit')}
            </button>
          </div>
          <dl className={styles.reviewList}>
            {g.rows.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
      <div className={styles.review}>
        <div className={styles.reviewHead}>
          <span>{t('listing.review.photos', { count: room.images.length })}</span>
          <button type="button" className={styles.linkButton} onClick={() => onEdit(3)}>
            {t('listing.review.edit')}
          </button>
        </div>
        <div className={styles.thumbs}>
          {room.images.map((img, i) => (
            <span key={img.publicId} className={styles.thumb}>
              <Photo src={img.url} alt={t('listing.photos.alt', { n: i + 1 })} />
            </span>
          ))}
          {!room.images.length && <span className={styles.help}>{t('listing.review.noPhotos')}</span>}
        </div>
      </div>
      {failed > 0 && (
        <div className={styles.warnBox} role="status">
          {t('listing.review.blocked', { count: failed })}
        </div>
      )}
      {outcome === 'review' && (
        <div className={styles.warnBox}>{t('listing.review.backToReview', { fields: changed.map((f) => t(`listing.review.field.${f}`)).join(', ') })}</div>
      )}
      {outcome === 'resubmit' && <p className={styles.help}>{t('listing.review.resubmit')}</p>}
      {outcome === 'keep' && original?.approvalStatus === 'Approved' && <p className={styles.help}>{t('listing.review.noReview')}</p>}
      {!original && <p className={styles.help}>{t('listing.review.afterSubmit')}</p>}
    </div>
  )
}
