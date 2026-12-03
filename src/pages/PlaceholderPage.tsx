import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { paths } from '@/routes'
import { PageShell } from '@/components/layout/PageShell'
import { Button } from '@/components/ui/Button'
import styles from './PlaceholderPage.module.css'

export type PlaceholderKey = 'appointments' | 'messages' | 'buildings' | 'newListing' | 'viewings' | 'roommates' | 'guide' | 'terms' | 'privacy' | 'support' | 'rules'

// Trang giữ chỗ cho những màn đã có thiết kế nhưng chưa code (tên tấm thiết kế ghi ở mục placeholder trong file ngôn ngữ).
export default function PlaceholderPage({ page }: { page: PlaceholderKey }) {
  const { t } = useTranslation()
  const title = t(`placeholder.pages.${page}`)
  useEffect(() => {
    document.title = `${title} · RoomMate`
  }, [title])
  return (
    <PageShell>
      <div className={styles.wrap}>
        <div className={`glass ${styles.card}`}>
          <span className="eyebrow">{t('placeholder.eyebrow')}</span>
          <h1>{title}</h1>
          <p>{t('placeholder.text')}</p>
          <Button to={paths.home} variant="outline" iconLeft="back">
            {t('common.backHome')}
          </Button>
        </div>
      </div>
    </PageShell>
  )
}
