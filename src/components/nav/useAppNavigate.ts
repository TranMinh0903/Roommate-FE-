import { useCallback } from 'react'
import { useLocation, useNavigate, type NavigateOptions, type To } from 'react-router-dom'
import { canAnimate, prepareTransition } from '@/lib/viewTransition'

type AppNavigate = {
  (to: To, options?: NavigateOptions): void
  (delta: number): void
}

/** useNavigate của react-router, thêm hiệu ứng chuyển trang khi sang trang khác (cửa sổ mở từ chỗ vừa bấm) */
export function useAppNavigate(): AppNavigate {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  return useCallback(
    (to: To | number, options?: NavigateOptions) => {
      if (typeof to === 'number') {
        void navigate(to)
        return
      }
      const path = typeof to === 'string' ? to.split(/[?#]/)[0] : to.pathname
      const animate = Boolean(path) && path !== pathname && canAnimate()
      if (animate && path) prepareTransition(path)
      void navigate(to, { viewTransition: animate, ...options })
    },
    [navigate, pathname],
  ) as AppNavigate
}
