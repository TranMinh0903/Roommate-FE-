import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { paths } from '@/routes'
import type { Campus, RoomType } from '@/types/room'
import { getCampuses } from '@/api/catalog'
import { useAsync } from '@/hooks/useAsync'
import { campusLabel, ROOM_TYPE_LABEL, ROOM_TYPES, schoolShort } from '@/lib/labels'
import { SEARCH_RADIUS_KM } from '@/lib/rules'
import { PRICE_PRESETS } from '@/features/search/searchState'
import { Button } from '@/components/ui/Button'
import { Photo } from '@/components/ui/Photo'
import { SiteHeader } from '@/components/layout/SiteHeader'
import styles from './Hero.module.css'

const AUTO_OPEN_MS = 3500

/** So khớp chữ người dùng gõ với tên trường, không phân biệt hoa thường, có dấu hay không */
function plain(text: string) {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/gi, 'd').toLowerCase().trim()
}

function findCampus(list: Campus[], text: string): Campus | undefined {
  const needle = plain(text)
  return list.find((c) => plain(campusLabel(c)) === needle) ?? list.find((c) => plain(schoolShort(c)) === needle || plain(c.schoolName) === needle)
}

export function Hero() {
  // Người dùng bật "giảm chuyển động" trong hệ điều hành thì bỏ qua hiệu ứng, mở sẵn.
  const [open, setOpen] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const navigate = useNavigate()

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

  // Gõ đúng tên một trường trong danh sách gợi ý thì lọc theo trường đó; gõ chữ khác thì tìm theo từ khóa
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
        <Photo src="/images/rooms/room-5.jpg" alt="Ảnh minh họa phòng ở ghép giường tầng" eager />
      </div>
      <div className={styles.shade} aria-hidden="true" />
      <span className={styles.caption}>Ảnh minh họa</span>

      <div className={styles.inside} inert={!open}>
        <div className={styles.insideInner}>
          <div className={`glass ${styles.pill}`}>
            <span className={styles.live} aria-hidden="true" />
            38 phòng mới quanh ĐH FPT tuần này
          </div>
          <h2 className={styles.title}>Tìm trọ gần trường mà không bị hớ</h2>
          <p className={styles.lead}>Phòng nào cũng ghi rõ cách cổng trường bao xa và tiền điện nước ước tính mỗi tháng.</p>

          <form className={`glass ${styles.search}`} aria-label="Tìm phòng" onSubmit={submit}>
            <div role="tablist" aria-label="Loại hình" className={styles.tabs}>
              {ROOM_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={type === t}
                  className={type === t ? `${styles.tab} ${styles.tabOn}` : styles.tab}
                  onClick={() => setType(t)}
                >
                  {ROOM_TYPE_LABEL[t]}
                </button>
              ))}
            </div>
            <div className={styles.fields}>
              <label className={`${styles.field} ${styles.fieldWide}`}>
                <span className={styles.label}>Trường hoặc khu vực</span>
                <input
                  type="text"
                  list="hero-campuses"
                  placeholder="Ví dụ: ĐH FPT"
                  value={campus}
                  onChange={(e) => setCampus(e.target.value)}
                />
                <datalist id="hero-campuses">
                  {campuses.data?.map((c) => <option key={c.id} value={campusLabel(c)} />)}
                </datalist>
              </label>
              <label className={`${styles.field} ${styles.fieldNarrow}`}>
                <span className={styles.label}>Cách trường</span>
                <select value={within} onChange={(e) => setWithin(e.target.value)}>
                  <optgroup label="Bán kính">
                    {SEARCH_RADIUS_KM.map((km) => (
                      <option key={km} value={`km-${km}`}>
                        Trong {km} km
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Thời gian đi (ước tính)">
                    <option value="xe-may-10">Xe máy tối đa 10 phút</option>
                    <option value="xe-may-15">Xe máy tối đa 15 phút</option>
                    <option value="xe-dap-15">Xe đạp tối đa 15 phút</option>
                    <option value="di-bo-15">Đi bộ tối đa 15 phút</option>
                  </optgroup>
                </select>
              </label>
              <label className={`${styles.field} ${styles.fieldNarrow}`}>
                <span className={styles.label}>Mức giá</span>
                <select value={price} onChange={(e) => setPrice(e.target.value)}>
                  {PRICE_PRESETS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>
              <Button type="submit" size="lg" iconLeft="search" className={styles.submit}>
                Tìm phòng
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
          Bước vào <span className="grad-text">phòng mới</span>
        </h1>
        <p className={styles.introLead}>1.240 phòng quanh 6 trường đại học ở TP.HCM, cập nhật hằng ngày.</p>
        <Button size="lg" iconRight="arrow" onClick={() => setOpen(true)}>
          Bước vào
        </Button>
      </div>
    </section>
  )
}
