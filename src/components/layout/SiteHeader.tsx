import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Link } from '@/components/nav/AppLink'
import { useAppNavigate } from '@/components/nav/useAppNavigate'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import type { User } from '@/types/auth'
import { paths } from '@/routes'
import { initials } from '@/lib/format'
import { loginPath } from '@/auth/redirect'
import { logout, logoutEverywhere, useUser } from '@/auth/session'
import { Button } from '@/components/ui/Button'
import { Icon, type IconName } from '@/components/ui/Icon'
import { StableText } from '@/components/ui/StableText'
import { toast } from '@/components/ui/toast'
import { useNotificationsLive, useUnreadNotifications } from '@/features/notifications/unread'
import { Brand } from './Brand'
import { LanguageSwitch } from './LanguageSwitch'
import styles from './SiteHeader.module.css'

const MAP_QUERY = 'che-do=ban-do'

type SiteHeaderProps = {
  /** Đặt nổi trên ảnh đầu trang (trang chủ). Mặc định nằm trong luồng trang. */
  overlay?: boolean
  /** Rộng 1392px và không có lề trên, cho các màn dạng ứng dụng (Tìm kiếm) */
  wide?: boolean
}

type MenuLink = { to: string; label: string; icon: IconName }

function accountLinks(user: User, t: TFunction): MenuLink[] {
  if (user.role === 'Landlord')
    return [
      { to: paths.host.buildings, label: t('header.menu.buildings'), icon: 'home' },
      { to: paths.host.viewings, label: t('header.menu.viewings'), icon: 'cal' },
      { to: paths.messages, label: t('header.menu.messages'), icon: 'chat' },
    ]
  if (user.role === 'Tenant')
    return [
      { to: paths.saved, label: t('header.menu.saved'), icon: 'heart' },
      { to: paths.viewed, label: t('header.menu.viewed'), icon: 'clock' },
      { to: paths.appointments, label: t('header.menu.appointments'), icon: 'cal' },
      { to: paths.messages, label: t('header.menu.messages'), icon: 'chat' },
    ]
  return []
}

/** Đóng khi bấm ra ngoài, bấm Esc hoặc đổi trang */
function useDisclosure() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const location = useLocation()
  const [lastPath, setLastPath] = useState(location.pathname + location.search)
  if (lastPath !== location.pathname + location.search) {
    setLastPath(location.pathname + location.search)
    setOpen(false)
  }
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
  return { open, setOpen, ref }
}

export function SiteHeader({ overlay = false, wide = false }: SiteHeaderProps) {
  const { t } = useTranslation()
  const location = useLocation()
  const navigate = useAppNavigate()
  const user = useUser()
  const account = useDisclosure()
  const mobile = useDisclosure()
  const here = location.pathname + location.search
  // Chuông thông báo: số chưa đọc, thông báo mới tới qua realtime thì tăng số và hiện báo nhỏ
  const unread = useUnreadNotifications()
  useNotificationsLive()

  // `text` nhận hàm t của từng ngôn ngữ để StableText giữ bề rộng link không đổi khi đổi VI | EN
  const links: { key: string; to: string; text: (tt: TFunction) => string }[] = [
    { key: 'search', to: paths.search, text: (tt) => tt('header.nav.search') },
    { key: 'map', to: `${paths.search}?${MAP_QUERY}`, text: (tt) => tt('header.nav.map') },
    { key: 'roommates', to: paths.roommates, text: (tt) => tt('header.nav.roommates') },
    {
      key: 'landlords',
      to: user?.role === 'Landlord' ? paths.host.buildings : `${paths.register}?vai-tro=chu-tro`,
      text: (tt) => tt('header.nav.landlords'),
    },
  ]

  // NavLink chỉ so đường dẫn, nên "Tìm phòng" và "Bản đồ" (cùng /tim-phong) sẽ cùng sáng. Tự so cả phần ?che-do
  function isActive(to: string) {
    const [path, query] = to.split('?')
    if (location.pathname !== path) return false
    const onMap = new URLSearchParams(location.search).get('che-do') === 'ban-do'
    return query === MAP_QUERY ? onMap : path !== paths.search || !onMap
  }

  async function signOut(everywhere: boolean) {
    try {
      if (everywhere) await logoutEverywhere()
      else await logout()
      toast(everywhere ? t('header.menu.loggedOutAll') : t('header.menu.loggedOut'), { tone: 'success' })
      navigate(paths.home)
    } catch (error) {
      toast(error instanceof Error ? error.message : String(error), { tone: 'error' })
    }
  }

  const menuLinks = user ? accountLinks(user, t) : []
  // Trang đăng nhập không cần nút quay lại chính nó
  const loginTo = location.pathname === paths.home ? paths.login : loginPath(here)

  return (
    <div className={overlay ? styles.overlay : wide ? styles.inflowWide : styles.inflow}>
      <nav className={`glass vt-header ${styles.bar}`} aria-label={t('header.mainNav')}>
        <Brand />
        <div className={styles.links}>
          {links.map((link) => {
            const active = isActive(link.to)
            return (
              <Link key={link.key} to={link.to} className={active ? `${styles.link} ${styles.active}` : styles.link} aria-current={active ? 'page' : undefined}>
                <StableText text={link.text} />
              </Link>
            )
          })}
        </div>
        <div className={styles.actions}>
          <LanguageSwitch className={styles.lang} />
          {user ? (
            <>
              {user.role === 'Tenant' && (
                <Link to={paths.saved} className={styles.iconBtn} aria-label={t('header.menu.saved')}>
                  <Icon name="heart" size={18} />
                </Link>
              )}
              <Link
                to={paths.notifications}
                className={styles.iconBtn}
                aria-label={unread ? t('header.notificationsUnread', { count: unread }) : t('header.menu.notifications')}
                aria-current={location.pathname === paths.notifications ? 'page' : undefined}
              >
                <Icon name="bell" size={18} />
                {unread ? (
                  <span className={styles.badge} aria-hidden="true">
                    {unread > 99 ? '99+' : unread}
                  </span>
                ) : null}
              </Link>
              <div className={styles.menuWrap} ref={account.ref}>
                <button
                  type="button"
                  className={styles.avatar}
                  aria-haspopup="true"
                  aria-expanded={account.open}
                  aria-label={t('header.menu.open', { name: user.fullName })}
                  onClick={() => account.setOpen(!account.open)}
                >
                  {initials(user.fullName)}
                </button>
                {account.open && (
                  <div className={styles.menu}>
                    <div className={styles.who}>
                      <strong>{user.fullName}</strong>
                      <span>{user.email}</span>
                      <span className={styles.role}>{t(`labels.role.${user.role}`)}</span>
                    </div>
                    {menuLinks.map((item) => (
                      <Link key={item.to} to={item.to} className={styles.menuItem}>
                        <Icon name={item.icon} size={17} /> {item.label}
                      </Link>
                    ))}
                    <Link to={paths.changePassword} className={styles.menuItem}>
                      <Icon name="lock" size={17} /> {t('header.menu.changePassword')}
                    </Link>
                    <hr className={styles.sep} />
                    <button type="button" className={styles.menuItem} onClick={() => signOut(false)}>
                      <Icon name="back" size={17} /> {t('header.menu.logout')}
                    </button>
                    <button type="button" className={`${styles.menuItem} ${styles.menuMuted}`} onClick={() => signOut(true)}>
                      <Icon name="shield" size={17} /> {t('header.menu.logoutAll')}
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Button to={loginTo} variant="ghost" className={styles.login}>
                <StableText text={(tt) => tt('header.login')} />
              </Button>
              <Button to={paths.register} className={styles.register}>
                <StableText text={(tt) => tt('header.register')} />
              </Button>
            </>
          )}

          {/* Màn hẹp: các link điều hướng và nút ngôn ngữ nằm trong menu này */}
          <div className={styles.mobileWrap} ref={mobile.ref}>
            <button
              type="button"
              className={styles.iconBtn}
              aria-haspopup="true"
              aria-expanded={mobile.open}
              aria-label={t('header.openMenu')}
              onClick={() => mobile.setOpen(!mobile.open)}
            >
              <Icon name={mobile.open ? 'x' : 'list'} size={18} />
            </button>
            {mobile.open && (
              <div className={`${styles.menu} ${styles.mobileMenu}`}>
                {links.map((link) => (
                  <Link key={link.key} to={link.to} className={styles.menuItem} aria-current={isActive(link.to) ? 'page' : undefined}>
                    {link.text(t)}
                  </Link>
                ))}
                <hr className={styles.sep} />
                <div className={styles.mobileRow}>
                  <span>{t('header.language')}</span>
                  <LanguageSwitch />
                </div>
                {!user && (
                  <div className={styles.mobileAuth}>
                    <Button to={loginTo} variant="outline" size="sm">
                      {t('header.login')}
                    </Button>
                    <Button to={paths.register} size="sm">
                      {t('header.register')}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </nav>
    </div>
  )
}
