import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { LandlordProperty, LandlordRoom, RoomStats } from '@/types/listing'
import type { RoomStatus } from '@/types/room'
import { getLandlordAppointments } from '@/api/appointments'
import { ApiError } from '@/api/client'
import { confirmRoomAvailable, deleteRoom, getMyRooms, getProperties, getRoomStats, updateRoomStatus } from '@/api/listings'
import { getLandlordTenancies } from '@/api/tenancies'
import { useUser } from '@/auth/session'
import { useAsync } from '@/hooks/useAsync'
import { displayStatus } from '@/lib/appointments'
import { formatDayMonth } from '@/lib/format'
import { roomStatusLabel } from '@/lib/labels'
import { isAutoHidden, isShown } from '@/lib/listing'
import { currentLocale } from '@/i18n'
import { paths } from '@/routes'
import { PageShell } from '@/components/layout/PageShell'
import { Link } from '@/components/nav/AppLink'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Icon } from '@/components/ui/Icon'
import { Pill, Segmented } from '@/components/ui/Pill'
import { toast } from '@/components/ui/toast'
import { AccountNav } from '@/features/account/AccountNav'
import { DraftRow } from '@/features/listing/DraftRow'
import { removeDraft, saveDraft, useDrafts, type ListingDraft } from '@/features/listing/drafts'
import { copyRoomDraft } from '@/features/listing/roomDraft'
import { PropertyDialog } from './PropertyDialog'
import { RoomRow, RoomRowSkeleton } from './RoomRow'
import { UpcomingViewings } from './UpcomingViewings'
import { feeSummary, FILTER_SLUG, FILTERS, fullAddress, inFilter, needsAction, roomCodeOf, type RoomFilter } from './roomInfo'
import styles from './PropertiesPage.module.css'
import rowStyles from './RoomRow.module.css'

// Dãy trọ của tôi (FR-LIST-01, FR-LIST-04 đến FR-LIST-06, FR-LIST-08; thiết kế QuanLyPhong).
// Cột trái: các dãy trọ (thanh tỉ lệ đã cho thuê), Thêm dãy trọ, Lịch xem sắp tới. Bên phải: dãy đang chọn với bảng giá chung,
// bốn ô số liệu, chip lọc theo trạng thái, chọn 7/30 ngày, danh sách phòng (đổi nhanh trạng thái, xác nhận còn trống, xóa).
// Dãy đang chọn, chip lọc và khoảng thống kê nằm trên URL (?day=<id>&loc=cho-duyet&ky=30).

const PROPERTY_PARAM = 'day'
const FILTER_PARAM = 'loc'
const PERIOD_PARAM = 'ky'

type Period = 7 | 30

function parseFilter(slug: string | null): RoomFilter {
  return FILTERS.find((f) => f !== 'all' && FILTER_SLUG[f] === slug) ?? 'all'
}

/** Bản nào cập nhật sau thì dùng bản đó (danh sách tải lại có thể mới hơn bản vừa sửa ở trang này) */
function newer<T extends { updatedAt: string }>(loaded: T, mine: T | undefined): T {
  return mine && Date.parse(mine.updatedAt) >= Date.parse(loaded.updatedAt) ? mine : loaded
}

export default function PropertiesPage() {
  const { t } = useTranslation()
  const user = useUser()!
  const [params, setParams] = useSearchParams()
  const properties = useAsync(() => getProperties(), [user.id], 'landlordProperties')
  const roomList = useAsync(() => getMyRooms(), [user.id], 'landlordRooms')
  const tenancies = useAsync(() => getLandlordTenancies(), [user.id], 'landlordTenancies')
  const appointments = useAsync(() => getLandlordAppointments(), [user.id], 'landlordAppointments')

  // Thay đổi vừa làm ở trang này: hiện ngay, không chờ tải lại (null là đã xóa)
  const [propertyChanges, setPropertyChanges] = useState<Record<string, LandlordProperty | null>>({})
  const [roomChanges, setRoomChanges] = useState<Record<string, LandlordRoom | null>>({})
  const [busyRoom, setBusyRoom] = useState<string | null>(null)
  const [propertyDialog, setPropertyDialog] = useState<LandlordProperty | 'new' | null>(null)
  const [deleting, setDeleting] = useState<LandlordRoom | null>(null)
  const [deletingDraft, setDeletingDraft] = useState<ListingDraft | null>(null)
  // Bản nháp lưu ở trình duyệt (Đăng phòng, Nhân bản phòng): hiện như phòng "Nháp" trong dãy của nó
  const drafts = useDrafts(user.id)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())

  const title = t('properties.title')
  useEffect(() => {
    document.title = `${title} · RoomMate`
  }, [title])

  // Mốc "bây giờ" cập nhật mỗi phút (số ngày chưa xác nhận, lịch xem sắp tới)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  // Quay lại tab (có thể vừa đăng phòng, có lịch mới): tải lại
  const { reload: reloadRooms } = roomList
  const { reload: reloadAppointments } = appointments
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      setNow(Date.now())
      reloadRooms()
      reloadAppointments()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [reloadRooms, reloadAppointments])

  const allProperties = useMemo(() => {
    const loaded = (properties.data ?? []).flatMap((p) => {
      const mine = propertyChanges[p.id]
      if (mine === null) return []
      return [mine ? newer(p, mine) : p]
    })
    const added = Object.values(propertyChanges).filter((p): p is LandlordProperty => p !== null && !loaded.some((x) => x.id === p.id))
    return [...added, ...loaded]
  }, [properties.data, propertyChanges])

  const allRooms = useMemo(() => {
    const loaded = (roomList.data ?? []).flatMap((r) => {
      const mine = roomChanges[r.id]
      if (mine === null || propertyChanges[r.propertyId] === null) return []
      return [mine ? newer(r, mine) : r]
    })
    return loaded
  }, [roomList.data, roomChanges, propertyChanges])

  const leased = useMemo(() => new Set((tenancies.data ?? []).flatMap((g) => g.tenancies.map((x) => x.roomId))), [tenancies.data])

  const wanted = params.get(PROPERTY_PARAM)
  const current = allProperties.find((p) => p.id === wanted) ?? allProperties[0] ?? null
  const filter = parseFilter(params.get(FILTER_PARAM))
  const period: Period = params.get(PERIOD_PARAM) === '30' ? 30 : 7

  const rooms = current ? allRooms.filter((r) => r.propertyId === current.id) : []
  const shownRooms = rooms.filter((r) => inFilter(r, filter))
  const roomDrafts = current ? drafts.filter((d) => d.propertyId === current.id) : []
  // Bản nháp chưa có dãy (đang khai báo dãy mới) hoặc dãy đã xóa: hiện riêng ở cột trái để không bị quên
  const orphanDrafts = drafts.filter((d) => !d.propertyId || !allProperties.some((p) => p.id === d.propertyId))
  // Bản nháp thuộc nhóm Tất cả và Cần sửa (thiết kế QuanLyPhong)
  const shownDrafts = filter === 'all' || filter === 'fix' ? roomDrafts : []
  const roomIds = rooms.map((r) => r.id).join(',')

  // Thống kê từng phòng của dãy đang xem (GET /rooms/{id}/stats, gọi song song); phòng lỗi thì hiện "–"
  const stats = useAsync(
    async () => {
      const ids = roomIds ? roomIds.split(',') : []
      const list = await Promise.all(ids.map((id) => getRoomStats(id).catch(() => null)))
      return Object.fromEntries(ids.map((id, i) => [id, list[i]])) as Record<string, RoomStats | null>
    },
    [roomIds],
    'landlordRoomStats',
  )

  function update(next: Record<string, string | null>) {
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev)
        for (const [key, value] of Object.entries(next)) {
          if (value) p.set(key, value)
          else p.delete(key)
        }
        return p
      },
      { replace: true },
    )
  }

  const pickProperty = (id: string) => update({ [PROPERTY_PARAM]: id, [FILTER_PARAM]: null })

  function applyRoom(room: LandlordRoom) {
    setRoomChanges((prev) => ({ ...prev, [room.id]: room }))
  }

  async function changeStatus(room: LandlordRoom, status: RoomStatus, availableFrom: string | null) {
    setBusyRoom(room.id)
    try {
      applyRoom(await updateRoomStatus(room.id, status, availableFrom))
      const code = roomCodeOf(room)
      toast(
        status === 'AvailableSoon' && availableFrom
          ? t('properties.toast.soon', { code, date: formatDayMonth(availableFrom) })
          : t('properties.toast.status', { code, status: roomStatusLabel(status) }),
        { tone: 'success' },
      )
    } catch (error) {
      toast(error instanceof ApiError && error.code === 'ACTIVE_TENANCY' ? t('properties.toast.leased') : error instanceof Error ? error.message : String(error), {
        tone: 'error',
      })
      if (error instanceof ApiError && error.code === 'ACTIVE_TENANCY') tenancies.reload()
      if (error instanceof ApiError && error.code === 'ROOM_NOT_FOUND') roomList.reload()
    } finally {
      setBusyRoom(null)
    }
  }

  async function confirm(room: LandlordRoom) {
    setBusyRoom(room.id)
    const wasHidden = isAutoHidden(room, now)
    try {
      applyRoom(await confirmRoomAvailable(room.id))
      toast(wasHidden ? t('properties.toast.shownAgain', { code: roomCodeOf(room) }) : t('properties.toast.confirmed', { code: roomCodeOf(room) }), { tone: 'success' })
    } catch (error) {
      toast(error instanceof ApiError && error.code === 'ACTIVE_TENANCY' ? t('properties.toast.leased') : error instanceof Error ? error.message : String(error), {
        tone: 'error',
      })
    } finally {
      setBusyRoom(null)
    }
  }

  async function removeRoom() {
    if (!deleting) return
    setDeleteBusy(true)
    setDeleteError(null)
    try {
      await deleteRoom(deleting.id)
      setRoomChanges((prev) => ({ ...prev, [deleting.id]: null }))
      toast(t('properties.toast.deleted', { code: roomCodeOf(deleting) }), { tone: 'success' })
      setDeleting(null)
    } catch (error) {
      setDeleteError(error instanceof ApiError && error.code === 'ACTIVE_TENANCY' ? t('properties.toast.leasedDelete') : error instanceof Error ? error.message : String(error))
      if (error instanceof ApiError && error.code === 'ACTIVE_TENANCY') tenancies.reload()
    } finally {
      setDeleteBusy(false)
    }
  }

  /** FR-LIST-07: nhân bản phòng thành bản nháp mới cùng dãy trên máy này (không chép ảnh) */
  function duplicate(room: LandlordRoom) {
    const at = new Date().toISOString()
    const code = roomCodeOf(room)
    const draft: ListingDraft = {
      id: crypto.randomUUID(),
      propertyId: room.propertyId,
      newProperty: null,
      room: copyRoomDraft(room),
      step: 2,
      seen: 4,
      copiedFrom: code,
      createdAt: at,
      savedAt: at,
    }
    if (!saveDraft(user.id, draft)) {
      toast(t('listing.draftFailed'), { tone: 'error' })
      return
    }
    update({ [FILTER_PARAM]: null })
    toast(t('properties.toast.duplicated', { code: draft.room.roomCode || code, from: code }), { tone: 'success' })
  }

  function savedProperty(property: LandlordProperty, created: boolean) {
    setPropertyChanges((prev) => ({ ...prev, [property.id]: property }))
    setPropertyDialog(null)
    if (created) {
      pickProperty(property.id)
      toast(t('properties.toast.created', { name: property.name }), { tone: 'success' })
    } else {
      toast(t('properties.toast.saved', { name: property.name }), { tone: 'success' })
      // Đổi địa chỉ có thể đưa phòng đã duyệt về Chờ duyệt (BR-11): tải lại danh sách phòng
      roomList.reload()
    }
  }

  function deletedProperty(property: LandlordProperty) {
    setPropertyChanges((prev) => ({ ...prev, [property.id]: null }))
    setPropertyDialog(null)
    update({ [PROPERTY_PARAM]: null, [FILTER_PARAM]: null })
    toast(t('properties.toast.propertyDeleted', { name: property.name }), { tone: 'success' })
  }

  // ---- Số liệu của dãy đang xem ----
  const periodOf = (s: RoomStats | null | undefined) => (s ? (period === 7 ? s.last7Days : s.last30Days) : null)
  const statList = rooms.map((r) => periodOf(stats.data?.[r.id]))
  const sum = (key: 'views' | 'saves' | 'chats') => (stats.data ? statList.reduce((n, s) => n + (s?.[key] ?? 0), 0) : null)
  const roomSet = new Set(rooms.map((r) => r.id))
  const pendingViewings = (appointments.data ?? []).filter((a) => roomSet.has(a.roomId) && displayStatus(a, now) === 'Pending').length
  const rejected = rooms.filter((r) => needsAction(r, now) === 'rejected').length
  const toConfirm = rooms.filter((r) => needsAction(r, now) === 'confirm').length
  const todo = rejected + roomDrafts.length + toConfirm
  const todoParts = [
    rejected && t('properties.kpi.rejected', { count: rejected }),
    roomDrafts.length && t('properties.kpi.drafts', { count: roomDrafts.length }),
    toConfirm && t('properties.kpi.toConfirm', { count: toConfirm }),
  ].filter(Boolean)
  const number = (n: number | null) => (n === null ? '–' : n.toLocaleString(currentLocale()))

  const loadError = properties.error ?? roomList.error
  const loading = !properties.data || !roomList.data

  let main
  if (loadError)
    main = (
      <div className={styles.state} role="alert">
        <strong>{loadError.message}</strong>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            properties.reload()
            roomList.reload()
          }}
        >
          {t('common.retry')}
        </Button>
      </div>
    )
  else if (loading)
    main = (
      <ul className={styles.rows} aria-busy="true">
        {Array.from({ length: 4 }, (_, i) => (
          <RoomRowSkeleton key={i} />
        ))}
      </ul>
    )
  else if (!current)
    main = (
      <div className={styles.state}>
        <span className={styles.stateIcon}>
          <Icon name="home" size={24} />
        </span>
        <strong>{t('properties.empty.title')}</strong>
        <span>{t('properties.empty.text')}</span>
        <Button iconLeft="plus" onClick={() => setPropertyDialog('new')}>
          {t('properties.addProperty')}
        </Button>
      </div>
    )
  else
    main = (
      <>
        <header className={styles.head}>
          <div className={styles.headText}>
            <h1 id="property-title" className={styles.title}>
              {current.name}
            </h1>
            <span className={styles.address}>
              <Icon name="pin" size={15} /> {fullAddress(current)}
            </span>
            <span className={styles.fees}>{feeSummary(current, t)}</span>
          </div>
          <div className={styles.headActions}>
            <Button variant="outline" onClick={() => setPropertyDialog(current)}>
              {t('properties.editProperty')}
            </Button>
            <Button to={paths.host.newListingIn(current.id)} iconLeft="plus">
              {t('properties.addRoom')}
            </Button>
          </div>
        </header>

        <div className={styles.kpis}>
          <div className={styles.kpi}>
            <span className={styles.kLabel}>{t('properties.kpi.shown')}</span>
            <span className={styles.kValue}>
              {rooms.filter(isShown).length}
              <span className={styles.kOf}>{t('properties.kpi.ofRooms', { count: rooms.length })}</span>
            </span>
            <span className={styles.kSub}>{t('properties.kpi.shownSub')}</span>
          </div>
          <div className={styles.kpi}>
            <span className={styles.kLabel}>{t('properties.kpi.views', { days: period })}</span>
            <span className={styles.kValue}>{number(sum('views'))}</span>
            <span className={styles.kSub}>{t('properties.kpi.viewsSub', { saves: number(sum('saves')), chats: number(sum('chats')) })}</span>
          </div>
          <Link to={paths.host.viewings} className={`${styles.kpi} ${styles.kpiLink}`}>
            <span className={styles.kLabel}>{t('properties.kpi.pendingViewings')}</span>
            <span className={styles.kValue}>{appointments.data ? pendingViewings : '–'}</span>
            <span className={styles.kSub}>
              {pendingViewings ? t('properties.kpi.openViewings') : t('properties.kpi.noViewings')} <Icon name="arrow" size={14} />
            </span>
          </Link>
          <div className={todo ? `${styles.kpi} ${styles.kpiWarn}` : styles.kpi}>
            <span className={styles.kLabel}>{t('properties.kpi.todo')}</span>
            <span className={styles.kValue}>{todo}</span>
            <span className={styles.kSub}>{todo ? todoParts.join(' · ') : t('properties.kpi.nothing')}</span>
          </div>
        </div>

        <div className={styles.tools}>
          <div className={styles.chips} role="group" aria-label={t('properties.filters.label')}>
            {FILTERS.map((f) => (
              <Pill key={f} on={f === filter} className={styles.chip} onClick={() => update({ [FILTER_PARAM]: FILTER_SLUG[f] || null })}>
                {t(`properties.filters.${f}`)}
                <span className={styles.count}>{rooms.filter((r) => inFilter(r, f)).length + (f === 'all' || f === 'fix' ? roomDrafts.length : 0)}</span>
              </Pill>
            ))}
          </div>
          <Segmented
            label={t('properties.period.label')}
            value={String(period) as '7' | '30'}
            options={[
              { value: '7', label: t('properties.period.days', { count: 7 }) },
              { value: '30', label: t('properties.period.days', { count: 30 }) },
            ]}
            onChange={(v) => update({ [PERIOD_PARAM]: v === '30' ? '30' : null })}
          />
        </div>

        <div className={styles.thead} aria-hidden="true">
          <span>{t('properties.columns.room')}</span>
          <span>{t('properties.columns.status')}</span>
          <span>{t('properties.period.days', { count: period })}</span>
          <span />
        </div>
        {shownRooms.length || shownDrafts.length ? (
          <ul className={styles.rows}>
            {shownDrafts.map((d) => (
              <DraftRow key={d.id} draft={d} onDelete={setDeletingDraft} />
            ))}
            {shownRooms.map((room) => (
              <RoomRow
                key={room.id}
                room={room}
                period={period}
                stats={stats.data ? stats.data[room.id] : stats.error ? null : undefined}
                leased={leased.has(room.id)}
                now={now}
                busy={busyRoom === room.id}
                onStatus={changeStatus}
                onConfirm={confirm}
                onDelete={(r) => {
                  setDeleteError(null)
                  setDeleting(r)
                }}
                menuItems={(close) => (
                  <button
                    type="button"
                    role="menuitem"
                    className={rowStyles.menuItem}
                    onClick={() => {
                      close()
                      duplicate(room)
                    }}
                  >
                    <Icon name="plus" size={16} /> {t('properties.row.duplicate')}
                  </button>
                )}
              />
            ))}
          </ul>
        ) : (
          <div className={styles.state}>
            {rooms.length || roomDrafts.length ? (
              <span>{t('properties.noneInFilter')}</span>
            ) : (
              <>
                <span>{t('properties.noRooms')}</span>
                <Button to={paths.host.newListingIn(current.id)} iconLeft="plus" variant="outline" size="sm">
                  {t('properties.addRoom')}
                </Button>
              </>
            )}
          </div>
        )}
      </>
    )

  return (
    <PageShell>
      <div className={`container ${styles.page}`}>
        <AccountNav />

        <div className={styles.grid}>
          <aside className={`glass ${styles.side}`} aria-labelledby="properties-list-title">
            <div className={styles.sideHead}>
              <h2 id="properties-list-title">{title}</h2>
              <span>{properties.data ? t('properties.count', { count: allProperties.length }) : ''}</span>
            </div>
            <ul className={styles.blist}>
              {allProperties.map((p) => {
                const list = allRooms.filter((r) => r.propertyId === p.id)
                const rented = list.filter((r) => r.status === 'Rented').length
                const on = p.id === current?.id
                return (
                  <li key={p.id}>
                    <button type="button" className={on ? `${styles.bcard} ${styles.bOn}` : styles.bcard} aria-current={on || undefined} onClick={() => pickProperty(p.id)}>
                      <span className={styles.bName}>{p.name}</span>
                      <span className={styles.bAddr}>{[p.addressLine, p.wardName].filter(Boolean).join(', ')}</span>
                      <span className={styles.bBar} aria-hidden="true">
                        <span style={{ width: `${list.length ? Math.round((rented / list.length) * 100) : 0}%` }} />
                      </span>
                      <span className={styles.bMeta}>
                        <span>{t('properties.card.rooms', { count: list.length })}</span>
                        <span>{t('properties.card.rented', { count: rented })}</span>
                        <span>{t('properties.card.shown', { count: list.filter(isShown).length })}</span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
            <Button variant="outline" iconLeft="plus" className={styles.addProperty} onClick={() => setPropertyDialog('new')}>
              {t('properties.addProperty')}
            </Button>
            {properties.data && orphanDrafts.length > 0 && (
              <div className={styles.orphans}>
                <h3>{t('properties.draft.orphans', { count: orphanDrafts.length })}</h3>
                <ul>
                  {orphanDrafts.map((d) => (
                    <li key={d.id}>
                      <span>{d.room.title.trim() || d.newProperty?.name.trim() || t('properties.draft.noTitle')}</span>
                      <Link to={`${paths.host.newListing}?nhap=${d.id}`}>{t('properties.draft.continue')}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <UpcomingViewings appointments={appointments.data} rooms={allRooms} now={now} error={Boolean(appointments.error)} />
          </aside>

          <section className={`glass ${styles.main}`} aria-labelledby={current ? 'property-title' : undefined} aria-label={current ? undefined : title}>
            {main}
          </section>
        </div>
      </div>

      {propertyDialog && (
        <PropertyDialog
          key={propertyDialog === 'new' ? 'new' : propertyDialog.id}
          target={propertyDialog}
          approvedCount={propertyDialog === 'new' ? 0 : allRooms.filter((r) => r.propertyId === propertyDialog.id && r.approvalStatus === 'Approved').length}
          onClose={() => setPropertyDialog(null)}
          onSaved={savedProperty}
          onDeleted={deletedProperty}
        />
      )}

      <Dialog
        open={deleting !== null}
        onClose={() => !deleteBusy && setDeleting(null)}
        title={deleting ? t('properties.deleteRoom.title', { code: roomCodeOf(deleting) }) : ''}
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleting(null)} disabled={deleteBusy}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" iconLeft="trash" loading={deleteBusy} onClick={removeRoom}>
              {t('properties.deleteRoom.confirm')}
            </Button>
          </>
        }
      >
        {deleting && <p className={styles.dialogText}>{t('properties.deleteRoom.text', { title: deleting.title })}</p>}
        {deleteError && (
          <p className={styles.formError} role="alert">
            {deleteError}
          </p>
        )}
      </Dialog>

      <Dialog
        open={deletingDraft !== null}
        onClose={() => setDeletingDraft(null)}
        title={t('properties.draft.deleteTitle', { code: deletingDraft?.room.roomCode.trim() || t('listing.thisRoom') })}
        footer={
          <>
            <Button variant="outline" onClick={() => setDeletingDraft(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              iconLeft="trash"
              onClick={() => {
                if (deletingDraft) removeDraft(user.id, deletingDraft.id)
                setDeletingDraft(null)
                toast(t('properties.draft.deleted'), { tone: 'success' })
              }}
            >
              {t('properties.draft.delete')}
            </Button>
          </>
        }
      >
        <p className={styles.dialogText}>{t('properties.draft.deleteText')}</p>
      </Dialog>
    </PageShell>
  )
}
