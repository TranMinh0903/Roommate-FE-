import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Font Be Vietnam Pro đóng gói cùng app, không phụ thuộc Google Fonts
import '@fontsource/be-vietnam-pro/300.css'
import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import '@fontsource/be-vietnam-pro/700.css'
import './styles/global.css'
// Ngôn ngữ phải khởi tạo trước khi vẽ giao diện; phiên đăng nhập gắn vào lớp gọi API
import './i18n'
import './auth/session'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
