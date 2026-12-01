import { useSyncExternalStore } from 'react'

/**
 * true khi màn hình khớp điều kiện CSS, tự cập nhật khi đổi kích thước cửa sổ.
 *   const wide = useMediaQuery('(min-width: 1100px)')
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
  )
}
