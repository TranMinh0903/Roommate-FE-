import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

// Đổi trang thì cuộn lên đầu; link có #muc (ví dụ /#cam-nang) thì cuộn tới mục đó.
export function ScrollManager() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (hash) {
      document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView()
      return
    }
    window.scrollTo(0, 0)
  }, [pathname, hash])

  return null
}
