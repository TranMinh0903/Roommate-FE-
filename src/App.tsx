import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { paths } from './routes'
import { ScrollManager } from './components/layout/ScrollManager'
import PlaceholderPage from './pages/PlaceholderPage'
import NotFoundPage from './pages/NotFoundPage'

// Mỗi trang lớn tải riêng (code splitting): mở trang chủ không phải tải code của trang chủ trọ.
const LandingPage = lazy(() => import('./features/landing/LandingPage'))
const SearchPage = lazy(() => import('./features/search/SearchPage'))

export default function App() {
  return (
    <BrowserRouter>
      <ScrollManager />
      <Suspense fallback={null}>
        <Routes>
          <Route path={paths.home} element={<LandingPage />} />

          <Route path={paths.search} element={<SearchPage />} />

          {/* Sinh viên: đã có thiết kế, chưa code */}
          <Route path="/phong/:id" element={<PlaceholderPage title="Chi tiết phòng" design="Chi tiết phòng" />} />
          <Route path={paths.login} element={<PlaceholderPage title="Đăng nhập, đăng ký" design="Đăng nhập · Đăng ký · Quên mật khẩu" />} />
          <Route path={paths.saved} element={<PlaceholderPage title="Phòng đã lưu" design="Phòng đã lưu · so sánh" />} />
          <Route path={paths.appointments} element={<PlaceholderPage title="Lịch hẹn xem phòng" design="Lịch hẹn xem phòng" />} />
          <Route path={paths.messages} element={<PlaceholderPage title="Tin nhắn" design="Tin nhắn" />} />

          {/* Chủ trọ */}
          <Route path={paths.host.buildings} element={<PlaceholderPage title="Dãy trọ của tôi" design="Chủ trọ · Dãy trọ của tôi" />} />
          <Route path={paths.host.newListing} element={<PlaceholderPage title="Đăng phòng" design="Chủ trọ · Đăng phòng (4 bước)" />} />
          <Route path={paths.host.viewings} element={<PlaceholderPage title="Lịch xem phòng" design="Chủ trọ · Lịch xem phòng" />} />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
