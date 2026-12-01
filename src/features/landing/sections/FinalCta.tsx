import { paths } from '@/routes'
import { Button } from '@/components/ui/Button'
import { Photo } from '@/components/ui/Photo'
import styles from './FinalCta.module.css'

export function FinalCta() {
  return (
    <section className={styles.section} aria-labelledby="cta-title">
      <div className={`glass reveal container ${styles.card}`}>
        <div className={styles.text}>
          <h2 id="cta-title" className={styles.title}>
            Còn chưa có chỗ cho <span className="grad-text">học kỳ tới?</span>
          </h2>
          <p>Chọn trường, kéo bán kính, lưu vài phòng ưng ý rồi đi xem. Bắt đầu chỉ mất một phút.</p>
          <div className={styles.actions}>
            <Button to={paths.search} size="lg">
              Bắt đầu tìm phòng
            </Button>
            <Button to={paths.login} variant="glass" size="lg">
              Tôi là chủ trọ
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
