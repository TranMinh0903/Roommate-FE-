import { Link } from 'react-router-dom'
import { paths } from '@/routes'
import { Icon } from '@/components/ui/Icon'
import { Photo } from '@/components/ui/Photo'
import { AREAS } from '../content'
import { SectionHeader } from './SectionHeader'
import styles from './Areas.module.css'

export function Areas() {
  return (
    <section id="khu-vuc" className={styles.section} aria-labelledby="areas-title">
      <div className={`container ${styles.inner}`}>
        <SectionHeader
          eyebrow="Khu vực"
          id="areas-title"
          title={
            <>
              Bạn học ở <span className="grad-text">khu nào?</span>
            </>
          }
          lead="Chọn một khu để xem phòng trong đó. Mỗi khu một nhịp sống, một mức giá."
        />
        <div className={styles.grid}>
          {AREAS.map((area) => (
            <Link key={area.slug} to={`${paths.search}?khu=${area.slug}`} className={`reveal ${styles.card}`}>
              <Photo src={area.photo} alt="" className={styles.photo} />
              <span className={`glass-cap ${styles.cap}`}>
                <span className={styles.name}>{area.name}</span>
                <span className={styles.near}>{area.near}</span>
                <span className={styles.go}>
                  Xem phòng <Icon name="arrow" size={16} />
                </span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
