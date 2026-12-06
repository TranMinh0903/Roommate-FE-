import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Appointment, AppointmentStatus } from '@/types/roomDetail'
import { paths } from '@/routes'
import { getMyAppointments } from '@/api/appointments'
import { startConversation } from '@/api/rooms'
import { useUser } from '@/auth/session'
import { useAsync } from '@/hooks/useAsync'
import { displayStatus, isUpcoming } from '@/lib/appointments'
import { parseUtc } from '@/lib/format'
import { APPOINTMENT_LIFECYCLE } from '@/lib/rules'
import { useAppNavigate } from '@/components/nav/useAppNavigate'
import { PageShell } from '@/components/layout/PageShell'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Pill } from '@/components/ui/Pill'
import { toast } from '@/components/ui/toast'
import { AccountNav } from '@/features/account/AccountNav'
import { AppointmentCard, AppointmentCardSkeleton } from './AppointmentCard'
import { CancelDialog } from './CancelDialog'
import styles from './AppointmentsPage.module.css'

// Lịch hẹn xem phòng của người thuê (FR-APT-03, FR-APT-04): danh sách theo trạng thái, hủy lịch, nhắn chủ trọ.
// Tải một lần cả danh sách (GET /api/users/me/appointments) rồi lọc ở máy, để mỗi mục lọc hiện được số lượng.
// Bộ lọc nằm trên URL (?loc=sap-toi) nên tải lại trang hay gửi link vẫn giữ.

/** closed: lịch đã kết thúc (đã diễn ra, bị từ chối, đã hủy, hết hạn), kể cả lịch bị từ chối có giờ hẹn còn ở phía trước */
type Filter = 'all' | 'upcoming' | 'closed' | AppointmentStatus

const STATUSES: AppointmentStatus[] = ['Pending', 'Confirmed', 'Completed', 'Rejected', 'Cancelled', 'Expired']

const SLUG: Record<Filter, string> = {
  all: '',
  upcoming: 'sap-toi',
  closed: 'da-ket-thuc',
  Pending: 'cho-xac-nhan',
  Confirmed: 'da-xac-nhan',
  Completed: 'da-dien-ra',
  Rejected: 'bi-tu-choi',
  Cancelled: 'da-huy',
  Expired: 'het-han',
}

const FILTER_PARAM = 'loc'

function parseFilter(slug: string | null): Filter {
  const found = (Object.keys(SLUG) as Filter[]).find((f) => SLUG[f] === slug)
  return found ?? 'all'
}

const at = (a: Appointment) => parseUtc(a.scheduledAt).getTime()
/** Sắp tới: gần nhất trước. Đã kết thúc: giờ hẹn muộn nhất trước */
const soonestFirst = (a: Appointment, b: Appointment) => at(a) - at(b)
const latestFirst = (a: Appointment, b: Appointment) => at(b) - at(a)

function matches(a: Appointment, filter: Filter, now: number): boolean {
  if (filter === 'all') return true
  if (filter === 'upcoming') return isUpcoming(a, now)
  if (filter === 'closed') return !isUpcoming(a, now)
  return displayStatus(a, now) === filter
}

export default function AppointmentsPage() {
  const { t } = useTranslation()
  const user = useUser()
  const navigate = useAppNavigate()
  const [params, setParams] = useSearchParams()
  const filter = parseFilter(params.get(FILTER_PARAM))
  const list = useAsync(() => getMyAppointments(), [user?.id], 'appointments')
  // Lịch vừa hủy ở trang này: hiện ngay bản mới trả về, không chờ tải lại danh sách
  const [updated, setUpdated] = useState<Record<string, Appointment>>({})
  const [cancelling, setCancelling] = useState<Appointment | null>(null)
  const [messaging, setMessaging] = useState<string | null>(null)
  // Mốc "bây giờ" dùng chung, cập nhật mỗi phút để trạng thái và "còn bao lâu" tự đổi theo giờ
  const [now, setNow] = useState(() => Date.now())

  const title = t('appointments.title')
  useEffect(() => {
    document.title = `${title} · RoomMate`
  }, [title])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  // Quay lại tab (có thể chủ trọ vừa xác nhận hay từ chối): tải lại danh sách
  const { reload } = list
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      setNow(Date.now())
      reload()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [reload])

  const all = useMemo(() => (list.data ?? []).map((a) => updated[a.id] ?? a), [list.data, updated])
  const upcoming = all.filter((a) => isUpcoming(a, now)).sort(soonestFirst)
  const closed = all.filter((a) => !isUpcoming(a, now)).sort(latestFirst)
  const pending = all.filter((a) => displayStatus(a, now) === 'Pending').length

  const counts = useMemo(() => {
    const result = { all: all.length, upcoming: 0, closed: 0 } as Record<Filter, number>
    for (const s of STATUSES) result[s] = 0
    for (const a of all) {
      result[isUpcoming(a, now) ? 'upcoming' : 'closed']++
      result[displayStatus(a, now)]++
    }
    return result
  }, [all, now])

  // Mục lọc chung luôn có; mục theo trạng thái chỉ hiện khi có lịch, trừ mục đang chọn (mở từ link)
  const filters: Filter[] = ['all', 'upcoming', 'closed', ...STATUSES.filter((s) => counts[s] > 0 || s === filter)]

  function choose(next: Filter) {
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev)
        if (next === 'all') p.delete(FILTER_PARAM)
        else p.set(FILTER_PARAM, SLUG[next])
        return p
      },
      { replace: true },
    )
  }

  async function message(a: Appointment) {
    setMessaging(a.id)
    try {
      const conversation = await startConversation(a.roomId)
      navigate(`${paths.messages}?hoi-thoai=${conversation.id}`)
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), { tone: 'error' })
      setMessaging(null)
    }
  }

  const card = (a: Appointment) => (
    <AppointmentCard key={a.id} appointment={a} now={now} onCancel={setCancelling} onMessage={message} messaging={messaging === a.id} />
  )

  const summary = list.data
    ? [
        t('appointments.upcomingCount', { count: upcoming.length }),
        pending ? t('appointments.pendingCount', { count: pending, max: APPOINTMENT_LIFECYCLE.maxPending }) : null,
        t('appointments.sub'),
      ]
        .filter(Boolean)
        .join(' · ')
    : ''

  let content
  if (list.error)
    content = (
      <div className={`glass ${styles.state}`} role="alert">
        <strong>{list.error.message}</strong>
        <Button variant="outline" size="sm" onClick={list.reload}>
          {t('common.retry')}
        </Button>
      </div>
    )
  else if (!list.data)
    content = (
      <div className={styles.list} aria-busy="true">
        {Array.from({ length: 3 }, (_, i) => (
          <AppointmentCardSkeleton key={i} />
        ))}
      </div>
    )
  else if (all.length === 0)
    content = (
      <div className={`glass ${styles.state}`}>
        <span className={styles.stateIcon}>
          <Icon name="cal" size={26} />
        </span>
        <strong>{t('appointments.empty.title')}</strong>
        <span>{t('appointments.empty.text')}</span>
        <Button to={paths.search} iconRight="arrow">
          {t('appointments.findRooms')}
        </Button>
      </div>
    )
  else if (filter === 'all')
    content = (
      <>
        {upcoming.length > 0 && (
          <section className={styles.section} aria-labelledby="apt-upcoming">
            <h2 id="apt-upcoming" className={styles.sectionTitle}>
              {t('appointments.filter.upcoming')} <span>{upcoming.length}</span>
            </h2>
            <div className={styles.list}>{upcoming.map(card)}</div>
          </section>
        )}
        {closed.length > 0 && (
          <section className={styles.section} aria-labelledby="apt-closed">
            <h2 id="apt-closed" className={styles.sectionTitle}>
              {t('appointments.filter.closed')} <span>{closed.length}</span>
            </h2>
            <div className={styles.list}>{closed.map(card)}</div>
          </section>
        )}
      </>
    )
  else {
    const rows = all.filter((a) => matches(a, filter, now)).sort(filter === 'upcoming' || filter === 'Pending' || filter === 'Confirmed' ? soonestFirst : latestFirst)
    content = rows.length ? (
      <div className={styles.list}>{rows.map(card)}</div>
    ) : (
      <div className={`glass ${styles.state}`}>
        <span>{t('appointments.empty.filtered')}</span>
        <Button variant="outline" size="sm" onClick={() => choose('all')}>
          {t('appointments.filter.all')}
        </Button>
      </div>
    )
  }

  return (
    <PageShell>
      <div className={`container ${styles.page}`}>
        <AccountNav />

        <div className={styles.head}>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.sub}>{summary || ' '}</p>
        </div>

        {list.data && all.length > 0 && (
          <div className={styles.filters} role="group" aria-label={t('appointments.filter.label')}>
            {filters.map((f) => (
              <Pill key={f} on={f === filter} onClick={() => choose(f)}>
                {f === 'all' || f === 'upcoming' || f === 'closed' ? t(`appointments.filter.${f}`) : t(`appointments.status.${f}`)}
                <span className={styles.count}>{counts[f]}</span>
              </Pill>
            ))}
          </div>
        )}

        {content}
      </div>

      <CancelDialog
        appointment={cancelling}
        onClose={() => setCancelling(null)}
        onCancelled={(a) => setUpdated((prev) => ({ ...prev, [a.id]: a }))}
        onStale={list.reload}
      />
    </PageShell>
  )
}
