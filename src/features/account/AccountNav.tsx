import { NavLink } from '@/components/nav/AppLink'
import { useTranslation } from 'react-i18next'
import { paths } from '@/routes'
import { useUser } from '@/auth/session'
import { Icon, type IconName } from '@/components/ui/Icon'
import { useUnreadNotifications } from '@/features/notifications/unread'
import styles from './AccountNav.module.css'

type Tab = { to: string; label: string; icon: IconName; count?: number }

/** Thanh tab của khu tài khoản (thiết kế DaLuu): Đã lưu, Đã xem, Lịch hẹn, Tin nhắn, Thông báo, Tài khoản */
export function AccountNav({ savedCount }: { savedCount?: number }) {
  const { t } = useTranslation()
  const user = useUser()
  const unread = useUnreadNotifications()
  if (!user) return null
  const tabs: Tab[] =
    user.role === 'Landlord'
      ? [
          { to: paths.host.buildings, label: t('header.menu.buildings'), icon: 'home' },
          { to: paths.host.viewings, label: t('header.menu.viewings'), icon: 'cal' },
          { to: paths.messages, label: t('header.menu.messages'), icon: 'chat' },
        ]
      : [
          { to: paths.saved, label: t('header.menu.saved'), icon: 'heart', count: savedCount },
          { to: paths.viewed, label: t('header.menu.viewed'), icon: 'clock' },
          { to: paths.appointments, label: t('header.menu.appointments'), icon: 'cal' },
          { to: paths.messages, label: t('header.menu.messages'), icon: 'chat' },
        ]
  tabs.push(
    { to: paths.notifications, label: t('header.menu.notifications'), icon: 'bell', count: unread ?? undefined },
    { to: paths.changePassword, label: t('header.menu.account'), icon: 'user' },
  )

  return (
    <nav className={`glass ${styles.nav}`} aria-label={t('header.menu.accountNav')}>
      {tabs.map((tab) => (
        <NavLink key={tab.to} to={tab.to} className={({ isActive }) => (isActive ? `${styles.tab} ${styles.on}` : styles.tab)}>
          <Icon name={tab.icon} size={16} />
          {tab.label}
          {tab.count ? <span className={styles.count}>{tab.count}</span> : null}
        </NavLink>
      ))}
    </nav>
  )
}
