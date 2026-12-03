import type { User } from '@/types/auth'
import { paths } from '@/routes'

/** Trang mặc định sau khi đăng nhập, theo vai trò */
export function homeFor(user: Pick<User, 'role'>): string {
  return user.role === 'Landlord' ? paths.host.buildings : paths.search
}

/** Chỉ nhận đường dẫn trong app ("/da-luu"), chặn "//site-khac.com" hay "https://..." để không bị đưa ra ngoài */
export function safeNext(value: string | null): string | null {
  return value && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\') ? value : null
}

/** Link tới trang đăng nhập, xong thì quay lại `next` */
export function loginPath(next: string): string {
  return `${paths.login}?tiep=${encodeURIComponent(next)}`
}
