import { Link } from '@/components/nav/AppLink'
import { useTranslation } from 'react-i18next'
import { Icon } from '@/components/ui/Icon'
import { Photo } from '@/components/ui/Photo'
import { TIP_KEYS } from '../content'
import { SectionHeader } from './SectionHeader'
import styles from './Checklist.module.css'

export function Checklist() {
  const { t } = useTranslation()
  return (
    <section id="cam-nang" className={styles.section} aria-labelledby="tips-title">
      <div className={`container ${styles.inner}`}>
        <SectionHeader
          layout="stack"
          eyebrow={t('landing.tips.eyebrow')}
          id="tips-title"
          title={
            <>
              {t('landing.tips.title1')} <span className="grad-text">{t('landing.tips.title2')}</span>
            </>
          }
        />
        <ol className={styles.grid}>
          {TIP_KEYS.map((key, i) => (
            <li key={key} className={`glass reveal ${styles.tip}`}>
              <span className={styles.no} aria-hidden="true">
                {i + 1}
              </span>
              <h3>{t(`landing.tips.items.${key}.title`)}</h3>
              <p>{t(`landing.tips.items.${key}.text`)}</p>
            </li>
          ))}
          <li className={`reveal ${styles.more}`}>
            <Link to="/cam-nang" className={styles.moreLink}>
              <Photo src="/images/rooms/room-6.jpg" alt="" className={styles.morePhoto} />
              <span className={`glass-cap ${styles.moreCap}`}>
                {t('landing.tips.more')}
                <Icon name="arrow" size={16} />
              </span>
            </Link>
          </li>
        </ol>
      </div>
    </section>
  )
}
