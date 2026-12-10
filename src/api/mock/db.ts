import type { PayoutAccount, ProfileGender, User } from '@/types/auth'
import type { ChatMessage } from '@/types/chat'
import type { AppNotification } from '@/types/notification'
import type { Appointment, PersonSummary } from '@/types/roomDetail'
import type { GuestFrequency, PreferredGender, RoommateRequestStatus, SleepSchedule } from '@/types/roommate'
import { ApiError } from '../client'
import { APPOINTMENT_LIFECYCLE, DELETED_ACCOUNT_REUSE_HOURS } from '@/lib/rules'
import { mockRooms } from './data'
import { buildListingSeed, type MockListing, type MockProperty } from './listingSeed'

// "Cơ sở dữ liệu" của chế độ dữ liệu giả: tài khoản, phiên đăng nhập, tin đã lưu, phòng đã xem, lịch hẹn, tin nhắn.
// Lưu ở localStorage để tải lại trang vẫn còn đăng nhập. Xóa key `roommate.mock.db` (hoặc gọi resetMockDb trong Console) để làm lại từ đầu.
//
// Tài khoản mẫu (mật khẩu đều là Matkhau@123):
//   sinhvien@roommate.vn  hoặc 0901 234 567  · Người thuê
//   chutro@roommate.vn    hoặc 0912 345 678  · Chủ trọ (chủ hai dãy trọ, xem src/api/mock/landlord.ts)
// Mã OTP luôn là 123456.

export const MOCK_PASSWORD = 'Matkhau@123'
/** Người thuê mẫu sinhvien@roommate.vn: có sẵn tin đã lưu, lịch hẹn và hội thoại mẫu */
export const SAMPLE_TENANT_ID = '0193c0de-3000-7000-8000-000000000001'
/** Chủ trọ mẫu chutro@roommate.vn: chủ hai dãy trọ (src/api/mock/landlord.ts), có sẵn lịch xem phòng và hội thoại mẫu */
export const SAMPLE_LANDLORD_ID = '0193c0de-3000-7000-8000-000000000002'

/**
 * Người thuê giả đặt lịch xem phòng của chủ trọ mẫu (lịch hẹn, hội thoại mẫu). Không đăng nhập được; tên hiện trong lịch hẹn
 * và trong Tin nhắn của chủ trọ mẫu (src/api/mock/chat.ts tra tên ở đây).
 */
export const SAMPLE_VIEWERS: PersonSummary[] = [
  'Lê Quốc Bảo',
  'Nguyễn Thu Hà',
  'Phạm Gia Huy',
  'Võ Ngọc Trâm',
  'Trần Đức Thịnh',
  'Đỗ Khánh Linh',
  'Bùi Hoàng Long',
  'Hồ Bảo Ngọc',
  'Lý Thanh Tùng',
  'Đặng Mai Phương',
  'Phan Minh Khôi',
].map((fullName, i) => ({ id: `0193c0de-5000-7000-8000-${String(i + 1).padStart(12, '0')}`, fullName, avatarUrl: null }))
export const MOCK_OTP = '123456'

const ACCESS_MINUTES = 15
const REFRESH_DAYS = 30
/** Otp.ValiditySeconds của backend: mã sống 60 giây */
export const OTP_VALID_SECONDS = 60
export const OTP_RESEND_SECONDS = 60

export type MockUser = User & {
  password: string
  createdAt: string
  /** Số lần sai mật khẩu liên tiếp và lúc hết khóa đăng nhập (BR: 5 lần sai khóa 15 phút, LoginSettings của backend) */
  failedLogins?: number
  loginLockedUntil?: string
  /** Mã người dùng Google, Facebook đã gắn (users.google_id, users.facebook_id; FR-AUTH-10) */
  googleId?: string
  facebookId?: string
}

type OtpTicket = { email: string; expiresAt: string; resendAt: string; sends: number; attempts: number }

/**
 * Hội thoại giả (src/api/mock/chat.ts). RoomInquiry: userA là người thuê, userB là chủ trọ của phòng.
 * Roommate: lời mời ở ghép (src/api/mock/roommates.ts), userA là người mời, userB là người nhận; chỉ thành cuộc chat khi
 * requestStatus = Accepted (BR-45).
 */
export type MockConversation = {
  id: string
  type: 'RoomInquiry' | 'Roommate'
  /** null với hội thoại ở ghép */
  roomId: string | null
  userAId: string
  userBId: string
  userALastReadId: number | null
  userBLastReadId: number | null
  createdAt: string
  lastMessageAt: string
  /** Bên kia (chủ trọ giả, bạn ở ghép mẫu) đã tự trả lời một lần chưa */
  autoReplied?: boolean
  requestStatus?: RoommateRequestStatus
  requestMessage?: string | null
  requestExpiresAt?: string
  respondedAt?: string | null
}

/** Hồ sơ ở ghép giả (bảng roommate_profiles), theo id người dùng */
export type MockRoommateProfile = {
  userId: string
  isActive: boolean
  /** Bị tạm ẩn do báo cáo (BR-36) */
  suspendedAt: string | null
  campusId: string | null
  provinceCode: string
  preferredWardIds: number[]
  budgetMin: number
  budgetMax: number
  /** "2026-12-20" */
  moveInDate: string
  preferredGender: PreferredGender
  sleepSchedule: SleepSchedule
  cleanliness: number
  noiseTolerance: number
  smokes: boolean
  hasPet: boolean
  acceptsPet: boolean
  guestFrequency: GuestFrequency
  bio: string | null
  hasRoom: boolean
  roomId: string | null
  tenancyId: string | null
  deactivatedAt: string | null
  createdAt: string
  updatedAt: string
}

export type Db = {
  users: MockUser[]
  /** Đăng ký chưa xác minh: tài khoản nằm trong users với isVerified = false */
  registerOtps: OtpTicket[]
  resetOtps: OtpTicket[]
  accessTokens: Record<string, { userId: string; expiresAt: string }>
  refreshTokens: Record<string, { userId: string; expiresAt: string; revoked?: boolean }>
  saved: Record<string, { roomId: string; at: string }[]>
  viewed: Record<string, { roomId: string; at: string }[]>
  /** Đã thêm lịch hẹn mẫu cho người thuê mẫu chưa (src/api/mock/appointments.ts) */
  appointmentsSeeded?: boolean
  /** Đã thêm lịch xem phòng mẫu cho chủ trọ mẫu chưa */
  landlordAppointmentsSeeded?: boolean
  appointments: Appointment[]
  /** Bản cũ chỉ có { id, roomId, tenantId }: src/api/mock/chat.ts tự nâng cấp khi đọc */
  conversations: MockConversation[]
  messages: ChatMessage[]
  /** Ai chặn ai (BR-31) */
  blocks: { blockerId: string; blockedId: string; at: string }[]
  /** Đã thêm hội thoại mẫu cho người thuê mẫu chưa */
  chatSeeded?: boolean
  /** Đã thêm hội thoại mẫu của người thuê giả với chủ trọ mẫu chưa */
  landlordChatSeeded?: boolean
  /** Phần hồ sơ ngoài User (giới tính, ngày sinh, trường, ảnh), theo id người dùng: src/api/mock/users.ts */
  profiles: Record<string, { gender: ProfileGender | null; dateOfBirth: string | null; campusId: string | null; avatarUrl: string | null }>
  /** Mã xác nhận đổi email, theo email mới */
  emailChangeOtps: OtpTicket[]
  /** Tài khoản nhận tiền theo id người dùng (FR-AUTH-07) */
  payoutAccounts: Record<string, PayoutAccount>
  /**
   * Tài khoản đã xóa (BR-08). Backend xóa mềm và bộ lọc truy vấn bỏ qua dòng đã xóa; ở đây chuyển hẳn ra khỏi `users` cho
   * giống vậy (đăng nhập báo sai tài khoản, token hết dùng được), chỉ giữ email, số điện thoại để chặn đăng ký lại 24 giờ.
   */
  deletedUsers: { id: string; email: string; phone: string | null; deletedAt: string }[]
  /** Hồ sơ ở ghép theo id người dùng (src/api/mock/roommates.ts) */
  roommateProfiles: Record<string, MockRoommateProfile>
  /** Ai ẩn hồ sơ ở ghép của ai (user_blocks kind = HideRoommate) */
  roommateHidden: { hiderId: string; targetId: string; at: string }[]
  /** Đã thêm những người thuê mẫu có hồ sơ ở ghép chưa */
  roommatesSeeded?: boolean
  /** Người đã nhận lời mời mẫu (sau lần đầu tạo hồ sơ) */
  roommateInvitesSeeded?: string[]
  /**
   * Dãy trọ và phòng do chủ trọ quản lý (src/api/mock/listings.ts). Có sẵn hai dãy của chủ trọ mẫu (src/api/mock/listingSeed.ts);
   * tìm kiếm, chi tiết phòng, đặt lịch đọc phòng của các dãy này từ đây thay cho phòng sinh sẵn trong data.ts.
   */
  listingProperties: MockProperty[]
  listingRooms: MockListing[]
  /** Lượt xem, lượt bấm Hiện số của phòng trong listingRooms (thống kê FR-LIST-08); viewer: "u:<id>" hoặc "d:<mã thiết bị>" */
  roomEvents: { roomId: string; type: 'View' | 'PhoneReveal'; viewer: string; at: string }[]
  /** Lần dùng AI viết mô tả (thời điểm), theo id chủ trọ: hạn mức 10 lượt mỗi ngày (BR-70, src/api/mock/ai.ts) */
  aiDescriptionUses: Record<string, string[]>
  /** Trung tâm thông báo (src/api/mock/notifications.ts), mọi người dùng chung một danh sách */
  notifications: MockNotification[]
  /** Người dùng đã được thêm thông báo mẫu */
  notificationsSeeded?: string[]
}

export type MockNotification = AppNotification & { userId: string }

const KEY = 'roommate.mock.db'

function seed(): Db {
  const createdAt = '2025-08-15T03:00:00Z'
  return {
    users: [
      {
        id: SAMPLE_TENANT_ID,
        role: 'Tenant',
        email: 'sinhvien@roommate.vn',
        fullName: 'Trần Minh Anh',
        phone: '+84901234567',
        isVerified: true,
        password: MOCK_PASSWORD,
        createdAt,
      },
      {
        id: SAMPLE_LANDLORD_ID,
        role: 'Landlord',
        email: 'chutro@roommate.vn',
        fullName: 'Nguyễn Thị Lan',
        phone: '+84912345678',
        isVerified: true,
        password: MOCK_PASSWORD,
        createdAt,
      },
    ],
    registerOtps: [],
    resetOtps: [],
    accessTokens: {},
    refreshTokens: {},
    // Người thuê mẫu đã lưu sẵn vài tin, trong đó một tin đã bị ẩn
    saved: {
      '0193c0de-3000-7000-8000-000000000001': [4, 11, 19, 27, 36, mockRooms.length - 1].map((i, n) => ({
        roomId: mockRooms[i].id,
        at: new Date(Date.now() - (n * 2 + 1) * 86_400_000).toISOString(),
      })),
    },
    viewed: {},
    appointments: [],
    conversations: [],
    messages: [],
    blocks: [],
    profiles: {},
    emailChangeOtps: [],
    payoutAccounts: {},
    deletedUsers: [],
    roommateProfiles: {},
    roommateHidden: [],
    ...(() => {
      const listings = buildListingSeed(SAMPLE_LANDLORD_ID)
      return { listingProperties: listings.properties, listingRooms: listings.rooms }
    })(),
    roomEvents: [],
    aiDescriptionUses: {},
    notifications: [],
  }
}

let db: Db | null = null

function load(): Db {
  if (db) return db
  try {
    const raw = localStorage.getItem(KEY)
    db = raw ? { ...seed(), ...(JSON.parse(raw) as Partial<Db>) } : seed()
  } catch {
    db = seed()
  }
  return db
}

/** Đọc dữ liệu mới nhất (tab khác có thể vừa ghi), sửa, rồi lưu lại */
export function mutate<T>(change: (data: Db) => T): T {
  db = null
  const data = load()
  const result = change(data)
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
  } catch {
    // Không lưu được thì vẫn chạy tiếp trong bộ nhớ
  }
  return result
}

export function read<T>(pick: (data: Db) => T): T {
  db = null
  return pick(load())
}

export function resetMockDb() {
  localStorage.removeItem(KEY)
  db = null
}

// Gõ resetMockDb() trong Console của trình duyệt để xóa dữ liệu giả
if (import.meta.env.DEV) (window as unknown as { resetMockDb: () => void }).resetMockDb = resetMockDb

// ---- Token ----

const later = (ms: number) => new Date(Date.now() + ms).toISOString()

export function issueTokens(data: Db, user: MockUser) {
  const accessToken = `mock-access.${crypto.randomUUID()}`
  const refreshToken = `mock-refresh.${crypto.randomUUID()}`
  const accessTokenExpiresAt = later(ACCESS_MINUTES * 60_000)
  const refreshTokenExpiresAt = later(REFRESH_DAYS * 86_400_000)
  // Bỏ token đã hết hạn cho gọn
  const now = Date.now()
  for (const [t, v] of Object.entries(data.accessTokens)) if (Date.parse(v.expiresAt) < now) delete data.accessTokens[t]
  for (const [t, v] of Object.entries(data.refreshTokens)) if (Date.parse(v.expiresAt) < now) delete data.refreshTokens[t]
  data.accessTokens[accessToken] = { userId: user.id, expiresAt: accessTokenExpiresAt }
  data.refreshTokens[refreshToken] = { userId: user.id, expiresAt: refreshTokenExpiresAt }
  const { password: _p, createdAt: _c, failedLogins: _f, loginLockedUntil: _l, googleId: _g, facebookId: _fb, ...publicUser } = user
  return { accessToken, accessTokenExpiresAt, refreshToken, refreshTokenExpiresAt, user: publicUser }
}

/** Người dùng của access token; sai hoặc hết hạn thì 401 giống backend */
export function userOf(token: string | null): MockUser {
  const user = read((data) => {
    const entry = token ? data.accessTokens[token] : undefined
    if (!entry || Date.parse(entry.expiresAt) < Date.now()) return null
    return data.users.find((u) => u.id === entry.userId) ?? null
  })
  if (!user) throw new ApiError(401, 'UNAUTHORIZED')
  return user
}

/** Kiểm tra vai trò giống [Authorize(Roles = ...)] */
export function requireRole(token: string | null, ...roles: MockUser['role'][]): MockUser {
  const user = userOf(token)
  if (!roles.includes(user.role)) throw new ApiError(403, 'FORBIDDEN')
  return user
}

/** Email hoặc số điện thoại thuộc một tài khoản vừa xóa chưa quá 24 giờ (UserRepository.IsRecentlyDeletedAsync) */
export function isRecentlyDeleted(data: Db, email: string, phone: string | null): boolean {
  const since = Date.now() - DELETED_ACCOUNT_REUSE_HOURS * 3_600_000
  return data.deletedUsers.some((u) => Date.parse(u.deletedAt) > since && (u.email === email || (phone !== null && u.phone === phone)))
}

// ---- Lịch hẹn ----

/**
 * Đổi trạng thái lịch hẹn theo giờ như AppointmentStatusJob của backend (BR-33): lịch Chờ xác nhận tới giờ hẹn mà chưa
 * được xác nhận thành Hết hạn; lịch Đã xác nhận thành Đã diễn ra sau giờ hẹn 2 giờ. Gọi trong mutate() trước khi đọc lịch.
 */
export function settleAppointments(data: Db, now = Date.now()) {
  const completeAfter = APPOINTMENT_LIFECYCLE.completeAfterHours * 3_600_000
  for (const a of data.appointments) {
    const at = Date.parse(a.scheduledAt)
    const next = a.status === 'Pending' && at <= now ? 'Expired' : a.status === 'Confirmed' && at <= now - completeAfter ? 'Completed' : null
    if (next) {
      a.status = next
      a.updatedAt = new Date(now).toISOString()
    }
  }
}
