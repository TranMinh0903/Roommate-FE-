import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Appointment } from '@/types/roomDetail'
import { confirmAppointment, getLandlordAppointments } from '@/api/appointments'
import { getConversations } from '@/api/chat'
import { ApiError } from '@/api/client'
import { useUser } from '@/auth/session'
import { useAsync } from '@/hooks/useAsync'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { addDays, displayStatus, vnDateKey, vnSlot, weekStartOf } from '@/lib/appointments'
import { parseUtc } from '@/lib/format'
import { APPOINTMENT } from '@/lib/rules'
import { PageShell } from '@/components/layout/PageShell'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Pill } from '@/components/ui/Pill'
import { toast } from '@/components/ui/toast'
import { AccountNav } from '@/features/account/AccountNav'
import { ReasonDialog, type ReasonKind } from './ReasonDialog'
import { ViewingCard, ViewingCardSkeleton } from './ViewingCard'
import { ViewingDock } from './ViewingDock'
import { WeekCalendar } from './WeekCalendar'
import { TABS, tabOf, type ViewingTab } from './viewingInfo'
import styles from './ViewingsPage.module.css'

// Lịch xem phòng của chủ trọ (FR-APT-02 đến FR-APT-04, thiết kế LichXem): bên trái danh sách yêu cầu theo ba mục
// Cần xác nhận, Sắp tới, Đã qua; bên phải lịch tuần 7:00-21:00 và thanh chi tiết của lịch đang chọn.
// Tải một lần mọi lịch của chủ trọ (GET /api/landlord/appointments) rồi chia mục và dựng lịch tuần ở máy, để mỗi mục hiện được
// số lượng và chuyển tuần không phải chờ tải. Mục đang xem nằm trên URL (?loc=sap-toi).

const SLUG: Record<ViewingTab, string> = { pending: 'cho-xac-nhan', upcoming: 'sap-toi', past: 'da-qua' }
const TAB_PARAM = 'loc'

function parseTab(slug: string | null): ViewingTab {
  return TABS.find((tab) => SLUG[tab] === slug) ?? 'pending'
}

/** Mã lỗi cho biết lịch đã đổi ở nơi khác hoặc đã quá giờ: tải lại danh sách */
const STALE_CODES = new Set(['APPOINTMENT_EXPIRED', 'APPOINTMENT_STATUS_INVALID', 'APPOINTMENT_NOT_FOUND'])

const at = (a: Appointment) => parseUtc(a.scheduledAt).getTime()
const dayOf = (a: Appointment) => vnSlot(a.scheduledAt).day

export default function ViewingsPage() {
  const { t } = useTranslation()
  const user = useUser()
  const [params, setParams] = useSearchParams()
  const tab = parseTab(params.get(TAB_PARAM))
  const list = useAsync(() => getLandlordAppointments(), [user?.id], 'landlordAppointments')
  // Chủ trọ không tự mở được hội thoại mới (backend chỉ cho người thuê mở từ trang phòng): chỉ hiện nút nhắn tin khi đã có
  const chats = useAsync(() => getConversations(), [user?.id], 'viewingConversations')
  const compact = useMediaQuery('(max-width: 720px)')

  // Bản mới trả về sau khi xác nhận, từ chối, hủy ở trang này: hiện ngay, không chờ tải lại danh sách
  const [updated, setUpdated] = useState<Record<string, Appointment>>({})
  /** undefined: chưa chọn gì (chọn sẵn yêu cầu đầu tiên của tuần); null: đã đóng thanh chi tiết */
  const [selected, setSelected] = useState<string | null | undefined>(undefined)
  /** Thứ Hai của tuần đang xem; null là tuần này */
  const [week, setWeek] = useState<string | null>(null)
  /** Ngày đang xem trên màn hẹp */
  const [day, setDay] = useState<string | null>(null)
  const [confirming, setConfirming] = useState<string | null>(null)
  const [dialog, setDialog] = useState<{ kind: ReasonKind; appointment: Appointment } | null>(null)
  // Mốc "bây giờ" dùng chung, cập nhật mỗi phút để trạng thái, vạch giờ hiện tại tự đổi theo giờ
  const [now, setNow] = useState(() => Date.now())
  const listRef = useRef<HTMLUListElement>(null)
  const calendarRef = useRef<HTMLDivElement>(null)
  /** Lịch vừa chọn trên lịch tuần: cuộn danh sách tới thẻ của nó sau khi vẽ lại */
  const scrollTo = useRef<string | null>(null)

  const title = t('viewings.title')
  useEffect(() => {
    document.title = `${title} · RoomMate`
  }, [title])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  // Quay lại tab (người thuê có thể vừa đặt hay hủy lịch): tải lại
  const { reload } = list
  const { reload: reloadChats } = chats
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      setNow(Date.now())
      reload()
      reloadChats()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [reload, reloadChats])

  // Bản nào cập nhật sau thì dùng bản đó (danh sách tải lại có thể mới hơn bản đã sửa ở trang này)
  const all = useMemo(
    () =>
      (list.data ?? []).map((a) => {
        const mine = updated[a.id]
        return mine && Date.parse(mine.updatedAt) >= Date.parse(a.updatedAt) ? mine : a
      }),
    [list.data, updated],
  )

  const counts: Record<ViewingTab, number> = { pending: 0, upcoming: 0, past: 0 }
  for (const a of all) counts[tabOf(displayStatus(a, now))]++
  const rows = all
    .filter((a) => tabOf(displayStatus(a, now)) === tab)
    .sort((a, b) => (tab === 'past' ? at(b) - at(a) : at(a) - at(b)))

  // Hội thoại với người thuê: ưu tiên cuộc hỏi về đúng phòng của lịch
  const chatFor = useMemo(() => {
    const byRoom = new Map<string, string>()
    const byTenant = new Map<string, string>()
    for (const c of chats.data ?? []) {
      const other = c.otherUser?.id
      if (c.type !== 'RoomInquiry' || !other) continue
      if (c.room) byRoom.set(`${other}|${c.room.id}`, c.id)
      if (!byTenant.has(other)) byTenant.set(other, c.id)
    }
    return (a: Appointment) => byRoom.get(`${a.tenant.id}|${a.roomId}`) ?? byTenant.get(a.tenant.id) ?? null
  }, [chats.data])

  // Tuần đang xem; chỉ lùi tới tuần có lịch cũ nhất, tiến tới tuần của ngày xa nhất đặt được (14 ngày, BR-32) hoặc lịch xa nhất
  const today = vnDateKey(new Date(now))
  const thisMonday = weekStartOf(today)
  const monday = week ?? thisMonday
  const days = all.map(dayOf).sort()
  const minMonday = days.length && weekStartOf(days[0]) < thisMonday ? weekStartOf(days[0]) : thisMonday
  const lastBookable = weekStartOf(addDays(today, APPOINTMENT.maxDaysAhead))
  const maxMonday = days.length && weekStartOf(days[days.length - 1]) > lastBookable ? weekStartOf(days[days.length - 1]) : lastBookable
  const inWeek = (key: string) => key >= monday && key <= addDays(monday, 6)

  const selectedId = selected === undefined ? (rows.find((a) => inWeek(dayOf(a)))?.id ?? null) : selected
  const current = selectedId ? all.find((a) => a.id === selectedId) : undefined
  const currentDay = current && inWeek(dayOf(current)) ? dayOf(current) : null
  // Màn hẹp: ngày đã chọn ở dải ngày, không thì ngày của lịch đang chọn, rồi tới hôm nay
  const shownDay = day && inWeek(day) ? day : (currentDay ?? (inWeek(today) ? today : monday))

  useEffect(() => {
    const id = scrollTo.current
    const box = listRef.current
    if (!id || !box) return
    scrollTo.current = null
    const card = document.getElementById(`viewing-${id}`)
    if (!card) return
    // Chỉ cuộn khung danh sách, không cuộn cả trang
    if (card.offsetTop < box.scrollTop || card.offsetTop + card.offsetHeight > box.scrollTop + box.clientHeight)
      box.scrollTo({ top: card.offsetTop - 8, behavior: 'smooth' })
  }, [selectedId, tab])

  function chooseTab(next: ViewingTab) {
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev)
        if (next === 'pending') p.delete(TAB_PARAM)
        else p.set(TAB_PARAM, SLUG[next])
        return p
      },
      { replace: true },
    )
  }

  /** Bấm thẻ ở danh sách: lịch tuần nhảy tới ngày của lịch đó */
  function selectFromList(a: Appointment) {
    setSelected(a.id)
    setWeek(weekStartOf(dayOf(a)))
    setDay(dayOf(a))
    if (compact) calendarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  /** Bấm ô trên lịch tuần: danh sách chuyển sang mục của lịch đó và cuộn tới thẻ */
  function selectFromCalendar(a: Appointment) {
    setSelected(a.id)
    setDay(dayOf(a))
    scrollTo.current = a.id
    const next = tabOf(displayStatus(a, now))
    if (next !== tab) chooseTab(next)
  }

  function apply(next: Appointment) {
    setUpdated((prev) => ({ ...prev, [next.id]: next }))
  }

  async function confirm(a: Appointment) {
    setConfirming(a.id)
    try {
      apply(await confirmAppointment(a.id))
      toast(t('viewings.confirmed', { name: a.tenant.fullName }), { tone: 'success' })
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), { tone: 'error' })
      if (e instanceof ApiError && STALE_CODES.has(e.code)) list.reload()
    } finally {
      setConfirming(null)
    }
  }

  const reject = (a: Appointment) => setDialog({ kind: 'reject', appointment: a })
  const cancel = (a: Appointment) => setDialog({ kind: 'cancel', appointment: a })

  let content
  if (list.error)
    content = (
      <div className={styles.state} role="alert">
        <strong>{list.error.message}</strong>
        <Button variant="outline" size="sm" onClick={list.reload}>
          {t('common.retry')}
        </Button>
      </div>
    )
  else if (!list.data)
    content = (
      <ul className={styles.items} aria-busy="true">
        {Array.from({ length: 3 }, (_, i) => (
          <ViewingCardSkeleton key={i} />
        ))}
      </ul>
    )
  else if (rows.length === 0)
    content = (
      <div className={styles.state}>
        <span className={styles.stateIcon}>
          <Icon name="cal" size={24} />
        </span>
        <span>{t(`viewings.empty.${tab}`)}</span>
      </div>
    )
  else
    content = (
      <ul ref={listRef} className={styles.items}>
        {rows.map((a) => (
          <ViewingCard
            key={a.id}
            appointment={a}
            all={all}
            now={now}
            selected={a.id === selectedId}
            onSelect={selectFromList}
            onConfirm={confirm}
            onReject={reject}
            onCancel={cancel}
            confirming={confirming === a.id}
            conversationId={chatFor(a)}
          />
        ))}
      </ul>
    )

  return (
    <PageShell>
      <div className={`container ${styles.page}`}>
        <AccountNav />

        <div className={styles.grid}>
          <section className={`glass ${styles.list}`} aria-labelledby="viewings-title">
            <div className={styles.listHead}>
              <h1 id="viewings-title" className={styles.title}>
                {title}
              </h1>
              <p className={styles.sub}>{t('viewings.sub')}</p>
              <div className={styles.tabs} role="group" aria-label={t('viewings.tabs.label')}>
                {TABS.map((key) => (
                  <Pill key={key} on={key === tab} className={styles.tab} onClick={() => chooseTab(key)}>
                    {t(`viewings.tabs.${key}`)}
                    <span className={styles.count}>{list.data ? counts[key] : '–'}</span>
                  </Pill>
                ))}
              </div>
            </div>
            {content}
          </section>

          <div ref={calendarRef} className={styles.calendar}>
            <WeekCalendar
              monday={monday}
              today={today}
              now={now}
              appointments={all}
              selectedId={selectedId}
              onSelect={selectFromCalendar}
              onPrev={() => setWeek(addDays(monday, -7))}
              onNext={() => setWeek(addDays(monday, 7))}
              onThisWeek={() => setWeek(null)}
              canPrev={monday > minMonday}
              canNext={monday < maxMonday}
              compact={compact}
              day={shownDay}
              onDay={setDay}
              dock={
                current && currentDay && (!compact || currentDay === shownDay) ? (
                  <ViewingDock
                    appointment={current}
                    now={now}
                    confirming={confirming === current.id}
                    onConfirm={confirm}
                    onReject={reject}
                    onCancel={cancel}
                    onClose={() => setSelected(null)}
                  />
                ) : null
              }
            />
          </div>
        </div>
      </div>

      <ReasonDialog target={dialog} onClose={() => setDialog(null)} onDone={apply} onStale={list.reload} />
    </PageShell>
  )
}
