import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { paths } from '@/routes'
import { getFeaturedCampuses } from '@/api/catalog'
import { getLatestRooms } from '@/api/rooms'
import { useAsync } from '@/hooks/useAsync'
import { schoolShort } from '@/lib/labels'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { RoomCard, RoomCardSkeleton } from '@/components/room/RoomCard'
import styles from './NewRooms.module.css'

export function NewRooms() {
  const navigate = useNavigate()
  const [picked, setPicked] = useState<string | null>(null)
  const campuses = useAsync(getFeaturedCampuses, [])
  // Chưa bấm chip nào thì lấy trường đầu danh sách
  const campusId = picked ?? campuses.data?.[0]?.id ?? null
  const rooms = useAsync(() => (campusId ? getLatestRooms({ campusId, limit: 4 }) : Promise.resolve(null)), [campusId])

  const error = campuses.error ?? rooms.error
  const retry = () => (campuses.error ? campuses.reload() : rooms.reload())

  return (
    <section className={styles.section} aria-labelledby="new-rooms">
      <div className={`container ${styles.inner}`}>
        <div className={`reveal ${styles.head}`}>
          <div className={styles.titles}>
            <h2 id="new-rooms" className={styles.title}>
              Phòng mới đăng quanh trường
            </h2>
            <div className={styles.chips} role="group" aria-label="Chọn trường">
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
            Xem tất cả phòng <Icon name="arrow" size={16} />
          </Link>
        </div>

        {error ? (
          <div className={`glass ${styles.error}`} role="alert">
            <span>Chưa tải được danh sách phòng. {error.message}</span>
            <Button variant="outline" size="sm" onClick={retry}>
              Thử lại
            </Button>
          </div>
        ) : rooms.data?.length === 0 ? (
          <div className={`glass ${styles.error}`}>
            <span>Chưa có phòng nào trong 2 km quanh trường này. Bạn thử chọn trường khác hoặc mở rộng vùng tìm.</span>
            <Button variant="outline" size="sm" to={`${paths.search}?truong=${campusId}&pham-vi=km-5`}>
              Tìm trong 5 km
            </Button>
          </div>
        ) : (
          <div className={styles.grid} aria-busy={!rooms.data}>
            {!rooms.data || rooms.loading
              ? Array.from({ length: 4 }, (_, i) => <RoomCardSkeleton key={i} />)
              : rooms.data.map((room) => (
                  // Khách chưa đăng nhập không lưu được tin (SRS mục 2.1) nên bấm tim sẽ mở trang đăng nhập.
                  <RoomCard key={room.id} room={room} onToggleSave={() => navigate(paths.login)} />
                ))}
          </div>
        )}
      </div>
    </section>
  )
}
