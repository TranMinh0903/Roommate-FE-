import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { paths } from '@/routes'
import { PageShell } from '@/components/layout/PageShell'
import { Button } from '@/components/ui/Button'
import styles from './PlaceholderPage.module.css'

/** kind="room": tin phòng không còn (đã gỡ, bị ẩn hoặc sai mã) */
export default function NotFoundPage({ kind = 'page' }: { kind?: 'page' | 'room' }) {
  const { t } = useTranslation()
  const title = t(`notFound.${kind}.title`)
  useEffect(() => {
    document.title = `${title} · RoomMate`
  }, [title])
  return (
    <PageShell>
      <div className={styles.wrap}>
        <div className={`glass ${styles.card}`}>
          <span className="eyebrow">{t('notFound.eyebrow')}</span>
          <h1>{title}</h1>
          <p>{t(`notFound.${kind}.text`)}</p>
          <div className={styles.actions}>
            {kind === 'room' && (
              <Button to={paths.search} iconLeft="search">
                {t('notFound.room.search')}
              </Button>
            )}
            <Button to={paths.home} variant={kind === 'room' ? 'outline' : 'dark'} iconLeft="back">
              {t('common.backHome')}
            </Button>
          </div>
        </div>
      </div>
    </PageShell>
  )
}
