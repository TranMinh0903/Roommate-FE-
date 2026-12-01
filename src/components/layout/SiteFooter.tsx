import { Link } from 'react-router-dom'
import { paths } from '@/routes'
import { Brand } from './Brand'
import styles from './SiteFooter.module.css'

const COLUMNS = [
  { title: 'Sinh viên', links: [['Tìm phòng', paths.search], ['Bản đồ', `${paths.search}?che-do=ban-do`], ['Tìm bạn ở ghép', '/o-ghep'], ['Tin đã lưu', paths.saved]] },
  { title: 'Chủ trọ', links: [['Đăng phòng', paths.host.newListing], ['Dãy trọ của tôi', paths.host.buildings], ['Quy định đăng tin', '/quy-dinh']] },
  { title: 'Hỗ trợ', links: [['Cẩm nang thuê trọ', '/#cam-nang'], ['Báo cáo tin sai', '/ho-tro'], ['Liên hệ nhóm', '/ho-tro']] },
] as const

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <div className={styles.top}>
          <div className={styles.about}>
            <Brand />
            <p>Tìm phòng trọ quanh trường cho sinh viên TP.HCM. Tin đăng được duyệt trước khi hiển thị.</p>
          </div>
          <div className={styles.cols}>
            {COLUMNS.map((col) => (
              <div key={col.title} className={styles.col}>
                <span className={styles.colTitle}>{col.title}</span>
                {col.links.map(([label, to]) => (
                  <Link key={label} to={to}>
                    {label}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className={styles.bottom}>
          <span>© 2026 RoomMate · Đồ án môn học</span>
          <span className={styles.credit}>
            Ảnh minh họa từ Unsplash: Irena Oze, Aquilion Property, Clay Banks, Alex Tyson, Shiv Eshwath Aadhi, Annie Spratt, Nguyen Minh, Zero Vo, Evgeny Matveev, Jeswin Thomas
          </span>
        </div>
      </div>
    </footer>
  )
}
