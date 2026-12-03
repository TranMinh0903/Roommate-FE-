import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { paths } from '@/routes'
import { Link } from '@/components/nav/AppLink'
import { Icon } from '@/components/ui/Icon'
import { LanguageSwitch } from '@/components/layout/LanguageSwitch'
import { SCENE_PHOTOS, type AuthScene } from './scenes'
import styles from './Auth.module.css'

/** Ảnh và lời bên trái: người thuê (phòng ở), chủ trọ (khu phố có nhà cho thuê). Trang đăng ký đổi theo vai trò đang chọn */
const SCENES: Record<AuthScene, { photo: string; ticks: readonly ['t1', 't2', 't3'] }> = {
  tenant: { photo: SCENE_PHOTOS.tenant, ticks: ['t1', 't2', 't3'] },
  landlord: { photo: SCENE_PHOTOS.landlord, ticks: ['t1', 't2', 't3'] },
}

// Hiệu ứng mở đầu chỉ chạy lần đầu vào khu tài khoản (trong vài giây sau khi tải code trang), không chạy lại khi
// chuyển qua lại giữa Đăng nhập, Đăng ký, Quên mật khẩu: lúc đó khung ảnh phải đứng yên.
const introUntil = performance.now() + 2500

type AuthLayoutProps = {
  /** Tiêu đề tab trình duyệt */
  title: string
  scene?: AuthScene
  children: ReactNode
}

// Khung chung của Đăng nhập, Đăng ký, Quên mật khẩu (thiết kế DangNhap).
// Bên trái là "khung cửa sổ" ảnh phòng, đứng yên khi chuyển giữa các trang này; chỉ thẻ form bên phải đổi dáng.
// Màn hẹp (dưới 900px) ẩn khung ảnh, thay bằng dải ảnh nhỏ trên đầu thẻ form.
export function AuthLayout({ title, scene = 'tenant', children }: AuthLayoutProps) {
  const { t } = useTranslation()
  const [intro] = useState(() => performance.now() < introUntil)
  const [firstScene] = useState(scene)
  const animateCaption = intro || scene !== firstScene

  useEffect(() => {
    document.title = `${title} · RoomMate`
  }, [title])

  return (
    <div className={styles.auth}>
      <aside className={['vt-auth-art', styles.art, intro && styles.intro].filter(Boolean).join(' ')}>
        {(Object.keys(SCENES) as AuthScene[]).map((key) => (
          <img key={key} src={SCENES[key].photo} alt="" className={key === scene ? `${styles.artPhoto} ${styles.artPhotoOn}` : styles.artPhoto} />
        ))}
        <div className={styles.artShade} aria-hidden="true" />
        <Link to={paths.home} className={styles.artLogo}>
          <span className={styles.logoSq}>
            <Icon name="home" size={18} strokeWidth={2.2} />
          </span>
          RoomMate
        </Link>
        <div className={['glass-cap', styles.artCard, animateCaption && styles.artCardIn].filter(Boolean).join(' ')} key={scene}>
          <p className={styles.artTitle}>
            {t(`auth.art.${scene}.title1`)}
            <br />
            {t(`auth.art.${scene}.title2`)}
          </p>
          <ul className={styles.artList}>
            {SCENES[scene].ticks.map((key) => (
              <li key={key}>
                <span className={styles.tick} aria-hidden="true">
                  <Icon name="check" size={14} strokeWidth={3} />
                </span>
                {t(`auth.art.${scene}.${key}`)}
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <main className={styles.main}>
        <div className={styles.top}>
          <Link to={paths.home} className={styles.back}>
            <Icon name="back" size={16} strokeWidth={2.2} /> {t('auth.backHome')}
          </Link>
          <LanguageSwitch />
        </div>
        <div className={`glass vt-auth-card ${styles.card}`}>
          <div className={styles.strip} aria-hidden="true">
            <img src={SCENES[scene].photo} alt="" />
          </div>
          {children}
        </div>
        <p className={styles.foot}>
          © 2026 RoomMate · <Link to="/dieu-khoan">{t('auth.terms')}</Link> · <Link to="/quyen-rieng-tu">{t('auth.privacy')}</Link>
        </p>
      </main>
    </div>
  )
}
