import { useTranslation } from 'react-i18next'
import type { LandlordProperty } from '@/types/listing'
import { paths } from '@/routes'
import { Link } from '@/components/nav/AppLink'
import { Icon } from '@/components/ui/Icon'
import { formatVnd, initials } from '@/lib/format'
import { PropertyForm } from '@/features/properties/PropertyForm'
import type { PropertyDraft, PropertyErrors } from '@/features/properties/propertyDraft'
import styles from './ListingPage.module.css'

type StepPropertyProps = {
  properties: LandlordProperty[]
  propertyId: string | null
  newProperty: PropertyDraft | null
  errors: PropertyErrors
  /** Sửa tin đã gửi: không chuyển phòng sang dãy khác được (backend không có trường này khi sửa) */
  locked: boolean
  onPick: (propertyId: string | null) => void
  onNewProperty: (draft: PropertyDraft) => void
}

// Bước 1 (thiết kế DangTin): chọn dãy trọ hoặc khai báo dãy mới; dãy đã có thì xem lại chi phí và nội quy chung của dãy.
export function StepProperty({ properties, propertyId, newProperty, errors, locked, onPick, onNewProperty }: StepPropertyProps) {
  const { t } = useTranslation()
  const current = properties.find((p) => p.id === propertyId) ?? null
  const per = (billing: string) => t(`properties.fees.per.${billing as 'PerRoom'}`)
  const fee = (amount: number, billing: string) => (amount ? `${formatVnd(amount)}${per(billing)}` : t('listing.property.free'))

  return (
    <>
      <div className={styles.block} role="radiogroup" aria-labelledby="property-question">
        <h2 id="property-question" className={styles.blockTitle}>
          {t('listing.property.question')}
        </h2>
        {locked && <p className={styles.help}>{t('listing.property.locked')}</p>}
        <div className={styles.pick}>
          {properties.map((p) => {
            const on = p.id === propertyId
            return (
              <label key={p.id} className={[styles.pickCard, on && styles.pickOn, locked && !on && styles.pickOff].filter(Boolean).join(' ')}>
                <input type="radio" name="property" className="sr-only" checked={on} disabled={locked && !on} onChange={() => onPick(p.id)} />
                <span className={styles.pickIcon}>{initials(p.name)}</span>
                <span className={styles.pickText}>
                  <span className={styles.pickName}>{p.name}</span>
                  <span className={styles.pickSub}>{t('listing.property.sub', { address: [p.addressLine, p.wardName].filter(Boolean).join(', '), count: p.roomCount })}</span>
                </span>
              </label>
            )
          })}
          {!locked && (
            <label className={newProperty ? `${styles.pickCard} ${styles.pickOn}` : styles.pickCard}>
              <input type="radio" name="property" className="sr-only" checked={newProperty !== null} onChange={() => onPick(null)} />
              <span className={styles.pickIcon}>
                <Icon name="plus" size={16} />
              </span>
              <span className={styles.pickText}>
                <span className={styles.pickName}>{t('listing.property.new')}</span>
                <span className={styles.pickSub}>{t('listing.property.newSub')}</span>
              </span>
            </label>
          )}
        </div>
      </div>

      {current && (
        <div className={styles.block}>
          <div className={styles.blockHead}>
            <h2 className={styles.blockTitle}>{t('listing.property.shared')}</h2>
            <Link to={paths.host.building(current.id)} className={styles.textLink}>
              {t('listing.property.editShared')}
            </Link>
          </div>
          <p className={styles.help}>{t('listing.property.sharedHelp')}</p>
          <dl className={styles.fees}>
            <div>
              <dt>{t('properties.fees.electricity')}</dt>
              <dd>{formatVnd(current.electricityPrice)}/kWh</dd>
            </div>
            <div>
              <dt>{t('properties.fees.water')}</dt>
              <dd>{`${formatVnd(current.waterPrice)}${per(current.waterBillingType)}`}</dd>
            </div>
            <div>
              <dt>{t('properties.fees.internet')}</dt>
              <dd>{fee(current.internetFee, current.internetBillingType)}</dd>
            </div>
            <div>
              <dt>{t('properties.fees.trash')}</dt>
              <dd>{fee(current.trashFee, current.trashBillingType)}</dd>
            </div>
            <div>
              <dt>{t('properties.fees.parking')}</dt>
              <dd>{fee(current.parkingFee, current.parkingBillingType)}</dd>
            </div>
            <div>
              <dt>{t('properties.form.curfew')}</dt>
              <dd>{current.curfewTime ?? t('listing.property.noCurfew')}</dd>
            </div>
            <div>
              <dt>{t('listing.property.sharedLabel')}</dt>
              <dd>{current.sharedWithLandlord ? t('listing.property.yes') : t('listing.property.no')}</dd>
            </div>
            <div>
              <dt>{t('listing.property.petsLabel')}</dt>
              <dd>{current.allowPets ? t('listing.property.petsOk') : t('listing.property.no')}</dd>
            </div>
          </dl>
        </div>
      )}

      {newProperty && (
        <div className={styles.block}>
          <h2 className={styles.blockTitle}>{t('listing.property.newTitle')}</h2>
          <p className={styles.help}>{t('listing.property.newHelp')}</p>
          <PropertyForm value={newProperty} onChange={onNewProperty} errors={errors} />
        </div>
      )}
    </>
  )
}
