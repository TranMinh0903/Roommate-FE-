import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'
import { aimBackTransition, notePath } from '@/lib/viewTransition'

// Vị trí cuộn của từng lần xem trang (theo khóa của mục lịch sử), để Quay lại về đúng chỗ đang xem.
// Lưu cả vào sessionStorage để tải lại trang rồi Quay lại vẫn đúng.
const STORAGE_KEY = 'roommate.scroll'
const positions = new Map<string, number>(readSaved())

function readSaved(): [string, number][] {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '[]') as [string, number][]
  } catch {
    return []
  }
}

function writeSaved() {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify([...positions].slice(-50)))
  } catch {
    // Trình duyệt chặn sessionStorage (chế độ riêng tư...): bỏ qua, chỉ mất khả năng nhớ sau khi tải lại
  }
}

// Đổi trang thì cuộn lên đầu; link có #muc (ví dụ /#cam-nang) thì cuộn tới mục đó.
// Chỉ đổi ?tham-so (bộ lọc tìm kiếm) thì giữ nguyên chỗ đang xem.
// Bấm Quay lại / Tới (POP) thì cuộn về đúng chỗ đã xem trang đó.
// useLayoutEffect: cuộn trước khi trình duyệt vẽ, để hiệu ứng chuyển trang chụp trang mới ở đúng vị trí.
// Cuộn tức thì (không trượt mượt như html { scroll-behavior: smooth }), kẻo trang mới vừa mở cửa sổ vừa trôi.

function jump(top: number) {
  window.scrollTo({ top, behavior: 'instant' })
}
export function ScrollManager() {
  const { pathname, hash, key } = useLocation()
  const navigationType = useNavigationType()
  const current = useRef({ key, pathname, hash })

  // Tự cuộn về chỗ cũ thay cho trình duyệt: trình duyệt cuộn trước khi trang cũ kịp hiện lại nên hay lệch
  useEffect(() => {
    const previous = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    const save = () => positions.set(current.current.key, window.scrollY)
    window.addEventListener('scroll', save, { passive: true })
    window.addEventListener('pagehide', writeSaved)
    return () => {
      window.removeEventListener('scroll', save)
      window.removeEventListener('pagehide', writeSaved)
      window.history.scrollRestoration = previous
    }
  }, [])

  useLayoutEffect(() => {
    const before = current.current
    current.current = { key, pathname, hash }
    notePath(pathname)
    if (before.key === key) {
      // Lần đầu mở trang (hoặc tải lại): cuộn về chỗ cũ nếu đã lưu
      const saved = positions.get(key)
      if (saved) jump(saved)
      return
    }
    if (navigationType === 'POP') {
      jump(positions.get(key) ?? 0)
      aimBackTransition()
      return
    }
    if (hash) {
      document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ behavior: 'instant' })
      return
    }
    if (before.pathname !== pathname || before.hash !== hash) jump(0)
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  return null
}
