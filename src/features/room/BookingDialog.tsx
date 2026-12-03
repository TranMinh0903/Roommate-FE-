import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Appointment, RoomDetail } from '@/types/roomDetail'
import { paths } from '@/routes'
import { createAppointment } from '@/api/rooms'
import { ApiError } from '@/api/client'
import { currentLocale } from '@/i18n'
import { dayMonth } from '@/lib/format'
import { APPOINTMENT } from '@/lib/rules'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Icon } from '@/components/ui/Icon'
import styles from './BookingDialog.module.css'

// Đặt lịch xem phòng (FR-APT-01). Giờ hẹn tính theo giờ Việt Nam dù máy người dùng để múi giờ nào:
// ít nhất 2 giờ nữa, trong 14 ngày tới, từ 7:00 tới 21:00, mỗi 30 phút một mốc. Gửi lên dạng "2026-12-05T09:30:00+07:00".

const VN_OFFSET_MS = 7 * 3_600_000
const TZ = 'Asia/Ho_Chi_Minh'

type Day = { key: string; date: Date; slots: { iso: string; label: string }[] }

function buildDays(now = Date.now()): Day[] {
  const earliest = now + APPOINTMENT.minLeadHours * 3_600_000
  const latest = now + APPOINTMENT.maxDaysAhead * 86_400_000
  const [startH, startM] = APPOINTMENT.earliest.split(':').map(Number)
  const [endH, endM] = APPOINTMENT.latest.split(':').map(Number)
  const days: Day[] = []
  // Ngày hôm nay theo giờ Việt Nam
  const vnToday = new Date(now + VN_OFFSET_MS)
  for (let d = 0; d <= APPOINTMENT.maxDaysAhead; d++) {
    const y = vnToday.getUTCFullYear()
    const m = vnToday.getUTCMonth()
    const day = vnToday.getUTCDate() + d
    const key = new Date(Date.UTC(y, m, day)).toISOString().slice(0, 10)
    const slots: Day['slots'] = []
    for (let minutes = startH * 60 + startM; minutes <= endH * 60 + endM; minutes += 30) {
      const hh = String(Math.floor(minutes / 60)).padStart(2, '0')
      const mm = String(minutes % 60).padStart(2, '0')
      const iso = `${key}T${hh}:${mm}:00+07:00`
      const at = Date.parse(iso)
      if (at >= earliest && at <= latest) slots.push({ iso, label: `${hh}:${mm}` })
    }
    if (slots.length) days.push({ key, date: new Date(Date.UTC(y, m, day, 5)), slots })
  }
  return days
}

type BookingDialogProps = { room: RoomDetail; open: boolean; onClose: () => void }

export function BookingDialog({ room, open, onClose }: BookingDialogProps) {
  const { t } = useTranslation()
  // Tính lại các mốc giờ mỗi lần mở hộp thoại (để mốc đã quá 2 giờ tự biến mất)
  const days = useMemo(() => (open ? buildDays() : []), [open])
  const [dayKey, setDayKey] = useState<string | null>(null)
  const [slot, setSlot] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [booked, setBooked] = useState<Appointment | null>(null)

  const day = days.find((d) => d.key === dayKey) ?? days[0]
  const locale = currentLocale()
  const weekday = (d: Date) => d.toLocaleDateString(locale, { weekday: 'short', timeZone: TZ })
  const longText = (iso: string) =>
    new Date(iso).toLocaleString(locale, { hour: '2-digit', minute: '2-digit', weekday: 'long', day: '2-digit', month: '2-digit', timeZone: TZ })

  function close() {
    onClose()
    // Đóng xong thì lần mở sau bắt đầu lại
    setTimeout(() => {
      setBooked(null)
      setSlot(null)
      setDayKey(null)
      setNote('')
      setError(null)
    }, 200)
  }

  async function submit() {
    if (!slot) return
    setBusy(true)
    setError(null)
    try {
      setBooked(await createAppointment(room.id, slot, note.trim() || null))
    } catch (e) {
      // Lỗi giờ hẹn của backend là câu tiếng Anh: hiện câu chung theo quy tắc đặt lịch
      if (e instanceof ApiError && e.fieldErrors.scheduledAt) setError(t('room.booking.ruleError'))
      else setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  if (booked)
    return (
      <Dialog open={open} onClose={close} title={t('room.booking.doneTitle')}>
        <div className={styles.done}>
          <span className={styles.doneIcon}>
            <Icon name="check" size={30} strokeWidth={2.6} />
          </span>
          <p>{t('room.booking.doneText', { time: longText(booked.scheduledAt) })}</p>
          <div className={styles.doneActions}>
            <Button to={paths.appointments} variant="outline">
              {t('room.booking.myAppointments')}
            </Button>
            <Button onClick={close}>{t('common.done')}</Button>
          </div>
        </div>
      </Dialog>
    )

  return (
    <Dialog
      open={open}
      onClose={close}
      size="lg"
      title={t('room.booking.title')}
      sub={`${room.title} · ${room.property.addressLine}`}
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            {t('common.cancel')}
          </Button>
          <Button onClick={submit} disabled={!slot || busy}>
            {busy ? t('common.sending') : slot ? t('room.booking.submitAt', { time: longText(slot) }) : t('room.booking.pickTime')}
          </Button>
        </>
      }
    >
      <div className={styles.body}>
        {days.length === 0 ? (
          <p className={styles.rule}>{t('room.booking.noSlots')}</p>
        ) : (
          <>
            <fieldset className={styles.group}>
              <legend>{t('room.booking.day')}</legend>
              <div className={styles.days}>
                {days.map((d) => (
                  <button
                    key={d.key}
                    type="button"
                    aria-pressed={d.key === day?.key}
                    className={d.key === day?.key ? `${styles.day} ${styles.on}` : styles.day}
                    onClick={() => {
                      setDayKey(d.key)
                      setSlot(null)
                    }}
                  >
                    <span>{weekday(d.date)}</span>
                    <b>{dayMonth(d.date, TZ)}</b>
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset className={styles.group}>
              <legend>{t('room.booking.time')}</legend>
              <div className={styles.slots}>
                {day?.slots.map((s) => (
                  <button key={s.iso} type="button" aria-pressed={s.iso === slot} className={s.iso === slot ? `${styles.slot} ${styles.on}` : styles.slot} onClick={() => setSlot(s.iso)}>
                    {s.label}
                  </button>
                ))}
              </div>
            </fieldset>
          </>
        )}
        <label className={styles.group}>
          <span className={styles.legend}>{t('room.booking.note')}</span>
          <textarea
            className={styles.note}
            rows={3}
            maxLength={APPOINTMENT.noteMax}
            value={note}
            placeholder={t('room.booking.notePlaceholder')}
            onChange={(e) => setNote(e.target.value)}
          />
          <span className={styles.counter}>
            {note.length}/{APPOINTMENT.noteMax}
          </span>
        </label>
        <p className={styles.rule}>
          <Icon name="info" size={15} /> {t('room.booking.rules')}
        </p>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  )
}
