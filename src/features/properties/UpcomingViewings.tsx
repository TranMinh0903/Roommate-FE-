import { useTranslation } from 'react-i18next'
import type { Appointment } from '@/types/roomDetail'
import type { LandlordRoom } from '@/types/listing'
import { paths } from '@/routes'
import { Link } from '@/components/nav/AppLink'
import { appointmentTime, displayStatus } from '@/lib/appointments'
import { parseUtc } from '@/lib/format'
import { roomCodeOf } from './roomInfo'
import styles from './PropertiesPage.module.css'

/** Số nhóm lịch hiện ở cột trái */
const SHOWN = 3

type UpcomingViewingsProps = {
  appointments: Appointment[] | undefined
  rooms: LandlordRoom[]
  now: number
  error: boolean
}

/** Thứ trong tuần theo giờ Việt Nam: 0 là Chủ nhật */
const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const
function vnWeekday(iso: string) {
  return WEEKDAYS[new Date(parseUtc(iso).getTime() + 7 * 3_600_000).getUTCDay()]
}

/** "Phạm Gia Huy" → "Gia Huy" (tên gọi, cho dòng ngắn) */
function shortName(fullName: string) {
  return fullName.trim().split(/\s+/).slice(-2).join(' ')
}

// Khối "Lịch xem sắp tới" ở cột trái (thiết kế QuanLyPhong): vài lịch xem Chờ xác nhận hoặc Đã xác nhận gần nhất của mọi dãy,
// lịch cùng giờ cùng phòng gộp một dòng. Dữ liệu lấy từ cùng API với trang Lịch xem phòng (GET /api/landlord/appointments).
export function UpcomingViewings({ appointments, rooms, now, error }: UpcomingViewingsProps) {
  const { t } = useTranslation()
  const codes = new Map(rooms.map((r) => [r.id, roomCodeOf(r) === '—' ? r.title : roomCodeOf(r)]))

  const groups: { key: string; at: string; roomId: string; roomTitle: string; items: Appointment[] }[] = []
  for (const a of (appointments ?? [])
    .filter((x) => {
      const s = displayStatus(x, now)
      return (s === 'Pending' || s === 'Confirmed') && parseUtc(x.scheduledAt).getTime() > now
    })
    .sort((x, y) => x.scheduledAt.localeCompare(y.scheduledAt))) {
    const key = `${a.scheduledAt}|${a.roomId}`
    const group = groups.find((g) => g.key === key)
    if (group) group.items.push(a)
    else groups.push({ key, at: a.scheduledAt, roomId: a.roomId, roomTitle: a.roomTitle, items: [a] })
  }

  return (
    <div className={styles.upcoming}>
      <div className={styles.upHead}>
        <h3>{t('properties.upcoming.title')}</h3>
        <Link to={paths.host.viewings}>{t('properties.upcoming.week')}</Link>
      </div>
      {error ? (
        <p className={styles.upEmpty}>{t('properties.upcoming.error')}</p>
      ) : !appointments ? (
        <p className={styles.upEmpty}>{t('common.loading')}</p>
      ) : groups.length === 0 ? (
        <p className={styles.upEmpty}>{t('properties.upcoming.empty')}</p>
      ) : (
        <ul className={styles.upList}>
          {groups.slice(0, SHOWN).map((g) => {
            const time = appointmentTime(g.at)
            const pending = g.items.filter((a) => a.status === 'Pending').length
            const names = g.items.map((a) => shortName(a.tenant.fullName)).join(', ')
            return (
              <li key={g.key}>
                <span className={styles.upDay}>
                  <b>{time.day}</b>
                  {t(`properties.upcoming.weekday.${vnWeekday(g.at)}`)}
                </span>
                <span className={styles.upText}>
                  <span>{t('properties.upcoming.line', { time: time.time, names, room: codes.get(g.roomId) ?? g.roomTitle })}</span>
                  <span className={pending ? styles.upWait : styles.upOk}>
                    {pending > 1 ? t('properties.upcoming.pendingMany', { count: pending }) : pending ? t('properties.upcoming.pending') : t('properties.upcoming.confirmed')}
                  </span>
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
