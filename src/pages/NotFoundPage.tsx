import { paths } from '@/routes'
import { PageShell } from '@/components/layout/PageShell'
import { Button } from '@/components/ui/Button'
import styles from './PlaceholderPage.module.css'

export default function NotFoundPage() {
  return (
    <PageShell>
      <div className={styles.wrap}>
        <div className={`glass ${styles.card}`}>
          <span className="eyebrow">Lỗi 404</span>
          <h1>Không tìm thấy trang này</h1>
          <p>Đường dẫn có thể đã đổi, hoặc tin phòng đã bị gỡ.</p>
          <Button to={paths.home} iconLeft="back">
            Về trang chủ
          </Button>
        </div>
      </div>
    </PageShell>
  )
}
