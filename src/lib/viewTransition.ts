// Hiệu ứng chuyển trang bằng View Transition API của trình duyệt (React Router gọi document.startViewTransition).
// Ý chung: "mở cửa sổ bước vào phòng". Trang mới hiện ra trong một ô bo góc nở ra từ đúng chỗ người dùng vừa bấm
// (thẻ phòng, nút, link), trang cũ lùi ra sau. Quay lại thì ô cửa khép về chỗ cũ.
// CSS của hiệu ứng nằm ở src/styles/transitions.css. Trình duyệt chưa hỗ trợ thì đổi trang bình thường, không lỗi.

import { paths } from '@/routes'

const root = () => document.documentElement

// Trang tài khoản (đăng nhập, đăng ký, quên mật khẩu) dùng khung riêng: ảnh bên trái, thẻ form bên phải, không có thanh menu
const AUTH_PAGES: string[] = [paths.login, paths.register, paths.forgotPassword]
const isAuthPage = (pathname: string) => AUTH_PAGES.includes(pathname)

// Trang đang hiển thị, để biết lần đổi trang này đi từ đâu tới đâu (ScrollManager cập nhật sau mỗi lần đổi)
let shownPath = typeof window === 'undefined' ? '/' : window.location.pathname

export function notePath(pathname: string) {
  shownPath = pathname
}

/**
 * Chọn phần nào đứng yên giữa hai trang:
 * - Thanh menu: chỉ khi cả hai trang đều có menu và menu đang nằm trong màn hình (đi tới thì trang mới luôn ở đầu trang).
 * - Khung ảnh và thẻ form: chỉ khi đi giữa các trang tài khoản với nhau.
 * Các trường hợp khác, cả trang mới nằm gọn trong ô cửa, không phần nào bay lạc ra ngoài.
 */
function pickShared(from: string, to: string, direction: 'forward' | 'back') {
  const data = root().dataset
  const header = document.querySelector('.vt-header')
  const headerVisible = header ? header.getBoundingClientRect().bottom > 0 : false
  if (direction === 'forward' && headerVisible && !isAuthPage(from) && !isAuthPage(to)) data.vtHeader = ''
  else delete data.vtHeader
  if (isAuthPage(from) && isAuthPage(to)) data.vtAuth = ''
  else delete data.vtAuth
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function canAnimate(): boolean {
  return typeof document !== 'undefined' && 'startViewTransition' in document && !prefersReducedMotion()
}

// Chỗ người dùng vừa nhấn (chuột, chạm, phím Enter). Dùng làm tâm "cửa sổ" cho cả những lần đổi trang bằng code
// (đăng nhập xong, mở chat...), vì lúc đó không có link nào được bấm.
let lastPress: { rect: DOMRect; at: number } | null = null

function remember(el: Element | null) {
  const target = el?.closest('[data-vt-origin], a, button, [role="button"]') ?? el
  if (target) lastPress = { rect: target.getBoundingClientRect(), at: Date.now() }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', (e) => remember(e.target as Element), { capture: true, passive: true })
  window.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && remember(document.activeElement), { capture: true })
  // Nút Quay lại / Tới của trình duyệt: hiệu ứng đóng cửa sổ. Lúc này địa chỉ đã đổi, trang cũ vẫn đang hiển thị.
  window.addEventListener('popstate', () => {
    root().dataset.vtDir = 'back'
    pickShared(shownPath, window.location.pathname, 'back')
    settlePhoto(shownPath, window.location.pathname)
  })
}

function setInset(rect: DOMRect | null) {
  const s = root().style
  if (!rect || rect.width === 0) {
    // Không biết bấm ở đâu: cửa sổ nở từ giữa màn hình
    s.setProperty('--vt-t', '36%')
    s.setProperty('--vt-r', '36%')
    s.setProperty('--vt-b', '36%')
    s.setProperty('--vt-l', '36%')
    return
  }
  const clamp = (n: number) => `${Math.max(0, Math.round(n))}px`
  s.setProperty('--vt-t', clamp(rect.top))
  s.setProperty('--vt-r', clamp(window.innerWidth - rect.right))
  s.setProperty('--vt-b', clamp(window.innerHeight - rect.bottom))
  s.setProperty('--vt-l', clamp(rect.left))
}

/**
 * Gọi ngay trước khi đổi trang. `to`: đường dẫn trang sắp tới.
 * `el`: phần tử vừa bấm; không có thì lấy chỗ nhấn gần nhất (trong 4 giây).
 */
export function prepareTransition(to: string, el?: Element | null) {
  root().dataset.vtDir = 'forward'
  pickShared(window.location.pathname, to, 'forward')
  settlePhoto(window.location.pathname, to)
  const origin = el?.closest('[data-vt-origin]') ?? el
  if (origin) setInset(origin.getBoundingClientRect())
  else setInset(lastPress && Date.now() - lastPress.at < 4000 ? lastPress.rect : null)
}

// ---- Ảnh phòng bay từ thẻ phòng vào khung ảnh lớn của trang chi tiết, và bay ngược về thẻ khi quay lại ----
// Mỗi trang chỉ một phần tử được mang tên "room-photo" (trùng tên thì trình duyệt bỏ cả hiệu ứng).

const PHOTO = 'room-photo'
let activeRoomId: string | null = null

// Trang có thể chứa thẻ của phòng vừa xem
const LIST_PAGES: string[] = [paths.home, paths.search, paths.saved, paths.viewed]

/**
 * Giữ ảnh bay chỉ khi rời trang chi tiết của phòng vừa mở để về trang danh sách; còn lại thì thôi,
 * để ảnh không bay lạc ra ngoài ô cửa. Bấm vào thẻ phòng sẽ nhận lại tên ngay sau đó (claimRoomPhoto).
 */
function settlePhoto(from: string, to: string) {
  if (activeRoomId !== null && from === paths.room(activeRoomId) && LIST_PAGES.includes(to)) return
  activeRoomId = null
  for (const node of document.querySelectorAll<HTMLElement>('[data-vt-photo]')) node.style.removeProperty('view-transition-name')
}

/**
 * Gọi khi trang mới đã hiện (và đã cuộn về chỗ cũ nếu là Quay lại), trước khi hiệu ứng bắt đầu:
 * ô cửa khép đúng vào thẻ phòng vừa xem, không có thì khép vào giữa màn hình.
 */
export function aimBackTransition() {
  if (root().dataset.vtDir !== 'back') return
  const photo = [...document.querySelectorAll<HTMLElement>('[data-vt-photo]')].find((n) => n.style.viewTransitionName === PHOTO)
  const origin = photo?.closest('[data-vt-origin]') ?? photo
  setInset(origin ? origin.getBoundingClientRect() : null)
}

/** Thẻ của phòng vừa mở giữ tên, để lúc quay lại ảnh bay ngược về đúng thẻ đó */
export function photoTransitionName(roomId: string): string | undefined {
  return roomId === activeRoomId ? PHOTO : undefined
}

/** Bấm vào thẻ phòng: chuyển tên "room-photo" sang ảnh của thẻ này */
export function claimRoomPhoto(roomId: string, el: Element | null) {
  for (const node of document.querySelectorAll<HTMLElement>('[data-vt-photo]')) {
    if (node !== el) node.style.removeProperty('view-transition-name')
  }
  if (el instanceof HTMLElement) el.style.setProperty('view-transition-name', PHOTO)
  activeRoomId = roomId
}

// ---- Đổi bước trong một thẻ form (đăng ký: vai trò → thông tin → mã OTP) ----

/** Thẻ form đổi dáng theo nội dung mới, nội dung trượt vào theo hướng đi tới hay quay lại; phần còn lại đứng yên */
export function runCardTransition(direction: 'forward' | 'back', update: () => void) {
  if (!canAnimate()) {
    update()
    return
  }
  root().dataset.vt = 'card'
  root().dataset.vtDir = direction
  delete root().dataset.vtHeader
  const transition = document.startViewTransition(update)
  void transition.finished.finally(() => delete root().dataset.vt)
}

/** Lắc nhẹ thẻ form khi gửi không được (sai mật khẩu, thiếu ô...), để mắt thấy ngay có lỗi */
export function shakeCard() {
  if (prefersReducedMotion()) return
  const card = document.querySelector<HTMLElement>('.vt-auth-card')
  if (!card) return
  card.classList.remove('vt-shake')
  void card.offsetWidth // bắt trình duyệt tính lại để lắc lại được nếu lỗi lần nữa
  card.classList.add('vt-shake')
}

// ---- Đổi ngôn ngữ: chữ mới loang ra từ nút VI | EN ----

export function runLanguageTransition(origin: Element, update: () => void) {
  if (!canAnimate()) {
    update()
    return
  }
  // Tâm vệt mực là nút vừa bấm; bán kính đủ phủ tới góc xa nhất của màn hình
  const rect = origin.getBoundingClientRect()
  const x = rect.left + rect.width / 2
  const y = rect.top + rect.height / 2
  const reach = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
  const s = root().style
  s.setProperty('--vt-x', `${Math.round(x)}px`)
  s.setProperty('--vt-y', `${Math.round(y)}px`)
  s.setProperty('--vt-reach', `${Math.ceil(reach)}px`)
  root().dataset.vt = 'lang'
  // Chính nút VI | EN nằm riêng một lớp, luôn hiện bản đang chạy: viên trắng gạt sang mượt,
  // không bị lớp chữ cũ đè lên trong lúc vệt mực còn nhỏ
  const button = origin instanceof HTMLElement ? origin : null
  button?.style.setProperty('view-transition-name', 'lang-switch')
  const transition = document.startViewTransition(update)
  void transition.finished.finally(() => {
    delete root().dataset.vt
    button?.style.removeProperty('view-transition-name')
  })
}
