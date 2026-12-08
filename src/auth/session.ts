// Phiên đăng nhập trên trình duyệt: lưu cặp token ở localStorage, tự làm mới access token, đồng bộ giữa các tab.
//
// - Access token sống 15 phút. Trước mỗi request, nếu còn dưới 30 giây thì làm mới trước (refreshSession).
// - Backend xoay vòng refresh token: mỗi lần làm mới trả refresh token MỚI, token cũ hết dùng được. Gửi lại token cũ
//   bị coi là token bị lộ và backend đăng xuất mọi thiết bị. Vì vậy chỉ một chỗ được làm mới tại một thời điểm:
//     + trong một tab: các request cùng lúc dùng chung một Promise làm mới;
//     + giữa các tab: khóa navigator.locks "roommate.refresh"; vào được khóa thì đọc lại localStorage,
//       tab khác vừa làm mới rồi thì dùng luôn token đó, không gọi backend nữa.
// - Tab khác đăng nhập, đăng xuất hay làm mới token: sự kiện "storage" báo về, tab này cập nhật theo.
// - Làm mới bị từ chối (hết hạn, bị thu hồi, tài khoản bị khóa): xóa phiên; trang cần đăng nhập tự chuyển về /dang-nhap.

import { useSyncExternalStore } from 'react'
import type { AuthResponse, User } from '@/types/auth'
import { logout as logoutApi, logoutAll as logoutAllApi, refreshTokens } from '@/api/auth'
import { ApiError, configureAuth } from '@/api/client'
import { lockReason } from '@/api/errors'
import { parseUtc } from '@/lib/format'

export interface Session {
  accessToken: string
  accessTokenExpiresAt: string
  refreshToken: string
  refreshTokenExpiresAt: string
  user: User
}

/**
 * Lý do phiên vừa kết thúc, để trang đăng nhập báo cho người dùng.
 * revoked: backend thu hồi phiên (đổi hoặc đặt lại mật khẩu ở thiết bị khác, refresh token bị dùng lại: SESSION_REVOKED).
 * locked: Admin khóa tài khoản (ACCOUNT_LOCKED), kèm lý do nếu có.
 * deleted: người dùng vừa xóa tài khoản (backend đã thu hồi mọi phiên).
 */
export type EndReason = 'expired' | 'revoked' | 'locked' | 'logout' | 'logout-all' | 'deleted'

const KEY = 'roommate.session'
const END_KEY = 'roommate.session.ended'
const END_DETAIL_KEY = 'roommate.session.ended.detail'
const LOCK = 'roommate.refresh'
const EARLY_MS = 30_000

function readStorage(): Session | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const s = JSON.parse(raw) as Session
    if (!s?.refreshToken || !s.user || parseUtc(s.refreshTokenExpiresAt).getTime() <= Date.now()) return null
    return s
  } catch {
    return null
  }
}

let current: Session | null = readStorage()
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

function store(next: Session | null) {
  current = next
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify(next))
    else localStorage.removeItem(KEY)
  } catch {
    // Không lưu được (chế độ riêng tư chặn): phiên chỉ sống trong tab này
  }
  emit()
}

// Tab khác đổi phiên
window.addEventListener('storage', (event) => {
  if (event.key !== KEY && event.key !== null) return
  const next = readStorage()
  if (next?.accessToken === current?.accessToken && next?.user.id === current?.user.id) return
  current = next
  emit()
})

export function getSession(): Session | null {
  return current
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useSession(): Session | null {
  return useSyncExternalStore(subscribe, getSession)
}

export function useUser(): User | null {
  return useSession()?.user ?? null
}

/** Lưu phiên sau khi đăng nhập, xác minh OTP, đổi mật khẩu hoặc làm mới token */
export function startSession(auth: AuthResponse): Session {
  const session: Session = {
    accessToken: auth.accessToken,
    accessTokenExpiresAt: auth.accessTokenExpiresAt,
    refreshToken: auth.refreshToken,
    refreshTokenExpiresAt: auth.refreshTokenExpiresAt,
    user: auth.user,
  }
  clearEndReason()
  store(session)
  return session
}

function endSession(reason: EndReason, detail?: string | null) {
  try {
    sessionStorage.setItem(END_KEY, reason)
    if (detail) sessionStorage.setItem(END_DETAIL_KEY, detail)
    else sessionStorage.removeItem(END_DETAIL_KEY)
  } catch {
    // bỏ qua
  }
  store(null)
}

/** Trang đăng nhập đọc để báo "Phiên đã hết, bạn đăng nhập lại nhé", rồi gọi clearEndReason để lần sau không báo lại */
export function peekEndReason(): EndReason | null {
  try {
    return sessionStorage.getItem(END_KEY) as EndReason | null
  } catch {
    return null
  }
}

/** Chi tiết kèm lý do kết thúc phiên (hiện chỉ có lý do khóa tài khoản) */
export function peekEndDetail(): string | null {
  try {
    return sessionStorage.getItem(END_DETAIL_KEY)
  } catch {
    return null
  }
}

export function clearEndReason() {
  try {
    sessionStorage.removeItem(END_KEY)
    sessionStorage.removeItem(END_DETAIL_KEY)
  } catch {
    // bỏ qua
  }
}

function expiringSoon(s: Session) {
  return parseUtc(s.accessTokenExpiresAt).getTime() - Date.now() < EARLY_MS
}

let refreshing: Promise<Session | null> | null = null

/**
 * Làm mới access token. `failedToken`: token vừa bị backend từ chối (nếu có).
 * Trả phiên mới, hoặc null khi phiên đã hết (đã xóa phiên).
 */
export function refreshSession(failedToken?: string): Promise<Session | null> {
  refreshing ??= runLocked(() => doRefresh(failedToken)).finally(() => (refreshing = null))
  return refreshing
}

function runLocked<T>(task: () => Promise<T>): Promise<T> {
  // navigator.locks có trên mọi trình duyệt hiện đại; trình duyệt cũ không có thì chỉ chống trùng trong một tab
  if (typeof navigator !== 'undefined' && navigator.locks) return navigator.locks.request(LOCK, task)
  return task()
}

async function doRefresh(failedToken?: string): Promise<Session | null> {
  const latest = readStorage()
  if (!latest) {
    if (current) store(null)
    return null
  }
  // Tab khác vừa làm mới xong trong lúc tab này chờ khóa: dùng luôn
  if (latest.accessToken !== failedToken && !expiringSoon(latest)) {
    if (latest.accessToken !== current?.accessToken) {
      current = latest
      emit()
    }
    return latest
  }
  try {
    return startSession(await refreshTokens(latest.refreshToken))
  } catch (error) {
    // Backend từ chối (4xx): phiên hết thật, ghi đúng lý do. Lỗi mạng, lỗi máy chủ: giữ phiên, lần sau thử lại
    if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
      if (error.code === 'ACCOUNT_LOCKED') endSession('locked', lockReason(error.serverMessage))
      else endSession(error.code === 'SESSION_REVOKED' ? 'revoked' : 'expired')
      return null
    }
    throw error
  }
}

async function getAccessToken(): Promise<string | null> {
  const s = current
  if (!s) return null
  if (!expiringSoon(s)) return s.accessToken
  try {
    return (await refreshSession(s.accessToken))?.accessToken ?? null
  } catch {
    return s.accessToken // Mất mạng: cứ gửi token cũ, request sẽ báo lỗi mạng
  }
}

configureAuth({
  getAccessToken,
  // Lỗi mạng khi làm mới thì ném ra để request báo "mất kết nối" (phiên vẫn giữ), không báo nhầm là hết phiên
  refresh: async (failedToken) => (await refreshSession(failedToken))?.accessToken ?? null,
})

/** Đăng xuất thiết bị này. Backend lỗi cũng vẫn xóa phiên trên trình duyệt */
export async function logout(): Promise<void> {
  const s = current
  endSession('logout')
  if (s) await logoutApi(s.refreshToken).catch(() => undefined)
}

/** Đăng xuất mọi thiết bị (cần mạng: lỗi thì ném ra để màn hình báo, phiên vẫn giữ) */
export async function logoutEverywhere(): Promise<void> {
  await logoutAllApi()
  endSession('logout-all')
}

/**
 * Tài khoản vừa xóa (FR-AUTH-09): backend đã thu hồi mọi phiên nên chỉ xóa phiên trên trình duyệt, không gọi đăng xuất.
 * Các tab khác thấy phiên mất qua sự kiện "storage".
 */
export function endDeletedSession() {
  endSession('deleted')
}

/**
 * Sửa thông tin người dùng đang lưu trong phiên (họ tên, số điện thoại, email) sau khi sửa hồ sơ hoặc đổi email,
 * để thanh menu và các tab khác hiện đúng ngay mà không phải đăng nhập lại. Token giữ nguyên.
 */
export function updateSessionUser(patch: Partial<Pick<User, 'fullName' | 'phone' | 'email'>>) {
  const s = current
  if (!s) return
  store({ ...s, user: { ...s.user, ...patch } })
}
