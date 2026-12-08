import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Appointment, AppointmentStatus } from '@/types/roomDetail'
import { addDays, appointmentTime, DAY_END_HOUR, DAY_START_HOUR, dayLabel, displayStatus, vnSlot, weekdayOf, weekRangeLabel, weekStartOf } from '@/lib/appointments'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import styles from './WeekCalendar.module.css'

// Lịch tuần 7:00-21:00 giờ Việt Nam của chủ trọ (FR-APT-04, thiết kế LichXem): mỗi lịch là một ô dài một giờ, màu theo trạng thái,
// vạch đỏ là giờ hiện tại. Màn hẹp (compact) chỉ hiện một ngày, chọn ngày ở dải 7 ngày phía trên.

const WEEKDAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const

/** Ô giờ cuối là 21:00-22:00 để lịch hẹn lúc 21:00 (giờ muộn nhất được đặt, BR-32) vẫn nằm trong khung */
const HOURS = Array.from({ length: DAY_END_HOUR - DAY_START_HOUR + 1 }, (_, i) => DAY_START_HOUR + i)
/** Một buổi xem phòng vẽ dài 60 phút */
const SLOT_MINUTES = 60

type Kind = 'pending' | 'confirmed' | 'other'

const KIND: Record<AppointmentStatus, Kind> = {
  Pending: 'pending',
  Confirmed: 'confirmed',
  Completed: 'other',
  Expired: 'other',
  Rejected: 'other',
  Cancelled: 'other',
}

type Block = { appointment: Appointment; status: AppointmentStatus; minutes: number; lane: number; lanes: number }

/** Xếp các ô chồng giờ nhau thành nhiều làn đứng cạnh nhau */
function layout(list: Appointment[], now: number): Block[] {
  const items = list
    .map((a) => ({ appointment: a, status: displayStatus(a, now), minutes: vnSlot(a.scheduledAt).minutes, lane: 0, lanes: 1 }))
    .sort((a, b) => a.minutes - b.minutes)
  let group: Block[] = []
  let groupEnd = -1
  let laneEnds: number[] = []
  const close = () => {
    for (const b of group) b.lanes = laneEnds.length
  }
  for (const item of items) {
    if (item.minutes >= groupEnd) {
      close()
      group = []
      laneEnds = []
    }
    let lane = laneEnds.findIndex((end) => end <= item.minutes)
    if (lane === -1) lane = laneEnds.length
    laneEnds[lane] = item.minutes + SLOT_MINUTES
    item.lane = lane
    group.push(item)
    groupEnd = Math.max(groupEnd, item.minutes + SLOT_MINUTES)
  }
  close()
  return items
}

type WeekCalendarProps = {
  /** Thứ Hai của tuần đang xem, dạng "2026-11-23" */
  monday: string
  /** Hôm nay theo giờ Việt Nam */
  today: string
  now: number
  appointments: Appointment[]
  selectedId: string | null
  onSelect: (appointment: Appointment) => void
  onPrev: () => void
  onNext: () => void
  onThisWeek: () => void
  canPrev: boolean
  canNext: boolean
  /** Màn hẹp: chỉ hiện ngày `day` */
  compact: boolean
  day: string
  onDay: (day: string) => void
  /** Thanh chi tiết của lịch đang chọn, nằm dưới lịch */
  dock?: ReactNode
}

export function WeekCalendar(props: WeekCalendarProps) {
  const { monday, today, now, appointments, selectedId, onSelect, compact, day, onDay, dock } = props
  const { t } = useTranslation()
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const byDay = new Map<string, Appointment[]>(days.map((d) => [d, []]))
  for (const a of appointments) byDay.get(vnSlot(a.scheduledAt).day)?.push(a)
  const shown = compact ? [day] : days
  const nowMinutes = vnSlot(new Date(now).toISOString()).minutes
  const nowTop = nowMinutes >= DAY_START_HOUR * 60 && nowMinutes <= (DAY_END_HOUR + 1) * 60 ? (nowMinutes - DAY_START_HOUR * 60) / 60 : null
  const grid = { '--cols': shown.length } as CSSProperties

  // Lịch đang chọn nằm ngoài phần đang thấy của lịch (khung tự cuộn): cuộn khung lịch tới nó, không cuộn cả trang
  const scrollRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = scrollRef.current
    const block = selectedId ? box?.querySelector<HTMLElement>(`[data-id="${selectedId}"]`) : null
    if (!box || !block) return
    const top = block.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop
    const header = compact ? 0 : 64
    if (top - header < box.scrollTop || top + block.offsetHeight > box.scrollTop + box.clientHeight)
      box.scrollTo({ top: Math.max(0, top - header - 40), behavior: 'smooth' })
  }, [selectedId, monday, day, compact])

  const weekday = (d: string) => t(`viewings.calendar.wd.${WEEKDAY_KEYS[weekdayOf(d)]}`)

  return (
    <section className={`glass ${styles.panel}`} aria-labelledby="viewings-week">
      <header className={styles.head}>
        <div className={styles.nav}>
          <button type="button" className={styles.navBtn} aria-label={t('viewings.calendar.prev')} disabled={!props.canPrev} onClick={props.onPrev}>
            <Icon name="chevL" size={18} strokeWidth={2.2} />
          </button>
          <h2 id="viewings-week" className={styles.range} aria-live="polite">
            {weekRangeLabel(monday)}
          </h2>
          <button type="button" className={styles.navBtn} aria-label={t('viewings.calendar.next')} disabled={!props.canNext} onClick={props.onNext}>
            <Icon name="chevR" size={18} strokeWidth={2.2} />
          </button>
          <Button size="sm" variant="outline" disabled={monday === weekStartOf(today)} onClick={props.onThisWeek}>
            {t('viewings.calendar.thisWeek')}
          </Button>
        </div>
        <div className={styles.legend} aria-label={t('viewings.calendar.legend')}>
          <span>
            <i className={`${styles.swatch} ${styles.pending}`} />
            {t('viewings.calendar.legendPending')}
          </span>
          <span>
            <i className={`${styles.swatch} ${styles.confirmed}`} />
            {t('viewings.calendar.legendConfirmed')}
          </span>
          <span>
            <i className={`${styles.swatch} ${styles.other}`} />
            {t('viewings.calendar.legendOther')}
          </span>
        </div>
      </header>

      {compact && (
        <div className={styles.strip} role="group" aria-label={t('viewings.calendar.pickDay')}>
          {days.map((d) => {
            const count = byDay.get(d)?.length ?? 0
            return (
              <button
                key={d}
                type="button"
                aria-pressed={d === day}
                aria-label={`${dayLabel(d)}, ${t('viewings.calendar.dayCount', { count })}`}
                className={[styles.stripDay, d === today && styles.today, d === day && styles.picked].filter(Boolean).join(' ')}
                onClick={() => onDay(d)}
              >
                <span className={styles.wd}>{weekday(d)}</span>
                <span className={styles.dd}>{Number(d.slice(8))}</span>
                <span className={count ? styles.dot : styles.noDot} aria-hidden="true" />
              </button>
            )
          })}
        </div>
      )}

      <div ref={scrollRef} className={styles.scroll}>
        <div className={styles.cal}>
          {compact ? (
            <div className={styles.dayTitle}>
              <h3>{dayLabel(day)}</h3>
              <span>{t('viewings.calendar.dayCount', { count: byDay.get(day)?.length ?? 0 })}</span>
            </div>
          ) : (
            <div className={styles.days} style={grid}>
              <span />
              {days.map((d) => (
                <span key={d} className={[styles.dayHead, d === today && styles.today].filter(Boolean).join(' ')} aria-current={d === today ? 'date' : undefined}>
                  <span className={styles.wd}>{weekday(d)}</span>
                  <span className={styles.dd}>{Number(d.slice(8))}</span>
                </span>
              ))}
            </div>
          )}
          <div className={styles.body} style={{ ...grid, '--rows': HOURS.length } as CSSProperties}>
            <div className={styles.hours} aria-hidden="true">
              {HOURS.map((h, i) => (
                <span key={h} style={{ top: `calc(${i} * var(--row))` }}>
                  {h}:00
                </span>
              ))}
            </div>
            {shown.map((d) => (
              <div key={d} className={[styles.col, d === today && styles.colToday, d < today && styles.colPast].filter(Boolean).join(' ')}>
                {layout(byDay.get(d) ?? [], now).map(({ appointment: a, status, minutes, lane, lanes }) => {
                  const time = appointmentTime(a.scheduledAt).time
                  const style = {
                    top: `calc(${(minutes - DAY_START_HOUR * 60) / 60} * var(--row) + 1px)`,
                    height: 'calc(var(--row) - 3px)',
                    left: `calc(${(lane * 100) / lanes}% + 3px)`,
                    width: `calc(${100 / lanes}% - 6px)`,
                  }
                  const struck = status === 'Cancelled' || status === 'Rejected'
                  return (
                    <button
                      key={a.id}
                      data-id={a.id}
                      type="button"
                      className={[styles.block, styles[KIND[status]], struck && styles.struck, a.id === selectedId && styles.blockOn].filter(Boolean).join(' ')}
                      style={style}
                      aria-pressed={a.id === selectedId}
                      aria-label={t('viewings.calendar.block', { time, name: a.tenant.fullName, room: a.roomTitle, status: t(`viewings.status.${status}`) })}
                      onClick={() => onSelect(a)}
                    >
                      <span className={styles.blockTime}>{time}</span>
                      <span className={styles.blockName}>{a.tenant.fullName}</span>
                    </button>
                  )
                })}
                {d === today && nowTop !== null && <span className={styles.now} style={{ top: `calc(${nowTop} * var(--row))` }} aria-hidden="true" />}
              </div>
            ))}
          </div>
        </div>
      </div>

      {dock}
    </section>
  )
}
