import { Link } from '@/components/nav/AppLink'
import { useTranslation } from 'react-i18next'
import { paths } from '@/routes'
import { Brand } from './Brand'
import styles from './SiteFooter.module.css'

const COLUMNS = [
  {
    key: 'students',
    links: [
      ['search', paths.search],
      ['map', `${paths.search}?che-do=ban-do`],
      ['roommates', paths.roommates],
      ['saved', paths.saved],
    ],
  },
  {
    key: 'landlords',
    links: [
      ['newListing', paths.host.newListing],
      ['buildings', paths.host.buildings],
      ['rules', '/quy-dinh'],
    ],
  },
  {
    key: 'support',
    links: [
      ['guide', '/#cam-nang'],
      ['report', '/ho-tro'],
      ['contact', '/ho-tro'],
    ],
  },
] as const

export function SiteFooter() {
  const { t } = useTranslation()
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <div className={styles.top}>
          <div className={styles.about}>
            <Brand />
            <p>{t('footer.about')}</p>
          </div>
          <div className={styles.cols}>
            {COLUMNS.map((col) => (
              <div key={col.key} className={styles.col}>
                <span className={styles.colTitle}>{t(`footer.columns.${col.key}`)}</span>
                {col.links.map(([key, to]) => (
                  <Link key={key} to={to}>
                    {t(`footer.links.${key}`)}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className={styles.bottom}>
          <span>{t('footer.copyright')}</span>
          <span className={styles.credit}>
            {t('footer.credit')} Irena Oze, Aquilion Property, Clay Banks, Alex Tyson, Shiv Eshwath Aadhi, Annie Spratt, Nguyen Minh, Zero Vo, Evgeny Matveev, Jeswin Thomas
          </span>
        </div>
      </div>
    </footer>
  )
}
