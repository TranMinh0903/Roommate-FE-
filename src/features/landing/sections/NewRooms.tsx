import { useState } from 'react'
import { Link } from '@/components/nav/AppLink'
import { useTranslation } from 'react-i18next'
import { paths } from '@/routes'
import { getFeaturedCampuses } from '@/api/catalog'
import { getLatestRooms } from '@/api/rooms'
import { useAsync } from '@/hooks/useAsync'
import { schoolShort } from '@/lib/labels'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { RoomCard, RoomCardSkeleton } from '@/components/room/RoomCard'
import { useSavedRooms } from '@/features/saved/useSavedRooms'
import styles from './NewRooms.module.css'

export function NewRooms() {
  const { t } = useTranslation()
  const saved = useSavedRooms()
  const [picked, setPicked] = useState<string | null>(null)
  const campuses = useAsync(getFeaturedCampuses, [], 'featuredCampuses')
  // Chưa bấm chip nào thì lấy trường đầu danh sách
  const campusId = picked ?? campuses.data?.[0]?.id ?? null
  const rooms = useAsync(() => (campusId ? getLatestRooms({ campusId, limit: 4 }) : Promise.resolve(null)), [campusId], 'latestRooms')

  const error = campuses.error ?? rooms.error
  const retry = () => (campuses.error ? campuses.reload() : rooms.reload())

  return (
    <section className={styles.section} aria-labelledby="new-rooms">
      <div className={`container ${styles.inner}`}>
        <div className={`reveal ${styles.head}`}>
          <div className={styles.titles}>
            <h2 id="new-rooms" className={styles.title}>
              {t('landing.newRooms.title')}
            </h2>
            <div className={styles.chips} role="group" aria-label={t('landing.newRooms.pickCampus')}>
              {campuses.data?.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={c.id === campusId}
                  className={c.id === campusId ? `${styles.chip} ${styles.chipOn}` : `glass ${styles.chip}`}
                  onClick={() => setPicked(c.id)}
                >
                  {schoolShort(c)}
                </button>
              ))}
            </div>
          </div>
          <Link to={campusId ? `${paths.search}?truong=${campusId}&pham-vi=km-2` : paths.search} className={styles.all}>
            {t('landing.newRooms.all')} <Icon name="arrow" size={16} />
          </Link>
        </div>

        {error ? (
          <div className={`glass ${styles.error}`} role="alert">
            <span>
              {t('search.error')}. {error.message}
            </span>
            <Button variant="outline" size="sm" onClick={retry}>
              {t('common.retry')}
            </Button>
          </div>
        ) : rooms.data?.length === 0 ? (
          <div className={`glass ${styles.error}`}>
            <span>{t('landing.newRooms.empty')}</span>
            <Button variant="outline" size="sm" to={`${paths.search}?truong=${campusId}&pham-vi=km-5`}>
              {t('landing.newRooms.wider')}
            </Button>
          </div>
        ) : (
          <div className={styles.grid} aria-busy={!rooms.data}>
            {!rooms.data || rooms.loading
              ? Array.from({ length: 4 }, (_, i) => <RoomCardSkeleton key={i} />)
              : rooms.data.map((room) => (
                  // Khách bấm tim thì được đưa tới trang đăng nhập (SRS mục 2.1)
                  <RoomCard key={room.id} room={room} saved={saved.isSaved(room.id)} onToggleSave={() => saved.toggle(room.id)} />
                ))}
          </div>
        )}
      </div>
    </section>
  )
}
