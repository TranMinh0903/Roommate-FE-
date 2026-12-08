import { useEffect, useState, type FormEvent } from 'react'
import { useAppNavigate } from '@/components/nav/useAppNavigate'
import { useTranslation } from 'react-i18next'
import { paths } from '@/routes'
import type { Campus, RoomType } from '@/types/room'
import { getCampuses, getFeaturedCampuses } from '@/api/catalog'
import { countRooms } from '@/api/rooms'
import { currentLocale } from '@/i18n'
import { useAsync } from '@/hooks/useAsync'
import { campusLabel, roomTypeLabel, ROOM_TYPES, schoolShort } from '@/lib/labels'
import { SEARCH_RADIUS_KM } from '@/lib/rules'
import { capitalize, travelModeLabel } from '@/lib/labels'
import { PRICE_PRESETS } from '@/features/search/searchState'
import { Button } from '@/components/ui/Button'
import { Photo } from '@/components/ui/Photo'
import { StableText } from '@/components/ui/StableText'
import { SiteHeader } from '@/components/layout/SiteHeader'
import styles from './Hero.module.css'

const AUTO_OPEN_MS = 3500

/** So khớp chữ người dùng gõ với tên trường, không phân biệt hoa thường, có dấu hay không */
function plain(text: string) {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/gi, 'd').toLowerCase().trim()
}

function findCampus(list: Campus[], text: string): Campus | undefined {
  const needle = plain(text)
  if (!needle) return undefined
  const exact = list.find((c) => plain(campusLabel(c)) === needle) ?? list.find((c) => plain(schoolShort(c)) === needle || plain(c.schoolName) === needle)
  if (exact) return exact
  // Gõ một phần tên ("FPT", "bach khoa"): chỉ khớp các cơ sở của đúng một trường thì lấy cơ sở đầu tiên của trường đó.
  // Khớp nhiều trường (ví dụ "đại học") hoặc không khớp trường nào thì để tìm theo từ khóa như cũ.
  if (needle.length < 2) return undefined
  const hits = list.filter((c) => plain(`${campusLabel(c)} ${c.schoolName}`).includes(needle))
  return new Set(hits.map((c) => c.schoolName)).size === 1 ? hits[0] : undefined
}

export function Hero() {
  const { t } = useTranslation()
  // Người dùng bật "giảm chuyển động" trong hệ điều hành thì bỏ qua hiệu ứng, mở sẵn.
  const [open, setOpen] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const navigate = useAppNavigate()

  // Mở cửa khi: người dùng bấm nút, cuộn trang, hoặc sau 3,5 giây.
  useEffect(() => {
    if (open) return
    const timer = window.setTimeout(() => setOpen(true), AUTO_OPEN_MS)
    const onScroll = () => window.scrollY > 40 && setOpen(true)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('scroll', onScroll)
    }
  }, [open])

  // ---- Ô tìm kiếm ----
  const [type, setType] = useState<RoomType>('BoardingRoom')
  const [campus, setCampus] = useState('')
  const [within, setWithin] = useState('km-2')
  const [price, setPrice] = useState('duoi-3')
  const campuses = useAsync(() => getCampuses(), [])

  // Số thật lấy từ backend (không ghi cứng): tổng số phòng đang cho thuê, và số phòng trong 2 km quanh trường đầu danh sách
  const total = useAsync(() => countRooms(), [])
  const near = useAsync(async () => {
    const first = (await getFeaturedCampuses())[0]
    return first ? { campus: schoolShort(first), count: await countRooms({ campusId: first.id, radiusKm: 2 }) } : null
  }, [])
  const schools = campuses.data ? new Set(campuses.data.map((c) => c.schoolName)).size : 0
  const n = (value: number) => value.toLocaleString(currentLocale())

  // Gõ tên (hoặc một phần tên) của đúng một trường thì lọc theo trường đó; gõ chữ khác thì tìm theo từ khóa
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const params = new URLSearchParams({ loai: type, gia: price })
    const text = campus.trim()
    const match = text ? findCampus(campuses.data ?? [], text) : undefined
    if (match) {
      params.set('truong', match.id)
      params.set('pham-vi', within)
    } else if (text) {
      params.set('q', text)
    }
    navigate(`${paths.search}?${params}`)
  }

  return (
    <section className={`${styles.hero} ${open ? styles.open : ''}`}>
      <div className={styles.photo}>
        <Photo src="/images/rooms/room-5.jpg" alt={t('landing.hero.photoAlt')} eager />
      </div>
      <div className={styles.shade} aria-hidden="true" />
      <span className={styles.caption}>{t('landing.hero.caption')}</span>

      <div className={styles.inside} inert={!open}>
        <div className={styles.insideInner}>
          <div className={`glass ${styles.pill}`}>
            <span className={styles.live} aria-hidden="true" />
            {near.data ? t('landing.hero.near', { count: near.data.count, n: n(near.data.count), campus: near.data.campus }) : t('landing.hero.nearLoading')}
          </div>
          <h2 className={styles.title}>{t('landing.hero.title')}</h2>
          <p className={styles.lead}>{t('landing.hero.lead')}</p>

          <form className={`glass ${styles.search}`} aria-label={t('landing.hero.searchLabel')} onSubmit={submit}>
            <div role="tablist" aria-label={t('search.more.roomType')} className={styles.tabs}>
              {ROOM_TYPES.map((rt) => (
                <button
                  key={rt}
                  type="button"
                  role="tab"
                  aria-selected={type === rt}
                  className={type === rt ? `${styles.tab} ${styles.tabOn}` : styles.tab}
                  onClick={() => setType(rt)}
                >
                  {roomTypeLabel(rt)}
                </button>
              ))}
            </div>
            <div className={styles.fields}>
              <label className={`${styles.field} ${styles.fieldWide}`}>
                <span className={styles.label}>{t('landing.hero.campus')}</span>
                <input
                  type="text"
                  list="hero-campuses"
                  placeholder={t('landing.hero.campusPlaceholder')}
                  value={campus}
                  onChange={(e) => setCampus(e.target.value)}
                />
                <datalist id="hero-campuses">
                  {campuses.data?.map((c) => <option key={c.id} value={campusLabel(c)} />)}
                </datalist>
              </label>
              <label className={`${styles.field} ${styles.fieldNarrow}`}>
                <span className={styles.label}>{t('landing.hero.distance')}</span>
                <select value={within} onChange={(e) => setWithin(e.target.value)}>
                  <optgroup label={t('search.filters.radiusGroup')}>
                    {SEARCH_RADIUS_KM.map((km) => (
                      <option key={km} value={`km-${km}`}>
                        {t('search.scope.radius', { km })}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label={t('search.filters.timeGroup')}>
                    {(
                      [
                        ['xe-may-10', 'motorbike', 10],
                        ['xe-may-15', 'motorbike', 15],
                        ['xe-dap-15', 'bike', 15],
                        ['di-bo-15', 'walk', 15],
                      ] as const
                    ).map(([value, mode, minutes]) => (
                      <option key={value} value={value}>
                        {t('landing.hero.maxMinutes', { mode: capitalize(travelModeLabel(mode)), count: minutes })}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </label>
              <label className={`${styles.field} ${styles.fieldNarrow}`}>
                <span className={styles.label}>{t('search.filters.price')}</span>
                <select value={price} onChange={(e) => setPrice(e.target.value)}>
                  {PRICE_PRESETS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {t(`search.options.price.${p.value}`)}
                    </option>
                  ))}
                </select>
              </label>
              <Button type="submit" size="lg" iconLeft="search" className={styles.submit}>
                <StableText text={(tt) => tt('search.query.submit')} />
              </Button>
            </div>
          </form>
        </div>
      </div>

      <div className={styles.wall} aria-hidden="true">
        <div className={styles.window}>
          <div className={styles.pane} />
          <div className={styles.pane} />
          <div className={styles.pane} />
          <div className={styles.pane} />
        </div>
        <div className={styles.sill} />
        <div className={styles.wallShade} />
      </div>

      <SiteHeader overlay />

      <div className={styles.intro} inert={open}>
        <h1 className={styles.introTitle}>
          {t('landing.hero.intro1')} <span className="grad-text">{t('landing.hero.intro2')}</span>
        </h1>
        <p className={styles.introLead}>
          {total.data !== undefined && schools > 0
            ? t('landing.hero.introLead', { count: total.data, rooms: n(total.data), schools })
            : t('landing.hero.introLeadLoading')}
        </p>
        <Button size="lg" iconRight="arrow" onClick={() => setOpen(true)}>
          {t('landing.hero.enter')}
        </Button>
      </div>
    </section>
  )
}
