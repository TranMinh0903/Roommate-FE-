import type { PagedResult } from '@/types/api'
import type {
  GuestFrequency,
  HiddenRoommate,
  InvitationBox,
  MyRoommateProfile,
  PreferredGender,
  RoommateCampus,
  RoommateCard,
  RoommateDetail,
  RoommateInvitation,
  RoommateInvitationAction,
  RoommateProfileInput,
  RoommateRoomCard,
  RoommateSuggestionQuery,
  RoommateWard,
  SleepSchedule,
} from '@/types/roommate'
import { containsContactInfo } from '@/lib/listing'
import { ROOMMATE } from '@/lib/rules'
import { ApiError } from '../client'
import { addText } from './chat'
import { campuses, campusProvinceCode, mockRooms, wards } from './data'
import { invalid, simulate } from './delay'
import { MOCK_PASSWORD, mutate, read, requireRole, type Db, type MockConversation, type MockRoommateProfile } from './db'
import { notify } from './notifications'
import { isMatch, score, type ScorableProfile } from './roommateScorer'
import { SAMPLE_ROOMMATES, sampleRoommateId } from './roommateSeed'

// Bản giả của RoommateService (backend, FR-RM-01 đến FR-RM-08): cùng quy tắc, cùng thứ tự kiểm tra, cùng mã lỗi.
// Lời mời là hội thoại loại Roommate trong data.conversations (giống bảng conversations): chấp nhận thì thành cuộc chat ở màn
// Tin nhắn (src/api/mock/chat.ts). Ẩn hồ sơ lưu ở data.roommateHidden, chặn dùng chung data.blocks với tin nhắn.
// Việc của RoommateJob (lời mời quá 7 ngày thành Expired, hồ sơ 60 ngày không cập nhật tự tắt) chạy lúc đọc danh sách (settle).
// Có sẵn 15 người thuê mẫu có hồ sơ (roommateSeed.ts). Lần đầu một người tạo hồ sơ, tối đa 2 người mẫu hợp với họ gửi lời mời
// để thử được hộp "Đã nhận"; nhắn tin đầu tiên cho bạn ở ghép mẫu thì họ tự trả lời (như chủ trọ giả).

const DAY = 86_400_000
const NOT_FOUND = () => new ApiError(404, 'ROOMMATE_PROFILE_NOT_FOUND')
const REQUIRED = () => new ApiError(409, 'ROOMMATE_PROFILE_REQUIRED')
/** BR-41, BR-44 (RoommateValidator.ContactInfoNotAllowed): giới thiệu, lời nhắn hiện trước khi chấp nhận lời mời */
const CONTACT_NOT_ALLOWED = 'Remove phone numbers, emails and links. You can chat in the app once a roommate invitation is accepted.'
const NOT_PENDING = () => new ApiError(409, 'ROOMMATE_INVITATION_NOT_PENDING')

/** Hôm nay theo giờ Việt Nam, dạng "2026-12-08" */
function todayVn(now = Date.now()): string {
  return new Date(now + 7 * 3_600_000).toISOString().slice(0, 10)
}

function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10)
}

/** BR-45: tuổi theo ngày Việt Nam; null nếu không khai ngày sinh */
function ageOf(dateOfBirth: string | null, now = Date.now()): number | null {
  if (!dateOfBirth) return null
  const today = todayVn(now)
  const [y, m, d] = today.split('-').map(Number)
  const [by, bm, bd] = dateOfBirth.split('-').map(Number)
  const age = y - by
  return bm > m || (bm === m && bd > d) ? age - 1 : age
}

// ---- Người thuê mẫu ----

/** Thêm người thuê mẫu và hồ sơ ở ghép của họ (một lần); chạy job (settle) */
function prepare(data: Db, now = Date.now()) {
  data.roommateProfiles ??= {}
  data.roommateHidden ??= []
  if (!data.roommatesSeeded) {
    data.roommatesSeeded = true
    const today = todayVn(now)
    const visibleRooms = mockRooms.filter((r) => r.status !== 'Hidden')
    for (const p of SAMPLE_ROOMMATES) {
      const id = sampleRoommateId(p.n)
      if (data.users.some((u) => u.id === id)) continue
      const createdAt = new Date(now - (p.updatedDaysAgo + 20) * DAY).toISOString()
      const updatedAt = new Date(now - p.updatedDaysAgo * DAY - p.n * 3_600_000).toISOString()
      data.users.push({ id, role: 'Tenant', email: p.email, fullName: p.fullName, phone: null, isVerified: true, password: MOCK_PASSWORD, createdAt })
      data.profiles[id] = {
        gender: p.gender,
        dateOfBirth: p.dateOfBirth,
        campusId: p.campus ? `0193c0de-0000-7000-8000-0000000000${p.campus}` : null,
        avatarUrl: `/images/avatars/ghep-${String(p.n).padStart(2, '0')}.svg`,
      }
      const roomId = p.roomIndex !== undefined ? visibleRooms[p.roomIndex % visibleRooms.length].id : null
      data.roommateProfiles[id] = {
        userId: id,
        isActive: true,
        suspendedAt: null,
        campusId: p.campus ? `0193c0de-0000-7000-8000-0000000000${p.campus}` : null,
        provinceCode: p.provinceCode,
        preferredWardIds: p.wards,
        budgetMin: p.budget[0],
        budgetMax: p.budget[1],
        moveInDate: addDays(today, p.moveInDays),
        preferredGender: p.preferredGender,
        sleepSchedule: p.sleep,
        cleanliness: p.cleanliness,
        noiseTolerance: p.noise,
        smokes: p.smokes,
        hasPet: p.hasPet,
        acceptsPet: p.acceptsPet,
        guestFrequency: p.guests,
        bio: p.bio,
        hasRoom: roomId !== null,
        roomId,
        tenancyId: null,
        deactivatedAt: null,
        createdAt,
        updatedAt,
      }
    }
  }
  settle(data, now)
}

/**
 * Việc của RoommateJob: lời mời đang chờ quá hạn thành Expired (BR-44); hồ sơ 60 ngày không cập nhật thì tắt (BR-41).
 * Không chạy ở chấp nhận/từ chối/hủy: ở đó lời mời quá hạn mà job chưa kịp chạy trả ROOMMATE_INVITATION_EXPIRED như backend.
 */
function settle(data: Db, now: number) {
  for (const c of data.conversations) {
    if (c.type === 'Roommate' && c.requestStatus === 'Pending' && Date.parse(c.requestExpiresAt ?? '') <= now) c.requestStatus = 'Expired'
  }
  const cutoff = now - ROOMMATE.deactivateDays * DAY
  for (const p of Object.values(data.roommateProfiles)) {
    if (p.isActive && Date.parse(p.updatedAt) <= cutoff) {
      p.isActive = false
      p.deactivatedAt = new Date(now).toISOString()
    }
  }
}

// ---- Đọc hồ sơ ----

type Viewer = { userId: string; profile: MockRoommateProfile }

function genderOf(data: Db, userId: string) {
  return data.profiles[userId]?.gender ?? null
}

function scorable(data: Db, p: MockRoommateProfile): ScorableProfile {
  return { ...p, gender: genderOf(data, p.userId) }
}

function campusOf(id: string | null): RoommateCampus | null {
  const c = campuses.find((x) => x.id === id)
  return c ? { id: c.id, schoolName: c.schoolName, schoolShortName: c.schoolShortName, name: c.name } : null
}

/** Xã/phường theo thứ tự người dùng chọn */
function wardsOf(p: MockRoommateProfile): RoommateWard[] {
  return p.preferredWardIds.flatMap((id) => {
    const w = wards.find((x) => x.id === id)
    return w ? [{ id: w.id, name: w.name, provinceName: w.provinceName }] : []
  })
}

function provinceNameOf(p: MockRoommateProfile): string | null {
  const campus = campuses.find((c) => c.id === p.campusId)
  return campus?.provinceName ?? wards.find((w) => w.id === p.preferredWardIds[0])?.provinceName ?? null
}

/** Hồ sơ đang hiển thị: đang bật, không bị tạm ẩn, chủ hồ sơ còn tài khoản */
function visibleProfile(data: Db, userId: string): MockRoommateProfile | null {
  const p = data.roommateProfiles[userId]
  return p && p.isActive && !p.suspendedAt && data.users.some((u) => u.id === userId) ? p : null
}

function blockedEitherWay(data: Db, a: string, b: string) {
  return data.blocks.some((x) => (x.blockerId === a && x.blockedId === b) || (x.blockerId === b && x.blockedId === a))
}

function hidden(data: Db, hiderId: string, targetId: string) {
  return data.roommateHidden.some((h) => h.hiderId === hiderId && h.targetId === targetId)
}

/** Gợi ý, chi tiết, gửi lời mời: người dùng phải có hồ sơ đang bật và không bị tạm ẩn */
function requireViewer(data: Db, userId: string): Viewer {
  const profile = data.roommateProfiles[userId]
  if (!profile || !profile.isActive || profile.suspendedAt) throw REQUIRED()
  return { userId, profile }
}

/** Hồ sơ người khác mà người xem được thấy: đang hiển thị, không chặn nhau (BR-31), người xem chưa ẩn (FR-RM-07) */
function findViewable(data: Db, viewerId: string, userId: string): MockRoommateProfile | null {
  if (viewerId === userId) return null
  const p = visibleProfile(data, userId)
  if (!p || blockedEitherWay(data, viewerId, userId) || hidden(data, viewerId, userId)) return null
  return p
}

function toCard(data: Db, p: MockRoommateProfile, points: number, now: number): RoommateCard {
  const user = data.users.find((u) => u.id === p.userId)!
  const extra = data.profiles[p.userId]
  return {
    userId: p.userId,
    fullName: user.fullName,
    avatarUrl: extra?.avatarUrl ?? null,
    gender: extra?.gender ?? null,
    age: ageOf(extra?.dateOfBirth ?? null, now),
    campus: campusOf(p.campusId),
    budgetMin: p.budgetMin,
    budgetMax: p.budgetMax,
    moveInDate: p.moveInDate,
    hasRoom: p.hasRoom,
    score: points,
  }
}

function toMine(p: MockRoommateProfile): MyRoommateProfile {
  return {
    userId: p.userId,
    isActive: p.isActive,
    isSuspended: p.suspendedAt !== null,
    campus: campusOf(p.campusId),
    provinceCode: p.provinceCode,
    provinceName: provinceNameOf(p),
    preferredWards: wardsOf(p),
    budgetMin: p.budgetMin,
    budgetMax: p.budgetMax,
    moveInDate: p.moveInDate,
    preferredGender: p.preferredGender,
    sleepSchedule: p.sleepSchedule,
    cleanliness: p.cleanliness,
    noiseTolerance: p.noiseTolerance,
    smokes: p.smokes,
    hasPet: p.hasPet,
    acceptsPet: p.acceptsPet,
    guestFrequency: p.guestFrequency,
    bio: p.bio,
    hasRoom: p.hasRoom,
    roomId: p.roomId,
    tenancyId: p.tenancyId,
    deactivatedAt: p.deactivatedAt,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  }
}

/** Tin phòng đang hiển thị công khai (FR-RM-06, BR-20) */
function publicRoom(roomId: string) {
  return mockRooms.find((r) => r.id === roomId && (r.status === 'Available' || r.status === 'AvailableSoon')) ?? null
}

/** Thẻ phòng chỉ khi phòng vẫn hợp lệ; không hợp lệ thì bỏ thẻ, không lỗi. Dữ liệu giả không có lượt thuê */
function roomCardOf(p: MockRoommateProfile): RoommateRoomCard | null {
  const room = p.roomId ? publicRoom(p.roomId) : null
  if (!room) return null
  return {
    roomId: room.id,
    tenancyId: null,
    title: room.title,
    coverImageUrl: room.coverImageUrl,
    monthlyRent: room.monthlyRent,
    roomType: room.roomType,
    areaM2: room.areaM2,
    wardName: room.wardName,
    provinceName: room.provinceName,
  }
}

// ---- FR-RM-01, FR-RM-02, FR-RM-06 ----

export function mockGetMine(token: string | null): Promise<MyRoommateProfile> {
  return simulate(() => {
    const user = requireRole(token, 'Tenant')
    return mutate((data) => {
      prepare(data)
      const p = data.roommateProfiles[user.id]
      if (!p) throw NOT_FOUND()
      return toMine(p)
    })
  }, 250)
}

/** BR-40: hồ sơ ở ghép cần ảnh đại diện và giới tính trong hồ sơ người dùng */
function ensureComplete(data: Db, userId: string) {
  const extra = data.profiles[userId]
  if (!extra?.avatarUrl?.trim() || !extra.gender) throw new ApiError(409, 'PROFILE_INCOMPLETE')
}

const PREFERRED: PreferredGender[] = ['Any', 'Male', 'Female']
const SLEEP: SleepSchedule[] = ['Early', 'Normal', 'Late']
const GUESTS: GuestFrequency[] = ['Rarely', 'Sometimes', 'Often']

/** Giống RoommateValidator.ValidateProfile: lỗi theo từng trường, câu tiếng Anh như backend */
function validate(input: RoommateProfileInput, today: string) {
  const errors: Record<string, string[]> = {}
  const ids = input.preferredWardIds ?? []
  if (ids.length > ROOMMATE.wardsMax) errors.preferredWardIds = [`Choose at most ${ROOMMATE.wardsMax} wards.`]
  else if (new Set(ids).size !== ids.length) errors.preferredWardIds = ['Each ward can be chosen only once.']
  else if (!input.campusId && ids.length === 0) errors.preferredWardIds = ['Choose a campus or at least one ward.']

  const inRange = (v: number | null): v is number => v !== null && Number.isFinite(v) && v >= ROOMMATE.budgetMin && v <= ROOMMATE.budgetMax
  if (!inRange(input.budgetMin)) errors.budgetMin = ['Minimum budget must be between 500,000 and 20,000,000 VND.']
  if (!inRange(input.budgetMax)) errors.budgetMax = ['Maximum budget must be between 500,000 and 20,000,000 VND.']
  else if (input.budgetMin !== null && input.budgetMin > input.budgetMax) errors.budgetMax = ['Maximum budget must not be less than the minimum budget.']

  if (!input.moveInDate) errors.moveInDate = ['Move-in date is required.']
  else if (input.moveInDate < today) errors.moveInDate = ['Move-in date cannot be in the past.']

  if (!PREFERRED.includes(input.preferredGender)) errors.preferredGender = ['Preferred gender must be one of: Any, Male, Female.']
  if (!SLEEP.includes(input.sleepSchedule)) errors.sleepSchedule = ['Sleep schedule must be one of: Early, Normal, Late.']
  if (!GUESTS.includes(input.guestFrequency)) errors.guestFrequency = ['Guest frequency must be one of: Rarely, Sometimes, Often.']
  const scale = (v: number) => Number.isInteger(v) && v >= ROOMMATE.scaleMin && v <= ROOMMATE.scaleMax
  if (!scale(input.cleanliness)) errors.cleanliness = ['Cleanliness must be between 1 and 5.']
  if (!scale(input.noiseTolerance)) errors.noiseTolerance = ['Noise tolerance must be between 1 and 5.']

  const bio = input.bio?.trim() || null
  if (bio && bio.length > ROOMMATE.bioMax) errors.bio = ['Bio must not exceed 1,000 characters.']
  else if (bio && containsContactInfo(bio)) errors.bio = [CONTACT_NOT_ALLOWED]
  if (input.roomId && input.tenancyId) errors.roomId = ['Attach either a listed room or your tenancy, not both.']
  if (Object.keys(errors).length) throw invalid(errors)
  return { bio, ids }
}

/** Tỉnh suy ra từ trường hoặc các xã/phường; xã/phường phải tồn tại và cùng tỉnh, trường cùng tỉnh với các xã/phường */
function resolveArea(input: RoommateProfileInput, ids: number[]): string {
  const errors: Record<string, string[]> = {}
  const found = ids.map((id) => wards.find((w) => w.id === id))
  const picked = found.filter((w) => w !== undefined)
  if (picked.length !== ids.length) errors.preferredWardIds = ['One or more selected wards do not exist.']
  else if (new Set(picked.map((w) => w.provinceCode)).size > 1) errors.preferredWardIds = ['All wards must be in the same province.']
  let campusProvince: string | null = null
  if (input.campusId) {
    const campus = campuses.find((c) => c.id === input.campusId && !c.isHidden)
    campusProvince = campus ? campusProvinceCode(campus) : null
    if (!campus || !campusProvince) errors.campusId = ['The selected campus does not exist.']
    else if (!Object.keys(errors).length && picked.length > 0 && campusProvince !== picked[0].provinceCode)
      errors.campusId = ['The campus must be in the same province as the chosen wards.']
  }
  if (Object.keys(errors).length) throw invalid(errors)
  return campusProvince ?? picked[0].provinceCode
}

export function mockSave(token: string | null, input: RoommateProfileInput): Promise<MyRoommateProfile> {
  return simulate(() => {
    const user = requireRole(token, 'Tenant')
    const now = Date.now()
    const result = mutate((data) => {
      prepare(data, now)
      const current = data.roommateProfiles[user.id]
      if (!current) ensureComplete(data, user.id)
      const { bio, ids } = validate(input, todayVn(now))
      const provinceCode = resolveArea(input, ids)
      // FR-RM-06: chỉ kiểm tra khi đổi phòng/lượt thuê; dữ liệu giả không có lượt thuê nào
      if (input.roomId && input.roomId !== current?.roomId && !publicRoom(input.roomId))
        throw invalid({ roomId: ['This room is not available. Choose a listing that is currently visible.'] })
      if (input.tenancyId && input.tenancyId !== current?.tenancyId) throw invalid({ tenancyId: ['You are not living in this tenancy.'] })

      const at = new Date(now).toISOString()
      // Sửa không tự bật lại hồ sơ đang tắt; updatedAt mới làm mới mốc 60 ngày của BR-41
      const next: MockRoommateProfile = {
        userId: user.id,
        isActive: current ? current.isActive : true,
        suspendedAt: current?.suspendedAt ?? null,
        campusId: input.campusId,
        provinceCode,
        preferredWardIds: ids,
        budgetMin: input.budgetMin!,
        budgetMax: input.budgetMax!,
        moveInDate: input.moveInDate!,
        preferredGender: input.preferredGender,
        sleepSchedule: input.sleepSchedule,
        cleanliness: input.cleanliness,
        noiseTolerance: input.noiseTolerance,
        smokes: input.smokes,
        hasPet: input.hasPet,
        acceptsPet: input.acceptsPet,
        guestFrequency: input.guestFrequency,
        bio,
        hasRoom: Boolean(input.roomId || input.tenancyId),
        roomId: input.roomId,
        tenancyId: input.tenancyId,
        deactivatedAt: current?.deactivatedAt ?? null,
        createdAt: current?.createdAt ?? at,
        updatedAt: at,
      }
      data.roommateProfiles[user.id] = next
      if (!current) seedInvitations(data, user.id, now)
      return toMine(next)
    })
    return result
  }, 500)
}

export function mockSetActive(token: string | null, isActive: boolean | null): Promise<MyRoommateProfile> {
  return simulate(() => {
    const user = requireRole(token, 'Tenant')
    if (typeof isActive !== 'boolean') throw invalid({ isActive: ['Say whether the profile should be on or off.'] })
    const now = new Date().toISOString()
    return mutate((data) => {
      prepare(data)
      const p = data.roommateProfiles[user.id]
      if (!p) throw NOT_FOUND()
      if (isActive) {
        // BR-40 kiểm tra lại khi bật; bật lại tính lại mốc 60 ngày. Hồ sơ bị tạm ẩn vẫn bật được nhưng không hiện trong gợi ý
        ensureComplete(data, user.id)
        p.isActive = true
        p.deactivatedAt = null
        p.updatedAt = now
      } else if (p.isActive) {
        p.isActive = false
        p.deactivatedAt = now
        p.updatedAt = now
      }
      return toMine(p)
    })
  }, 350)
}

// ---- FR-RM-03, FR-RM-04 ----

export function mockSuggestions(token: string | null, query: RoommateSuggestionQuery): Promise<PagedResult<RoommateCard>> {
  return simulate(() => {
    const user = requireRole(token, 'Tenant')
    const errors: Record<string, string[]> = {}
    const { campusId = null, budgetMin = null, budgetMax = null, hasRoom = null } = query
    if (budgetMin !== null && budgetMin < 0) errors.budgetMin = ['Minimum budget must not be negative.']
    if (budgetMax !== null && budgetMax < 0) errors.budgetMax = ['Maximum budget must not be negative.']
    else if (budgetMin !== null && budgetMax !== null && budgetMin > budgetMax) errors.budgetMax = ['Maximum budget must not be less than the minimum budget.']
    if (Object.keys(errors).length) throw invalid(errors)
    const page = Math.max(1, query.page ?? 1)
    const now = Date.now()
    return mutate((data) => {
      prepare(data, now)
      const me = requireViewer(data, user.id)
      const mine = scorable(data, me.profile)
      const ranked = Object.values(data.roommateProfiles)
        .filter((p) => findViewable(data, user.id, p.userId) !== null)
        .filter((p) => (campusId ? p.campusId === campusId : true))
        .filter((p) => (budgetMin !== null ? p.budgetMax >= budgetMin : true))
        .filter((p) => (budgetMax !== null ? p.budgetMin <= budgetMax : true))
        .filter((p) => (hasRoom !== null ? p.hasRoom === hasRoom : true))
        .filter((p) => isMatch(mine, scorable(data, p)))
        .map((p) => ({ p, points: score(mine, scorable(data, p)).total }))
        .sort((a, b) => b.points - a.points || Date.parse(b.p.updatedAt) - Date.parse(a.p.updatedAt))
      const items = ranked.slice((page - 1) * ROOMMATE.pageSize, page * ROOMMATE.pageSize).map((x) => toCard(data, x.p, x.points, now))
      return { items, page, pageSize: ROOMMATE.pageSize, totalCount: ranked.length }
    })
  }, 450)
}

export function mockDetail(token: string | null, userId: string): Promise<RoommateDetail> {
  return simulate(() => {
    const user = requireRole(token, 'Tenant')
    const now = Date.now()
    return mutate((data) => {
      prepare(data, now)
      const me = requireViewer(data, user.id)
      const them = findViewable(data, user.id, userId)
      if (!them) throw NOT_FOUND()
      const result = score(scorable(data, me.profile), scorable(data, them))
      const card = toCard(data, them, result.total, now)
      return {
        ...card,
        provinceCode: them.provinceCode,
        provinceName: provinceNameOf(them),
        preferredWards: wardsOf(them),
        preferredGender: them.preferredGender,
        sleepSchedule: them.sleepSchedule,
        cleanliness: them.cleanliness,
        noiseTolerance: them.noiseTolerance,
        smokes: them.smokes,
        hasPet: them.hasPet,
        acceptsPet: them.acceptsPet,
        guestFrequency: them.guestFrequency,
        bio: them.bio,
        room: roomCardOf(them),
        breakdown: result.items.map((i) => ({ ...i, points: Math.round(i.points * 100) / 100, isSame: i.points === i.maxPoints })),
        updatedAt: them.updatedAt,
      }
    })
  }, 350)
}

// ---- FR-RM-05 ----

function invitationsOf(data: Db): MockConversation[] {
  return data.conversations.filter((c) => c.type === 'Roommate')
}

function newInvitation(data: Db, senderId: string, recipientId: string, message: string | null, now: number): MockConversation {
  const at = new Date(now).toISOString()
  const invitation: MockConversation = {
    id: crypto.randomUUID(),
    type: 'Roommate',
    roomId: null,
    userAId: senderId,
    userBId: recipientId,
    userALastReadId: null,
    userBLastReadId: null,
    createdAt: at,
    lastMessageAt: at,
    requestStatus: 'Pending',
    requestMessage: message,
    requestExpiresAt: new Date(now + ROOMMATE.invitationDays * DAY).toISOString(),
    respondedAt: null,
  }
  data.conversations.push(invitation)
  return invitation
}

/** Lỗi 409 kèm conversationId để app mở đúng lời mời hoặc cuộc chat */
function withConversation(code: string, conversationId: string) {
  return new ApiError(409, code, { conversationId: [conversationId] })
}

function toInvitation(data: Db, c: MockConversation, other: MockRoommateProfile, me: MockRoommateProfile | undefined, now: number): RoommateInvitation {
  const points = me ? score(scorable(data, me), scorable(data, other)).total : 0
  return { conversationId: c.id, user: toCard(data, other, points, now), message: c.requestMessage ?? null, expiresAt: c.requestExpiresAt!, createdAt: c.createdAt }
}

export function mockInvite(token: string | null, recipientId: string, message: string | null): Promise<RoommateInvitation> {
  return simulate(() => {
    const user = requireRole(token, 'Tenant')
    const text = message?.trim() || null
    if (text && text.length > ROOMMATE.messageMax) throw invalid({ message: [`Message must not exceed ${ROOMMATE.messageMax} characters.`] })
    if (text && containsContactInfo(text)) throw invalid({ message: [CONTACT_NOT_ALLOWED] })
    const now = Date.now()
    // Lời mời giữa hai người đã quá hạn mà job chưa chạy: chuyển Expired trước để không chặn lời mời mới (lưu dù bước sau lỗi)
    mutate((data) => prepare(data, now))
    return mutate((data) => {
      // 1. Người gửi có hồ sơ đang bật, không bị tạm ẩn
      const me = requireViewer(data, user.id)
      // 2. Người nhận xem được và cặp qua lọc cứng BR-42
      const them = findViewable(data, user.id, recipientId)
      if (!them || !isMatch(scorable(data, me.profile), scorable(data, them))) throw NOT_FOUND()
      // 3, 4. Đã kết nối hoặc đã có lời mời đang chờ giữa hai người
      const pair = invitationsOf(data).filter(
        (c) =>
          ((c.userAId === user.id && c.userBId === recipientId) || (c.userAId === recipientId && c.userBId === user.id)) &&
          (c.requestStatus === 'Pending' || c.requestStatus === 'Accepted'),
      )
      for (const c of pair) {
        if (c.requestStatus === 'Accepted') throw withConversation('ROOMMATE_ALREADY_CONNECTED', c.id)
        throw withConversation(c.userAId === recipientId ? 'ROOMMATE_INVITATION_RECEIVED' : 'ROOMMATE_INVITATION_PENDING', c.id)
      }
      // 5. BR-44: tối đa 10 lời mời đang chờ
      const pending = invitationsOf(data).filter((c) => c.userAId === user.id && c.requestStatus === 'Pending' && Date.parse(c.requestExpiresAt!) > now)
      if (pending.length >= ROOMMATE.maxPendingSent) throw new ApiError(409, 'ROOMMATE_INVITATION_LIMIT')
      // 6. BR-44: bị chính người này từ chối thì 30 ngày sau mới mời lại
      const declinedAt = invitationsOf(data)
        .filter((c) => c.userAId === user.id && c.userBId === recipientId && c.requestStatus === 'Declined' && c.respondedAt)
        .reduce((max, c) => Math.max(max, Date.parse(c.respondedAt!)), 0)
      const until = declinedAt + ROOMMATE.reinviteDays * DAY
      if (declinedAt && until > now) throw new ApiError(409, 'ROOMMATE_REINVITE_TOO_SOON', {}, Math.ceil((until - now) / 1000))

      const invitation = newInvitation(data, user.id, recipientId, text, now)
      // FR-RM-05: báo người nhận có lời mời ở ghép
      notify(data, recipientId, 'RoommateInvitation', { name: user.fullName }, { userId: user.id, conversationId: invitation.id })
      return toInvitation(data, invitation, them, me.profile, now)
    })
  }, 450)
}

export function mockInvitations(token: string | null, box: InvitationBox | string | null): Promise<RoommateInvitation[]> {
  return simulate(() => {
    const user = requireRole(token, 'Tenant')
    const value = (box ?? '').trim().toLowerCase()
    const received = value === '' || value === 'received'
    if (!received && value !== 'sent') throw invalid({ box: ['Box must be one of: received, sent.'] })
    const now = Date.now()
    return mutate((data) => {
      prepare(data, now)
      const me = data.roommateProfiles[user.id]
      return invitationsOf(data)
        .filter((c) => c.requestStatus === 'Pending' && Date.parse(c.requestExpiresAt!) > now && !blockedEitherWay(data, c.userAId, c.userBId))
        .filter((c) => (received ? c.userBId === user.id : c.userAId === user.id))
        .flatMap((c) => {
          // Người kia đã xóa tài khoản hoặc không còn hồ sơ: bỏ qua
          const otherId = received ? c.userAId : c.userBId
          const other = data.roommateProfiles[otherId]
          return other && data.users.some((u) => u.id === otherId) ? [toInvitation(data, c, other, me, now)] : []
        })
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    })
  }, 350)
}

export function mockAnswer(token: string | null, conversationId: string, verb: 'accept' | 'decline' | 'cancel'): Promise<RoommateInvitationAction> {
  return simulate(() => {
    const user = requireRole(token, 'Tenant')
    const now = Date.now()
    const at = new Date(now).toISOString()
    // Lời mời quá hạn mà job chưa chạy: lưu trạng thái Expired rồi mới báo lỗi (mutate không lưu khi hàm ném lỗi)
    const outcome = mutate((data): RoommateInvitationAction | ApiError => {
      const c = invitationsOf(data).find((x) => x.id === conversationId)
      const bothExist = c && data.users.some((u) => u.id === c.userAId) && data.users.some((u) => u.id === c.userBId)
      if (!c || !bothExist || (c.userAId !== user.id && c.userBId !== user.id)) return new ApiError(404, 'ROOMMATE_INVITATION_NOT_FOUND')
      const asRecipient = verb !== 'cancel'
      if ((c.userBId === user.id) !== asRecipient) return new ApiError(403, 'ROOMMATE_INVITATION_FORBIDDEN')
      if (c.requestStatus !== 'Pending') return NOT_PENDING()
      if (Date.parse(c.requestExpiresAt!) <= now) {
        c.requestStatus = 'Expired'
        return new ApiError(409, 'ROOMMATE_INVITATION_EXPIRED')
      }
      if (verb === 'accept') {
        c.requestStatus = 'Accepted'
        c.respondedAt = at
        c.lastMessageAt = at
        // Lời nhắn của lời mời thành tin nhắn đầu tiên của người mời để cuộc chat có ngữ cảnh; cả hai đã đọc tin này
        if (c.requestMessage) {
          const first = addText(data, c, c.userAId, c.requestMessage, now)
          c.userALastReadId = first.id
          c.userBLastReadId = first.id
        }
        // FR-RM-05: báo người mời là lời mời đã được chấp nhận
        notify(data, c.userAId, 'RoommateInvitationAccepted', { name: user.fullName }, { userId: user.id, conversationId: c.id })
        return { conversationId: c.id, status: 'Accepted' }
      }
      if (verb === 'decline') {
        // Không báo người mời; respondedAt là mốc tính 30 ngày mời lại
        c.requestStatus = 'Declined'
        c.respondedAt = at
        return { conversationId: c.id, status: 'Declined' }
      }
      c.requestStatus = 'Cancelled'
      return { conversationId: c.id, status: 'Cancelled' }
    })
    if (outcome instanceof ApiError) throw outcome
    return outcome
  }, 400)
}

// ---- FR-RM-07 ----

export function mockHide(token: string | null, targetId: string): Promise<null> {
  return simulate(() => {
    const user = requireRole(token, 'Tenant')
    if (targetId === user.id) throw invalid({ userId: ['You cannot hide your own profile.'] })
    return mutate((data) => {
      prepare(data)
      if (!data.users.some((u) => u.id === targetId)) throw new ApiError(404, 'USER_NOT_FOUND')
      // Ẩn lại không lỗi
      if (!hidden(data, user.id, targetId)) data.roommateHidden.push({ hiderId: user.id, targetId, at: new Date().toISOString() })
      return null
    })
  }, 300)
}

export function mockUnhide(token: string | null, targetId: string): Promise<null> {
  return simulate(() => {
    const user = requireRole(token, 'Tenant')
    return mutate((data) => {
      prepare(data)
      data.roommateHidden = data.roommateHidden.filter((h) => !(h.hiderId === user.id && h.targetId === targetId))
      return null
    })
  }, 300)
}

export function mockHidden(token: string | null): Promise<HiddenRoommate[]> {
  return simulate(() => {
    const user = requireRole(token, 'Tenant')
    return read((data) =>
      (data.roommateHidden ?? [])
        .filter((h) => h.hiderId === user.id)
        .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
        .map((h) => {
          const target = data.users.find((u) => u.id === h.targetId)
          return {
            user: target
              ? { id: target.id, fullName: target.fullName, avatarUrl: data.profiles[target.id]?.avatarUrl ?? null }
              : { id: h.targetId, fullName: 'Deleted user', avatarUrl: null },
            hiddenAt: h.at,
          }
        }),
    )
  }, 300)
}

// ---- Lời mời mẫu ----

/**
 * Chỉ có trong dữ liệu giả: lần đầu một người tạo hồ sơ, tối đa 2 người thuê mẫu hợp với họ (qua lọc cứng, điểm cao nhất)
 * gửi lời mời, để hộp "Đã nhận" có cái để thử. Mỗi người chỉ nhận lời mời mẫu một lần.
 */
function seedInvitations(data: Db, userId: string, now: number) {
  data.roommateInvitesSeeded ??= []
  if (data.roommateInvitesSeeded.includes(userId)) return
  data.roommateInvitesSeeded.push(userId)
  const me = scorable(data, data.roommateProfiles[userId])
  const senders = SAMPLE_ROOMMATES.map((s) => ({ s, p: findViewable(data, userId, sampleRoommateId(s.n)) }))
    .filter((x): x is { s: (typeof SAMPLE_ROOMMATES)[number]; p: MockRoommateProfile } => x.p !== null && isMatch(me, scorable(data, x.p)))
    .map((x) => ({ ...x, points: score(me, scorable(data, x.p)).total }))
    .sort((a, b) => b.points - a.points)
    .slice(0, 2)
  senders.forEach(({ s, p }, i) => newInvitation(data, p.userId, userId, s.invite, now - (i * 5 + 3) * 60_000))
}
