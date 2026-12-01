import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { paths } from '@/routes'
import { Button } from '@/components/ui/Button'
import { Brand } from './Brand'
import styles from './SiteHeader.module.css'

const MAP_QUERY = 'che-do=ban-do'

const LINKS = [
  { to: paths.search, label: 'Tìm phòng' },
  { to: `${paths.search}?${MAP_QUERY}`, label: 'Bản đồ' },
  { to: '/o-ghep', label: 'Tìm bạn ở ghép' },
  { to: paths.login, label: 'Dành cho chủ trọ' },
]

type SiteHeaderProps = {
  /** Đặt nổi trên ảnh đầu trang (trang chủ). Mặc định nằm trong luồng trang. */
  overlay?: boolean
  /** Rộng 1392px và không có lề trên, cho các màn dạng ứng dụng (Tìm kiếm) */
  wide?: boolean
}

export function SiteHeader({ overlay = false, wide = false }: SiteHeaderProps) {
  // Chưa có bản tiếng Anh, nút chỉ đổi trạng thái để giữ chỗ trên giao diện.
  const [lang, setLang] = useState<'vi' | 'en'>('vi')
  const location = useLocation()

  // NavLink chỉ so đường dẫn, nên "Tìm phòng" và "Bản đồ" (cùng /tim-phong) sẽ cùng sáng. Tự so cả phần ?che-do
  function isActive(to: string) {
    const [path, query] = to.split('?')
    if (location.pathname !== path) return false
    const onMap = new URLSearchParams(location.search).get('che-do') === 'ban-do'
    return query === MAP_QUERY ? onMap : path !== paths.search || !onMap
  }

  return (
    <div className={overlay ? styles.overlay : wide ? styles.inflowWide : styles.inflow}>
      <nav className={`glass ${styles.bar}`} aria-label="Điều hướng chính">
        <Brand />
        <div className={styles.links}>
          {LINKS.map((link) => {
            const active = isActive(link.to)
            return (
              <Link key={link.label} to={link.to} className={active ? `${styles.link} ${styles.active}` : styles.link} aria-current={active ? 'page' : undefined}>
                {link.label}
              </Link>
            )
          })}
        </div>
        <div className={styles.actions}>
          <div className={styles.lang} role="group" aria-label="Ngôn ngữ">
            {(['vi', 'en'] as const).map((code) => (
              <button key={code} type="button" aria-pressed={lang === code} className={lang === code ? styles.langOn : undefined} onClick={() => setLang(code)}>
                {code.toUpperCase()}
              </button>
            ))}
          </div>
          <Button to={paths.login} variant="ghost" className={styles.login}>
            Đăng nhập
          </Button>
          <Button to={paths.login}>Đăng ký</Button>
        </div>
      </nav>
    </div>
  )
}
