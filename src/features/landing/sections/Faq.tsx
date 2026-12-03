import { useTranslation } from 'react-i18next'
import { Accordion } from '@/components/ui/Accordion'
import { FAQ_KEYS } from '../content'
import styles from './Faq.module.css'

export function Faq() {
  const { t } = useTranslation()
  const items = FAQ_KEYS.map((key) => ({ question: t(`landing.faq.items.${key}.q`), answer: t(`landing.faq.items.${key}.a`) }))
  return (
    <section id="hoi-dap" className={styles.section} aria-labelledby="faq-title">
      <div className={`container ${styles.inner}`}>
        <div className={`reveal ${styles.head}`}>
          <div className="eyebrow">{t('landing.faq.eyebrow')}</div>
          <h2 id="faq-title" className="section-title">
            {t('landing.faq.title1')} <span className="grad-text">{t('landing.faq.title2')}</span>
          </h2>
          <p>{t('landing.faq.lead')}</p>
        </div>
        <div className={styles.list}>
          <Accordion items={items} />
        </div>
      </div>
    </section>
  )
}
