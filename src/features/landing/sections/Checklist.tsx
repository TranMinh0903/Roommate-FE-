import { Link } from 'react-router-dom'
import { Icon } from '@/components/ui/Icon'
import { Photo } from '@/components/ui/Photo'
import { TIPS } from '../content'
import { SectionHeader } from './SectionHeader'
import styles from './Checklist.module.css'

export function Checklist() {
  return (
    <section id="cam-nang" className={styles.section} aria-labelledby="tips-title">
      <div className={`container ${styles.inner}`}>
        <SectionHeader
          layout="stack"
          eyebrow="Cẩm nang"
          id="tips-title"
          title={
            <>
              5 điều nên hỏi chủ trọ <span className="grad-text">trước khi cọc</span>
            </>
          }
        />
        <ol className={styles.grid}>
          {TIPS.map((tip, i) => (
            <li key={tip.title} className={`glass reveal ${styles.tip}`}>
              <span className={styles.no} aria-hidden="true">
                {i + 1}
              </span>
              <h3>{tip.title}</h3>
              <p>{tip.text}</p>
            </li>
          ))}
          <li className={`reveal ${styles.more}`}>
            <Link to="/cam-nang" className={styles.moreLink}>
              <Photo src="/images/rooms/room-6.jpg" alt="" className={styles.morePhoto} />
              <span className={`glass-cap ${styles.moreCap}`}>
                Đọc cẩm nang thuê trọ đầy đủ
                <Icon name="arrow" size={16} />
              </span>
            </Link>
          </li>
        </ol>
      </div>
    </section>
  )
}
