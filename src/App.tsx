import { Suspense, type ComponentType } from 'react'
import { createBrowserRouter, Outlet, RouterProvider, type RouteObject } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { paths } from './routes'
import { RequireAuth } from './auth/RequireAuth'
import { ScrollManager } from './components/layout/ScrollManager'
import { Toaster } from './components/ui/Toaster'
import PlaceholderPage, { type PlaceholderKey } from './pages/PlaceholderPage'
import NotFoundPage from './pages/NotFoundPage'

// Mỗi trang lớn tải riêng (code splitting): mở trang chủ không phải tải code của trang chủ trọ.
// Dùng `lazy` của react-router (không dùng React.lazy) để router tải xong code trang mới rồi mới đổi trang:
// nhờ vậy hiệu ứng chuyển trang chụp được trang mới thay vì một màn trắng.
const page = (load: () => Promise<{ default: ComponentType }>) => async () => ({ Component: (await load()).default })

const placeholder = (key: PlaceholderKey): RouteObject['element'] => <PlaceholderPage page={key} />

function RootLayout() {
  return (
    <>
      <ScrollManager />
      <Suspense fallback={null}>
        <Outlet />
      </Suspense>
      <Toaster />
    </>
  )
}

// Màn trống trong lúc tải đoạn mã của trang đầu tiên (thường chỉ vài chục mili giây)
function Blank() {
  return null
}

const router = createBrowserRouter([
  {
    element: <RootLayout />,
    HydrateFallback: Blank,
    children: [
      { path: paths.home, lazy: page(() => import('./features/landing/LandingPage')) },
      { path: paths.search, lazy: page(() => import('./features/search/SearchPage')) },
      { path: '/phong/:id', lazy: page(() => import('./features/room/RoomDetailPage')) },

      // Tài khoản
      { path: paths.login, lazy: page(() => import('./features/auth/LoginPage')) },
      { path: paths.register, lazy: page(() => import('./features/auth/RegisterPage')) },
      { path: paths.forgotPassword, lazy: page(() => import('./features/auth/ForgotPasswordPage')) },
      {
        element: <RequireAuth />,
        children: [
          { path: paths.changePassword, lazy: page(() => import('./features/account/ChangePasswordPage')) },
          { path: paths.messages, lazy: page(() => import('./features/messages/MessagesPage')) },
          { path: paths.notifications, lazy: page(() => import('./features/notifications/NotificationsPage')) },
        ],
      },

      // Người thuê
      {
        element: <RequireAuth roles={['Tenant']} />,
        children: [
          { path: paths.saved, lazy: page(() => import('./features/saved/SavedPage').then((m) => ({ default: () => <m.default kind="saved" /> }))) },
          { path: paths.viewed, lazy: page(() => import('./features/saved/SavedPage').then((m) => ({ default: () => <m.default kind="viewed" /> }))) },
          { path: paths.appointments, lazy: page(() => import('./features/appointments/AppointmentsPage')) },
          { path: paths.roommates, lazy: page(() => import('./features/roommates/RoommatesPage')) },
        ],
      },

      // Chủ trọ
      {
        element: <RequireAuth roles={['Landlord']} />,
        children: [
          { path: paths.host.buildings, lazy: page(() => import('./features/properties/PropertiesPage')) },
          { path: paths.host.newListing, lazy: page(() => import('./features/listing/ListingPage')) },
          { path: paths.host.viewings, lazy: page(() => import('./features/viewings/ViewingsPage')) },
        ],
      },

      // Trang nội dung chưa làm
      { path: '/cam-nang', element: placeholder('guide') },
      { path: '/dieu-khoan', element: placeholder('terms') },
      { path: '/quyen-rieng-tu', element: placeholder('privacy') },
      { path: '/quy-dinh', element: placeholder('rules') },
      { path: '/ho-tro', element: placeholder('support') },

      { path: '*', element: <NotFoundPage /> },
    ],
  },
])

export default function App() {
  // Đăng ký theo dõi ngôn ngữ ở gốc: đổi ngôn ngữ thì cả app vẽ lại, kể cả chữ do các hàm định dạng ngoài component tạo ra
  useTranslation()
  return <RouterProvider router={router} />
}
