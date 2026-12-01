import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiTarget = env.VITE_API_PROXY

  return {
    plugins: [react()],
    resolve: {
      // Viết import '@/components/...' thay cho '../../components/...'
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      port: 5173,
      // Khi chạy với backend thật: mọi request /api (REST) và /hubs (SignalR: chat, thông báo) được chuyển tới
      // ASP.NET Core. Trình duyệt chỉ thấy một địa chỉ nên không vướng CORS (backend chưa bật CORS).
      proxy: apiTarget
        ? {
            '/api': { target: apiTarget, changeOrigin: true, secure: false },
            '/hubs': { target: apiTarget, changeOrigin: true, secure: false, ws: true },
          }
        : undefined,
    },
  }
})
