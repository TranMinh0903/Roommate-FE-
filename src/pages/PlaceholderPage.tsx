import { paths } from '@/routes'
import { PageShell } from '@/components/layout/PageShell'
import { Button } from '@/components/ui/Button'
import styles from './PlaceholderPage.module.css'

type PlaceholderPageProps = {
  title: string
  /** Tên tấm thiết kế tương ứng trên canvas, để người code biết xem ở đâu */
  design: string
}

// Trang giữ chỗ cho những màn đã có thiết kế nhưng chưa code.
export default function PlaceholderPage({ title, design }: PlaceholderPageProps) {
  return (
    <PageShell>
      <div className={styles.wrap}>
        <div className={`glass ${styles.card}`}>
          <span className="eyebrow">Đang làm</span>
          <h1>{title}</h1>
          <p>
            Màn này đã có thiết kế trên canvas (tấm <b>{design}</b>) và sẽ được code ở các bước sau.
          </p>
          <Button to={paths.home} variant="outline" iconLeft="back">
            Về trang chủ
          </Button>
        </div>
      </div>
    </PageShell>
  )
}
