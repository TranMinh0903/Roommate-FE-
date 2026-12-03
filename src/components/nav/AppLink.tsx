import type { MouseEvent } from 'react'
import { Link as RouterLink, NavLink as RouterNavLink, useLocation, useResolvedPath, type LinkProps, type NavLinkProps } from 'react-router-dom'
import { canAnimate, prepareTransition } from '@/lib/viewTransition'

// Link và NavLink của react-router, thêm hiệu ứng chuyển trang (src/lib/viewTransition.ts).
// Chỉ chạy hiệu ứng khi sang trang khác; link chỉ đổi phần ?tham-so (bộ lọc tìm kiếm) thì không.

function useTransitionFor(to: LinkProps['to'], onClick?: (e: MouseEvent<HTMLAnchorElement>) => void) {
  const location = useLocation()
  const target = useResolvedPath(to)
  const animate = target.pathname !== location.pathname && canAnimate()
  return {
    viewTransition: animate,
    onClick: (e: MouseEvent<HTMLAnchorElement>) => {
      // Chuẩn bị trước, để onClick của nơi dùng (thẻ phòng nhận tên ảnh) chạy sau và không bị xóa
      if (animate) prepareTransition(target.pathname, e.currentTarget)
      onClick?.(e)
    },
  }
}

export function Link({ to, onClick, viewTransition, ...rest }: LinkProps) {
  const vt = useTransitionFor(to, onClick)
  return <RouterLink to={to} {...rest} viewTransition={viewTransition ?? vt.viewTransition} onClick={vt.onClick} />
}

export function NavLink({ to, onClick, viewTransition, ...rest }: NavLinkProps) {
  const vt = useTransitionFor(to, onClick)
  return <RouterNavLink to={to} {...rest} viewTransition={viewTransition ?? vt.viewTransition} onClick={vt.onClick} />
}
