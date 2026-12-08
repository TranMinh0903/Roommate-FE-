import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from '@/components/nav/AppLink'
import { useTranslation } from 'react-i18next'
import type { Campus, CampusTravel, RoomSummary, TravelMode } from '@/types/room'
import type { CostEstimate, Review, RoomDetail, RoomReviews } from '@/types/roomDetail'
import { paths } from '@/routes'
import { getCostEstimate, getRoomReviews, searchRooms } from '@/api/rooms'
import { useAsync } from '@/hooks/useAsync'
import { formatArea, formatDate, formatDistance, formatRating, formatVnd, initials } from '@/lib/format'
import { amenityLabel, campusLabel, capitalize, genderLabel, travelModeLabel, TRAVEL_MODES } from '@/lib/labels'
import { COST } from '@/lib/rules'
import { minutesBy } from '@/lib/travel'
import { Button } from '@/components/ui/Button'
import { Icon, type IconName } from '@/components/ui/Icon'
import { RoomCard, RoomCardSkeleton } from '@/components/room/RoomCard'
import { useSavedRooms } from '@/features/saved/useSavedRooms'
import { RoomMap } from './RoomMap'
import { depositText, feeUnit, joinedText, moveInText, waterUnit } from './roomText'
import styles from './RoomDetail.module.css'

function Section({ id, title, sub, action, className, children }: { id?: string; title: string; sub?: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section id={id} className={[`glass ${styles.section}`, className].filter(Boolean).join(' ')} aria-labelledby={id ? `${id}-title` : undefined}>
      <div className={styles.sectionHead}>
        <div>
          <h2 id={id ? `${id}-title` : undefined} className={styles.h2}>
            {title}
          </h2>
          {sub && <p className={styles.sectionSub}>{sub}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

// ---- Thông tin phòng ----

export function InfoSection({ room }: { room: RoomDetail }) {
  const { t } = useTranslation()
  const p = room.property
  const items: { icon: IconName; label: string; value: string }[] = [
    { icon: 'sliders', label: t('room.info.area'), value: `${formatArea(room.areaM2)} m²` },
    { icon: 'home', label: t('room.info.floor'), value: room.floor === null ? t('room.info.wholeHouse') : room.floor <= 1 ? t('room.info.ground') : String(room.floor) },
    { icon: 'users', label: t('room.info.max'), value: t('room.info.maxPeople', { count: room.maxOccupants }) },
    { icon: 'user', label: t('room.info.gender'), value: genderLabel(room.genderRestriction) },
    { icon: 'clock', label: t('room.info.curfew'), value: p.curfewTime ? t('room.info.curfewAt', { time: p.curfewTime }) : t('room.info.noCurfew') },
    { icon: 'shield', label: t('room.info.landlord'), value: p.sharedWithLandlord ? t('room.info.shared') : t('room.info.notShared') },
    { icon: 'heart', label: t('room.info.pets'), value: p.allowPets ? t('room.info.petsOk') : t('room.info.petsNo') },
    { icon: 'cal', label: t('room.info.moveIn'), value: moveInText(room) },
  ]
  return (
    <Section title={t('room.info.title')}>
      <dl className={styles.facts}>
        {items.map((item) => (
          <div key={item.label} className={styles.fact}>
            <span className={styles.factIcon}>
              <Icon name={item.icon} size={16} />
            </span>
            <dt>{item.label}</dt>
            <dd>{item.value}</dd>
          </div>
        ))}
      </dl>
    </Section>
  )
}

export function DescriptionSection({ room }: { room: RoomDetail }) {
  const { t } = useTranslation()
  return (
    <Section title={t('room.description')} sub={room.roomCode ? t('room.code', { code: room.roomCode }) : undefined}>
      {/* Chủ trọ viết, giữ nguyên xuống dòng; React tự chống chèn mã HTML */}
      <p className={styles.description}>{room.description}</p>
    </Section>
  )
}

// ---- Đi tới trường ----

export function TravelSection({ travel }: { travel: CampusTravel[] }) {
  const { t } = useTranslation()
  const [mode, setMode] = useState<TravelMode>('motorbike')
  const rows = [...travel].sort((a, b) => (minutesBy(a, mode) ?? Infinity) - (minutesBy(b, mode) ?? Infinity) || a.straightLineMeters - b.straightLineMeters)
  const max = Math.max(1, ...rows.map((r) => minutesBy(r, mode) ?? 0))

  return (
    <Section
      title={t('room.travel.title')}
      sub={t('room.travel.sub')}
      action={
        <div className={styles.seg} role="group" aria-label={t('room.travel.mode')}>
          {TRAVEL_MODES.map((m) => (
            <button key={m} type="button" aria-pressed={m === mode} className={m === mode ? styles.segOn : undefined} onClick={() => setMode(m)}>
              {capitalize(travelModeLabel(m))}
            </button>
          ))}
        </div>
      }
    >
      {rows.length === 0 ? (
        <p className={styles.muted}>{t('room.travel.none')}</p>
      ) : (
        <ul className={styles.travel}>
          {rows.slice(0, 6).map((row) => {
            const minutes = minutesBy(row, mode)
            return (
              <li key={row.campusId}>
                <span className={styles.travelIcon}>
                  <Icon name="cap" size={15} />
                </span>
                <span className={styles.travelName}>
                  <b>{campusLabel({ schoolName: row.schoolName, schoolShortName: row.schoolShortName, name: row.campusName })}</b>
                  <span> · {formatDistance(row.straightLineMeters)}</span>
                </span>
                <span className={styles.travelTime}>{minutes === null ? t('room.travel.pending') : t('room.travel.minutes', { count: minutes })}</span>
                <span className={styles.bar} aria-hidden="true">
                  <span style={{ width: `${minutes === null ? 0 : Math.max(6, (minutes / max) * 100)}%` }} />
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </Section>
  )
}

// ---- Vị trí ----

export function LocationSection({ room, campuses }: { room: RoomDetail; campuses: Campus[] | undefined }) {
  const { t } = useTranslation()
  const nearest = room.travelTimes[0]
  // Toạ độ trường lấy từ danh sách trường (thời gian đi chỉ có mã trường)
  const campus = useMemo(() => {
    const c = nearest && campuses?.find((x) => x.id === nearest.campusId)
    return c && nearest ? { ...nearest, latitude: c.latitude, longitude: c.longitude } : null
  }, [nearest, campuses])
  const travelLine =
    nearest && nearest.motorbikeMinutes !== null && nearest.walkMinutes !== null
      ? t('room.location.times', {
          motorbike: t('travel.minutes', { count: nearest.motorbikeMinutes, mode: travelModeLabel('motorbike') }),
          walk: t('travel.minutes', { count: nearest.walkMinutes, mode: travelModeLabel('walk') }),
        })
      : null
  return (
    <Section
      title={t('room.location.title')}
      sub={[room.property.addressLine, nearest && t('room.location.toCampus', { km: formatDistance(nearest.straightLineMeters), campus: campusLabel({ schoolName: nearest.schoolName, schoolShortName: nearest.schoolShortName, name: nearest.campusName }) })].filter(Boolean).join(' · ')}
    >
      <RoomMap latitude={room.property.latitude} longitude={room.property.longitude} campus={campus} />
      <p className={styles.muted}>
        {room.property.addressLine}, {room.property.wardName}, {room.property.provinceName}
        {travelLine && <> · {travelLine}</>}
      </p>
    </Section>
  )
}

// ---- Bảng giá ----

export function PriceSection({ room }: { room: RoomDetail }) {
  const { t } = useTranslation()
  const p = room.property
  const fee = (amount: number, unit: string) => (amount > 0 ? { value: formatVnd(amount), unit } : { value: t('room.price.free'), unit: '' })
  const rows = [
    { label: t('room.price.rent'), value: formatVnd(room.monthlyRent), unit: t('room.price.perMonth') },
    { label: t('room.price.deposit'), value: room.deposit > 0 ? formatVnd(room.deposit) : t('room.price.noDeposit'), unit: room.deposit > 0 ? depositText(room) : '' },
    { label: t('room.price.electricity'), value: formatVnd(p.electricityPrice), unit: t('room.price.perKwh') },
    { label: t('room.price.waterLabel'), value: formatVnd(p.waterPrice), unit: waterUnit(p.waterBillingType) },
    { label: t('room.price.internet'), ...fee(p.internetFee, feeUnit(p.internetBillingType)) },
    { label: t('room.price.trash'), ...fee(p.trashFee, feeUnit(p.trashBillingType)) },
    { label: t('room.price.parking'), ...fee(p.parkingFee, feeUnit(p.parkingBillingType)) },
  ]
  return (
    <Section title={t('room.price.title')}>
      <dl className={styles.priceTable}>
        {rows.map((row) => (
          <div key={row.label}>
            <dt>{row.label}</dt>
            <dd>
              <b>{row.value}</b>
              {row.unit && <span>{row.unit}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  )
}

// ---- Ước tính mỗi tháng (FR-SRCH-09) ----

/** Giá trị trễ một chút sau lần đổi cuối (kéo thanh trượt không gọi API liên tục) */
function useDebounced<T>(value: T, ms = 300): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), ms)
    return () => window.clearTimeout(timer)
  }, [value, ms])
  return debounced
}

export function CostSection({ room }: { room: RoomDetail }) {
  const { t } = useTranslation()
  const perM3 = room.property.waterBillingType === 'PerCubicMeter'
  const [people, setPeople] = useState(Math.min(2, room.maxOccupants))
  const [kwh, setKwh] = useState<number>(COST.defaultKwh)
  const [m3, setM3] = useState<number | null>(null)
  const query = useDebounced(`${people}|${kwh}|${m3 ?? ''}`)
  const estimate = useAsync(() => {
    const [o, k, w] = query.split('|')
    return getCostEstimate(room.id, { occupants: Number(o), electricityKwh: Number(k), waterM3: w ? Number(w) : undefined })
  }, [room.id, query])
  // Giữ kết quả cũ trong lúc tải kết quả mới để khối không nhảy
  const [last, setLast] = useState<CostEstimate | null>(null)
  if (estimate.data && estimate.data !== last) setLast(estimate.data)
  const data = estimate.data ?? last
  const line = (item: string) => data?.lines.find((l) => l.item === item)?.amount ?? 0

  return (
    <Section title={t('room.cost.title')} sub={t('room.cost.sub')}>
      <div className={styles.costInputs}>
        <Stepper label={t('room.cost.people')} value={people} min={1} max={room.maxOccupants} unit={(n) => t('room.info.maxPeople', { count: n })} onChange={setPeople} />
        {perM3 && (
          <Stepper
            label={t('room.cost.water')}
            value={m3 ?? COST.assumedWaterM3PerPerson * people}
            min={0}
            max={60}
            unit={(n) => `${n} m³`}
            onChange={setM3}
          />
        )}
        <label className={styles.rangeRow}>
          <span className={styles.rangeTop}>
            <span>{t('room.cost.electricity')}</span>
            <b>{kwh} kWh</b>
          </span>
          <input type="range" min={0} max={400} step={10} value={kwh} onChange={(e) => setKwh(Number(e.target.value))} className={styles.range} />
        </label>
      </div>
      <div className={`glass-cap ${styles.costResult}`} aria-live="polite" aria-busy={estimate.loading}>
        {estimate.error && !data ? (
          <p className={styles.muted}>{estimate.error.message}</p>
        ) : (
          <>
            <div className={styles.costTop}>
              <span>{t('room.cost.perPerson')}</span>
              <span>{data ? t('room.cost.total', { amount: formatVnd(data.total) }) : ' '}</span>
            </div>
            <span className={`grad-text ${styles.costBig}`}>{data ? formatVnd(data.perPerson) : '…'}</span>
            <dl className={styles.costLines}>
              {(
                [
                  ['rent', line('Rent')],
                  ['electricity', line('Electricity')],
                  ['water', line('Water')],
                  ['internetTrash', line('Internet') + line('Trash')],
                  ['parking', line('Parking')],
                ] as const
              ).map(([key, amount]) => (
                <div key={key}>
                  <dt>{t(`room.cost.lines.${key}`)}</dt>
                  <dd>{data ? formatVnd(amount) : '—'}</dd>
                </div>
              ))}
            </dl>
            {data?.waterAssumed && <p className={styles.small}>{t('room.cost.waterAssumed', { m3: COST.assumedWaterM3PerPerson })}</p>}
          </>
        )}
      </div>
    </Section>
  )
}

function Stepper({ label, value, min, max, unit, onChange }: { label: string; value: number; min: number; max: number; unit: (n: number) => string; onChange: (n: number) => void }) {
  const { t } = useTranslation()
  return (
    <div className={styles.stepperRow} role="group" aria-label={label}>
      <span>{label}</span>
      <span className={styles.stepper}>
        <button type="button" aria-label={t('room.cost.less')} disabled={value <= min} onClick={() => onChange(value - 1)}>
          −
        </button>
        <b aria-live="polite">{unit(value)}</b>
        <button type="button" aria-label={t('room.cost.more')} disabled={value >= max} onClick={() => onChange(value + 1)}>
          +
        </button>
      </span>
    </div>
  )
}

// ---- Tiện ích ----

const AMENITY_ICON: Partial<Record<string, IconName>> = {
  wifi: 'wifi',
  parking: 'home',
  security_camera: 'shield',
  fingerprint_lock: 'lock',
  water_heater: 'drop',
  air_conditioner: 'spark',
  bed: 'home',
}

export function AmenitiesSection({ room }: { room: RoomDetail }) {
  const { t } = useTranslation()
  return (
    <Section title={t('room.amenities.title')}>
      {room.amenities.length === 0 ? (
        <p className={styles.muted}>{t('room.amenities.none')}</p>
      ) : (
        <ul className={styles.amenities}>
          {room.amenities.map((a) => (
            <li key={a.id}>
              <Icon name={AMENITY_ICON[a.code] ?? 'check'} size={16} />
              {amenityLabel(a)}
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

// ---- Chủ trọ ----

/** onReport bỏ trống: không hiện nút báo cáo (chủ trọ xem tin của chính mình) */
export function LandlordSection({ room, onChat, onReport }: { room: RoomDetail; onChat?: () => void; onReport?: () => void }) {
  const { t } = useTranslation()
  const l = room.landlord
  return (
    <Section id="chu-tro" title={t('room.landlord.title')}>
      <div className={styles.landlord}>
        <span className={`${styles.avatar} ${styles.avatarBig}`}>{initials(l.fullName)}</span>
        <div className={styles.hostText}>
          <b>{l.fullName}</b>
          <span>
            {joinedText(l.joinedAt)} · {t('room.landlord.listings', { count: l.activeListings })} ·{' '}
            {room.property.sharedWithLandlord ? t('room.info.shared') : t('room.info.notShared')}
          </span>
          {l.ratingCount > 0 && <span className={styles.stars}>★ {t('room.landlord.rating', { rating: formatRating(l.ratingAverage), count: l.ratingCount })}</span>}
        </div>
      </div>
      {onChat && (
        <div className={styles.landlordActions}>
          <Button variant="outline" size="sm" iconLeft="chat" onClick={onChat}>
            {t('room.landlord.message')}
          </Button>
        </div>
      )}
      {onReport && (
        <button type="button" className={styles.reportLink} onClick={onReport}>
          <Icon name="info" size={14} /> {t('room.report.open')}
        </button>
      )}
    </Section>
  )
}

// ---- Đánh giá (FR-REV-02) ----

export function ReviewsSection({ roomId }: { roomId: string }) {
  const { t } = useTranslation()
  const first = useAsync(() => getRoomReviews(roomId, 1), [roomId])
  const [more, setMore] = useState<{ roomId: string; pages: RoomReviews[] }>({ roomId, pages: [] })
  const [loadingMore, setLoadingMore] = useState(false)
  // Lúc đầu hiện 6 đánh giá; bấm "Xem thêm" thì hiện hết trang đã tải, hết trang mới tải trang sau
  const [expanded, setExpanded] = useState<string | null>(null)
  const extra = more.roomId === roomId ? more.pages : []
  const summary = first.data?.summary
  const loaded: Review[] = [...(first.data?.reviews.items ?? []), ...extra.flatMap((p) => p.reviews.items)]
  const items = expanded === roomId ? loaded : loaded.slice(0, 6)
  const total = first.data?.reviews.totalCount ?? 0

  async function loadMore() {
    if (expanded !== roomId) {
      setExpanded(roomId)
      if (loaded.length > 6) return
    }
    if (loaded.length >= total) return
    setLoadingMore(true)
    try {
      const page = await getRoomReviews(roomId, 2 + extra.length)
      setMore({ roomId, pages: [...extra, page] })
    } finally {
      setLoadingMore(false)
    }
  }

  return (
    <section id="danh-gia" className={`glass ${styles.section} ${styles.reviews}`} aria-labelledby="danh-gia-title">
      <div className={styles.reviewHead}>
        <div className={styles.reviewScore}>
          <span className={styles.scoreBig}>{summary && summary.count > 0 ? formatRating(summary.average) : '–'}</span>
          <div>
            <h2 id="danh-gia-title" className={styles.h2}>
              {t('room.reviews.title')}
            </h2>
            {summary && summary.count > 0 && <Stars value={summary.average} />}
            <p className={styles.sectionSub}>{t('room.reviews.sub', { count: summary?.count ?? 0 })}</p>
          </div>
        </div>
        {summary && summary.count > 0 && (
          <dl className={styles.distribution}>
            {[5, 4, 3, 2, 1].map((star) => {
              const n = summary.distribution[String(star)] ?? 0
              return (
                <div key={star}>
                  <dt>{t('room.reviews.stars', { count: star })}</dt>
                  <span className={styles.distBar} aria-hidden="true">
                    <span style={{ width: `${(n / summary.count) * 100}%` }} />
                  </span>
                  <dd>{n}</dd>
                </div>
              )
            })}
          </dl>
        )}
      </div>

      {first.error ? (
        <p className={styles.muted}>
          {first.error.message}{' '}
          <button type="button" className={styles.reportLink} onClick={first.reload}>
            {t('common.retry')}
          </button>
        </p>
      ) : !first.data ? (
        <p className={styles.muted}>{t('common.loading')}</p>
      ) : items.length === 0 ? (
        <p className={styles.muted}>{t('room.reviews.empty')}</p>
      ) : (
        <>
          <ul className={styles.reviewList}>
            {items.map((r) => (
              <li key={r.id} className={styles.review}>
                <div className={styles.reviewWho}>
                  <span className={styles.avatar}>{initials(r.reviewer.fullName)}</span>
                  <div>
                    <b>{r.reviewer.fullName}</b>
                    <span className={styles.reviewMeta}>
                      <Stars value={r.rating} small /> {formatDate(r.createdAt)}
                    </span>
                  </div>
                </div>
                <p className={styles.reviewText}>{r.comment}</p>
                {r.landlordReply && (
                  <div className={styles.reply}>
                    <b>{t('room.reviews.reply')}</b>
                    <p>{r.landlordReply}</p>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {items.length < total && (
            <Button variant="glass" size="sm" className={styles.moreBtn} onClick={loadMore} disabled={loadingMore}>
              {loadingMore ? t('common.loading') : t('room.reviews.more', { count: total - items.length })}
            </Button>
          )}
        </>
      )}
    </section>
  )
}

function Stars({ value, small = false }: { value: number; small?: boolean }) {
  const { t } = useTranslation()
  const full = Math.round(value)
  return (
    <span className={small ? `${styles.starRow} ${styles.starSmall}` : styles.starRow} role="img" aria-label={t('room.reviews.starsLabel', { rating: formatRating(value) })}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= full ? styles.starOn : undefined} aria-hidden="true">
          ★
        </span>
      ))}
    </span>
  )
}

// ---- Phòng tương tự gần đây ----

export function SimilarRooms({ room }: { room: RoomDetail }) {
  const { t } = useTranslation()
  const saved = useSavedRooms()
  const d = 0.02
  const { latitude: lat, longitude: lng } = room.property
  const result = useAsync(() => searchRooms({ north: lat + d, south: lat - d, east: lng + d, west: lng - d, sort: 'newest' }), [room.id, lat, lng])
  // Gần giá nhất với phòng đang xem, bỏ chính nó
  const rooms: RoomSummary[] = (result.data?.items ?? [])
    .filter((r) => r.id !== room.id)
    .sort((a, b) => Math.abs(a.monthlyRent - room.monthlyRent) - Math.abs(b.monthlyRent - room.monthlyRent))
    .slice(0, 4)
  if (result.data && rooms.length === 0) return null
  const searchLink = `${paths.search}?vung=${[lat + d, lat - d, lng + d, lng - d].map((n) => n.toFixed(5)).join(',')}`
  return (
    <section className={styles.similar} aria-labelledby="similar-title">
      <div className={styles.similarHead}>
        <h2 id="similar-title" className={styles.h2}>
          {t('room.similar.title')}
        </h2>
        <Link to={searchLink} className={styles.seeAll}>
          {t('room.similar.all')} <Icon name="arrow" size={15} />
        </Link>
      </div>
      <div className={styles.similarGrid}>
        {!result.data
          ? Array.from({ length: 4 }, (_, i) => <RoomCardSkeleton key={i} />)
          : rooms.map((r) => <RoomCard key={r.id} room={r} saved={saved.isSaved(r.id)} onToggleSave={() => saved.toggle(r.id)} />)}
      </div>
    </section>
  )
}

