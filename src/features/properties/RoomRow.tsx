import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { LandlordRoom, RoomStats } from '@/types/listing'
import type { RoomStatus } from '@/types/room'
import { currentLocale } from '@/i18n'
import { paths } from '@/routes'
import { Link } from '@/components/nav/AppLink'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Photo } from '@/components/ui/Photo'
import { formatArea, formatDayMonth, formatMillions } from '@/lib/format'
import { approvalLabel, rejectionReasonLabel, ROOM_STATUSES, roomStatusLabel } from '@/lib/labels'
import { availableFromRange, boostDaysLeft, daysSinceConfirmed, isAutoHidden, isShown, isValidAvailableFrom, needsConfirmation, vnToday } from '@/lib/listing'
import { LISTING_LIFECYCLE } from '@/lib/rules'
import { APPROVAL_TONE, roomCodeOf } from './roomInfo'
import styles from './RoomRow.module.css'

/** Ngày trống gợi ý khi vừa chọn Sắp trống: một tuần nữa */
const SOON_DEFAULT_DAYS = 7

type RoomRowProps = {
  room: LandlordRoom
  period: 7 | 30
  /** undefined: đang tải; null: tải lỗi */
  stats: RoomStats | null | undefined
  /** Phòng đang có lượt thuê hoạt động: không mở lại, không xóa được (BR-14, BR-17) */
  leased: boolean
  now: number
  busy: boolean
  onStatus: (room: LandlordRoom, status: RoomStatus, availableFrom: string | null) => void
  onConfirm: (room: LandlordRoom) => void
  onDelete: (room: LandlordRoom) => void
  /** Mục thêm ở đầu menu "..." (Đăng phòng thêm "Nhân bản phòng") */
  menuItems?: (close: () => void) => ReactNode
}

// Một phòng trong Dãy trọ của tôi (thiết kế QuanLyPhong): ảnh, mã, trạng thái duyệt, tình trạng hiển thị, chọn nhanh trạng thái phòng
// (FR-LIST-04), thống kê 7/30 ngày (FR-LIST-08), nút Sửa, menu thêm và dòng nhắc việc cần làm (bị từ chối, chờ duyệt, tự ẩn...).
export function RoomRow({ room, period, stats, leased, now, busy, onStatus, onConfirm, onDelete, menuItems }: RoomRowProps) {
  const { t } = useTranslation()
  const code = roomCodeOf(room)
  const shown = isShown(room)
  const boost = boostDaysLeft(room, now)
  const days = daysSinceConfirmed(room, now)
  const [dateError, setDateError] = useState(false)
  const range = availableFromRange(now)
  const openable = room.approvalStatus === 'Approved' && room.status !== 'Hidden'
  const cannotDelete = leased || room.status === 'Rented'

  function changeStatus(next: RoomStatus) {
    setDateError(false)
    const date = next === 'AvailableSoon' ? (isValidAvailableFrom(room.availableFrom, now) ? room.availableFrom : vnToday(SOON_DEFAULT_DAYS, now)) : null
    onStatus(room, next, date)
  }

  function changeDate(value: string) {
    if (!isValidAvailableFrom(value, now)) {
      setDateError(Boolean(value))
      return
    }
    setDateError(false)
    if (value !== room.availableFrom) onStatus(room, 'AvailableSoon', value)
  }

  const period7 = period === 7
  const p = stats ? (period7 ? stats.last7Days : stats.last30Days) : null
  const num = (n: number | undefined) => (n === undefined ? '–' : n.toLocaleString(currentLocale()))

  let note: { tone: 'noteWarn' | 'noteRej' | 'noteInfo'; text: string; action?: ReactNode } | null = null
  if (room.approvalStatus === 'Rejected') {
    const reasons = room.rejectionReasons.map(rejectionReasonLabel).join(', ')
    note = {
      tone: 'noteRej',
      text: [t('properties.note.rejected', { reasons: reasons || t('labels.rejectionReason.Other') }), room.rejectionNote].filter(Boolean).join(' '),
      action: (
        <Button to={paths.host.editListing(room.id)} variant="outline" size="sm">
          {t('properties.note.resubmit')}
        </Button>
      ),
    }
  } else if (room.approvalStatus === 'PendingReview') note = { tone: 'noteInfo', text: t('properties.note.pending', { date: formatDayMonth(room.submittedAt) }) }
  else if (room.approvalStatus === 'Suspended') note = { tone: 'noteRej', text: t('properties.note.suspended') }
  else if (isAutoHidden(room, now))
    note = {
      tone: 'noteWarn',
      text: t('properties.note.autoHidden', { count: days }),
      action: (
        <Button variant="dark" size="sm" iconLeft="check" disabled={busy} onClick={() => onConfirm(room)}>
          {t('properties.note.showAgain')}
        </Button>
      ),
    }
  else if (needsConfirmation(room, now))
    note = {
      tone: 'noteWarn',
      text: t('properties.note.stale', { count: days, max: LISTING_LIFECYCLE.autoHideAfterDays }),
      action: (
        <Button variant="dark" size="sm" iconLeft="check" disabled={busy} onClick={() => onConfirm(room)}>
          {t('properties.note.stillAvailable')}
        </Button>
      ),
    }

  return (
    <li className={styles.row} aria-busy={busy || undefined}>
      <div className={styles.main}>
        <span className={styles.photo}>
          {room.images[0] ? <Photo src={room.images[0].url} alt="" /> : <Icon name="photo" size={22} />}
        </span>

        <div className={styles.info}>
          <div className={styles.top}>
            <span className={styles.code}>{code}</span>
            <Badge tone={APPROVAL_TONE[room.approvalStatus]}>{approvalLabel(room.approvalStatus)}</Badge>
            {boost > 0 && <Badge tone="boost">{t('properties.row.boosted', { count: boost })}</Badge>}
          </div>
          <span className={styles.title}>{room.title}</span>
          <span className={styles.meta}>
            {t('properties.row.meta', { area: formatArea(room.areaM2), price: formatMillions(room.monthlyRent) })} ·{' '}
            <span className={shown ? styles.visOn : styles.visOff}>{shown ? t('properties.row.shown') : t('properties.row.notShown')}</span>
          </span>
        </div>

        <div className={styles.status}>
          <span className={leased ? `${styles.select} ${styles.locked}` : styles.select}>
            <select
              aria-label={t('properties.row.statusLabel', { code })}
              value={room.status}
              disabled={leased || busy}
              onChange={(e) => changeStatus(e.target.value as RoomStatus)}
            >
              {ROOM_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {roomStatusLabel(s)}
                </option>
              ))}
            </select>
            <Icon name="chevD" size={14} strokeWidth={2.4} className={styles.chev} />
          </span>
          {leased && <span className={styles.lock}>{t('properties.row.leased')}</span>}
          {room.status === 'AvailableSoon' && !leased && (
            <label className={styles.soon}>
              <span>{t('properties.row.availableFrom')}</span>
              <input
                key={room.availableFrom ?? ''}
                type="date"
                min={range.min}
                max={range.max}
                defaultValue={room.availableFrom ?? ''}
                disabled={busy}
                aria-invalid={dateError || undefined}
                onChange={(e) => changeDate(e.target.value)}
              />
              {dateError && <span className={styles.dateError}>{t('properties.row.dateRange', { days: LISTING_LIFECYCLE.availableSoonMaxDays })}</span>}
            </label>
          )}
        </div>

        <div
          className={styles.stats}
          aria-label={
            p
              ? t('properties.row.statsLabel', {
                  code,
                  days: period,
                  views: p.views,
                  reveals: p.phoneReveals,
                  saves: p.saves,
                  chats: p.chats,
                  appointments: p.appointments,
                })
              : undefined
          }
        >
          <span title={t('properties.row.views')}>
            <Icon name="eye" size={15} /> {num(p?.views)}
          </span>
          <span title={t('properties.row.saves')}>
            <Icon name="heart" size={15} /> {num(p?.saves)}
          </span>
          <span title={t('properties.row.chats')}>
            <Icon name="chat" size={15} /> {num(p?.chats)}
          </span>
          <span title={t('properties.row.appointments')}>
            <Icon name="cal" size={15} /> {num(p?.appointments)}
          </span>
        </div>

        <div className={styles.actions}>
          <Button to={paths.host.editListing(room.id)} variant="outline" size="sm">
            {t('properties.row.edit')}
          </Button>
          <RowMenu label={t('properties.row.more', { code })}>
            {(close) => (
              <>
                {menuItems?.(close)}
                {openable ? (
                  <Link to={paths.room(room.id)} role="menuitem" className={styles.menuItem} onClick={close}>
                    <Icon name="eye" size={16} /> {t('properties.row.viewAsStudent')}
                  </Link>
                ) : (
                  <span role="menuitem" aria-disabled="true" className={`${styles.menuItem} ${styles.menuOff}`}>
                    <Icon name="eye" size={16} /> {t('properties.row.viewAsStudentOff')}
                  </span>
                )}
                <button
                  type="button"
                  role="menuitem"
                  className={`${styles.menuItem} ${styles.menuDanger}`}
                  disabled={cannotDelete}
                  onClick={() => {
                    close()
                    onDelete(room)
                  }}
                >
                  <Icon name="trash" size={16} /> {cannotDelete ? t('properties.row.cannotDelete') : t('properties.row.delete')}
                </button>
              </>
            )}
          </RowMenu>
        </div>
      </div>

      {note && (
        <div className={`${styles.note} ${styles[note.tone]}`}>
          <span>{note.text}</span>
          {note.action}
        </div>
      )}
    </li>
  )
}

/** Nút "..." mở menu nhỏ; đóng khi bấm ra ngoài hoặc Esc (dùng lại cho hàng bản nháp) */
export function RowMenu({ label, children }: { label: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  return (
    <span ref={ref} className={styles.menuWrap}>
      <button type="button" className={styles.more} aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="more" size={18} />
      </button>
      {open && (
        <div className={`glass ${styles.menu}`} role="menu">
          {children(() => setOpen(false))}
        </div>
      )}
    </span>
  )
}

export function RoomRowSkeleton() {
  return (
    <li className={`${styles.row} ${styles.skeleton}`} aria-hidden="true">
      <div className={styles.main}>
        <span className={styles.photo} />
        <div className={styles.info}>
          <span className={styles.bone} style={{ width: '30%' }} />
          <span className={styles.bone} style={{ width: '70%' }} />
          <span className={styles.bone} style={{ width: '50%' }} />
        </div>
      </div>
    </li>
  )
}
