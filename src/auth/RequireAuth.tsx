import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { UserRole } from '@/types/auth'
import { PageShell } from '@/components/layout/PageShell'
import { Button } from '@/components/ui/Button'
import { homeFor, loginPath } from './redirect'
import { useUser } from './session'
import styles from '@/pages/PlaceholderPage.module.css'

type RequireAuthProps = {
  /** Bỏ trống: dùng làm route cha, các trang con hiện qua <Outlet /> */
  children?: ReactNode
  /** Bỏ trống: mọi vai trò đã đăng nhập */
  roles?: UserRole[]
}

// Bọc các trang cần đăng nhập. Chưa đăng nhập (hoặc phiên vừa hết): chuyển tới /dang-nhap?tiep=<trang này>.
// Sai vai trò: báo trang này dành cho ai thay vì để backend trả 403.
export function RequireAuth({ children, roles }: RequireAuthProps) {
  const user = useUser()
  const location = useLocation()
  const { t } = useTranslation()

  if (!user) return <Navigate to={loginPath(location.pathname + location.search)} replace />
  if (roles && !roles.includes(user.role)) {
    return (
      <PageShell>
        <div className={styles.wrap}>
          <div className={`glass ${styles.card}`}>
            <span className="eyebrow">{t('auth.guard.eyebrow')}</span>
            <h1>{t('auth.guard.title')}</h1>
            <p>{t('auth.guard.text', { roles: roles.map((r) => t(`labels.role.${r}`)).join(', '), role: t(`labels.role.${user.role}`) })}</p>
            <Button to={homeFor(user)} iconLeft="back">
              {t('auth.guard.back')}
            </Button>
          </div>
        </div>
      </PageShell>
    )
  }
  return children ?? <Outlet />
}
