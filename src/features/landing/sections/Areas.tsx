import { Link } from '@/components/nav/AppLink'
import { useTranslation } from 'react-i18next'
import { paths } from '@/routes'
import { Icon } from '@/components/ui/Icon'
import { Photo } from '@/components/ui/Photo'
import { AREAS } from '../content'
import { SectionHeader } from './SectionHeader'
import styles from './Areas.module.css'

export function Areas() {
  const { t } = useTranslation()
  return (
    <section id="khu-vuc" className={styles.section} aria-labelledby="areas-title">
      <div className={`container ${styles.inner}`}>
        <SectionHeader
          eyebrow={t('landing.areas.eyebrow')}
          id="areas-title"
          title={
            <>
              {t('landing.areas.title1')} <span className="grad-text">{t('landing.areas.title2')}</span>
            </>
          }
          lead={t('landing.areas.lead')}
        />
        <div className={styles.grid}>
          {AREAS.map((area) => (
            <Link key={area.slug} to={`${paths.search}?khu=${area.slug}`} className={`reveal ${styles.card}`}>
              <Photo src={area.photo} alt="" className={styles.photo} />
              <span className={`glass-cap ${styles.cap}`}>
                <span className={styles.name}>{t(`landing.areas.items.${area.key}.name`)}</span>
                <span className={styles.near}>{t(`landing.areas.items.${area.key}.near`)}</span>
                <span className={styles.go}>
                  {t('landing.areas.go')} <Icon name="arrow" size={16} />
                </span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
