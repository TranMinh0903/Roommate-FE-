// Câu báo lỗi theo `error.code` của backend RoomMate, theo ngôn ngữ đang chọn.
// Backend chỉ trả câu tiếng Anh nên FE dịch: câu nằm ở src/i18n/locales, mục `errors.code`. Gặp mã mới thì thêm một dòng ở cả vi.ts và en.ts.
// Màn nào cần câu riêng (ví dụ hiện ngay dưới ô nhập) thì tự rẽ nhánh theo ApiError.code.

import i18n from '@/i18n'

const STATUS_KEYS = { 400: 'badRequest', 401: 'unauthorized', 403: 'forbidden', 404: 'notFound', 409: 'conflict', 429: 'tooMany' } as const

/** Lý do khóa tài khoản trong câu của backend "Your account has been locked. Reason: <lý do>" (AuthService.AccountLocked) */
export function lockReason(serverMessage: string | null): string | null {
  const reason = serverMessage?.match(/Reason:\s*(.+)$/s)?.[1]?.trim()
  return reason ? reason : null
}

/** Câu báo lỗi cho một mã lỗi; mã chưa có bản dịch thì dựa vào mã HTTP. */
export function errorText(code: string, status: number, retryAfterSeconds: number | null = null, serverMessage: string | null = null): string {
  // BR-07: tài khoản bị khóa thì cho người dùng biết lý do Admin ghi
  const reason = code === 'ACCOUNT_LOCKED' ? lockReason(serverMessage) : null
  if (reason) return i18n.t('errors.accountLockedReason', { reason })
  const key = `errors.code.${code}`
  if (i18n.exists(key)) return i18n.t(key as 'errors.code.NETWORK')
  if (status === 429 && retryAfterSeconds) return i18n.t('errors.status.tooManyWait', { count: Math.ceil(retryAfterSeconds) })
  const known = STATUS_KEYS[status as keyof typeof STATUS_KEYS]
  if (known) return i18n.t(`errors.status.${known}`)
  if (status >= 500) return i18n.t('errors.code.INTERNAL_ERROR')
  return i18n.t('errors.unknown', { code })
}
