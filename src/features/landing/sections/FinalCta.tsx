import { useTranslation } from 'react-i18next'
import { paths } from '@/routes'
import { Button } from '@/components/ui/Button'
import { Photo } from '@/components/ui/Photo'
import styles from './FinalCta.module.css'

export function FinalCta() {
  const { t } = useTranslation()
  return (
    <section className={styles.section} aria-labelledby="cta-title">
      <div className={`glass reveal container ${styles.card}`}>
        <div className={styles.text}>
          <h2 id="cta-title" className={styles.title}>
            {t('landing.cta.title1')} <span className="grad-text">{t('landing.cta.title2')}</span>
          </h2>
          <p>{t('landing.cta.lead')}</p>
          <div className={styles.actions}>
            <Button to={paths.search} size="lg">
              {t('landing.cta.search')}
            </Button>
            <Button to={`${paths.register}?vai-tro=chu-tro`} variant="glass" size="lg">
              {t('landing.cta.landlord')}
            </Button>
          </div>
        </div>
        <div className={styles.photos} aria-hidden="true">
          <span className={`${styles.p} ${styles.p1}`}>
            <Photo src="/images/rooms/room-3.jpg" alt="" />
          </span>
          <span className={`${styles.p} ${styles.p2}`}>
            <Photo src="/images/rooms/room-1.jpg" alt="" />
          </span>
          <span className={`${styles.p} ${styles.p3}`}>
            <Photo src="/images/rooms/room-4.jpg" alt="" />
          </span>
        </div>
      </div>
    </section>
  )
}
