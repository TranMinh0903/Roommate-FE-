// Kiểu dữ liệu tìm bạn ở ghép, khớp RoomMate.Domain/DTO/ResponseModel/RoommateResponses.cs và RequestModel/RoommateRequests.cs.
// BR-45: không response nào có số điện thoại, email, ngày sinh; chỉ có tuổi (null nếu người đó không khai ngày sinh).

import type { ProfileGender } from './auth'
import type { RoomType } from './room'
import type { PersonSummary } from './roomDetail'

/** Giới tính mong muốn của bạn ở ghép. Any hợp mọi giới tính; người có giới tính Other chỉ hợp Any (BR-42a) */
export type PreferredGender = 'Any' | 'Male' | 'Female'
/** Giờ ngủ, theo thứ tự (lệch 1 bậc mất 10 điểm) */
export type SleepSchedule = 'Early' | 'Normal' | 'Late'
/** Dẫn bạn về, theo thứ tự (lệch 1 bậc mất 5 điểm) */
export type GuestFrequency = 'Rarely' | 'Sometimes' | 'Often'
/** Trạng thái lời mời (conversations.request_status) */
export type RoommateRequestStatus = 'Pending' | 'Accepted' | 'Declined' | 'Cancelled' | 'Expired'
/** 8 tiêu chí của điểm hợp nhau, theo thứ tự bảng 12.5a */
export type RoommateCriterion = 'SleepSchedule' | 'Cleanliness' | 'Smoking' | 'Pets' | 'NoiseTolerance' | 'GuestFrequency' | 'Budget' | 'MoveInDate'

/** Cơ sở trường trong hồ sơ ở ghép (RoommateCampusSummary) */
export interface RoommateCampus {
  id: string
  schoolName: string
  schoolShortName: string | null
  name: string
}

export interface RoommateWard {
  id: number
  name: string
  provinceName: string
}

/**
 * GET/PUT /api/roommates/profile (MyRoommateProfileResponse). isSuspended: bị tạm ẩn do 5 người báo cáo (BR-36), chỉ Admin
 * gỡ được; vẫn bật được nhưng không hiện trong gợi ý. Ngày ở dạng "2026-12-20" (DateOnly).
 */
export interface MyRoommateProfile {
  userId: string
  isActive: boolean
  isSuspended: boolean
  campus: RoommateCampus | null
  provinceCode: string
  provinceName: string | null
  preferredWards: RoommateWard[]
  budgetMin: number
  budgetMax: number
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
  /** Mốc tính 60 ngày tự tắt (BR-41) */
  updatedAt: string
}

/**
 * PUT /api/roommates/profile (RoommateProfileRequest): tạo (201) hoặc sửa (200). Cần campusId hoặc ít nhất một xã/phường
 * (tối đa 5, cùng một tỉnh với trường). Gắn tối đa một trong roomId hoặc tenancyId. Tỉnh do server tự suy ra.
 */
export interface RoommateProfileInput {
  campusId: string | null
  preferredWardIds: number[]
  budgetMin: number | null
  budgetMax: number | null
  moveInDate: string | null
  preferredGender: PreferredGender
  sleepSchedule: SleepSchedule
  cleanliness: number
  noiseTolerance: number
  smokes: boolean
  hasPet: boolean
  acceptsPet: boolean
  guestFrequency: GuestFrequency
  bio: string | null
  roomId: string | null
  tenancyId: string | null
}

/** Thẻ gợi ý (RoommateCardResponse). score 0 - 100 (BR-43) */
export interface RoommateCard {
  userId: string
  fullName: string
  avatarUrl: string | null
  gender: ProfileGender | null
  age: number | null
  campus: RoommateCampus | null
  budgetMin: number
  budgetMax: number
  moveInDate: string
  hasRoom: boolean
  score: number
}

/**
 * Một tiêu chí của điểm hợp nhau (RoommateScoreLine). points làm tròn 2 chữ số (điểm tổng tính trên giá trị chưa làm tròn).
 * myValue, theirValue là chuỗi của backend: tên enum ("Early"), số ("4"), "true"/"false", "hasPet=true,acceptsPet=false",
 * "2000000-3500000" hoặc ngày "2026-12-20". src/lib/roommate.ts đổi thành chữ.
 */
export interface RoommateScoreLine {
  criterion: RoommateCriterion
  points: number
  maxPoints: number
  myValue: string
  theirValue: string
  isSame: boolean
}

/** Phòng của người "đã có phòng" (FR-RM-06). roomId có khi gắn tin đang hiển thị; lượt thuê tự quản chỉ có tên và giá */
export interface RoommateRoomCard {
  roomId: string | null
  tenancyId: string | null
  title: string
  coverImageUrl: string | null
  monthlyRent: number
  roomType: RoomType | null
  areaM2: number | null
  wardName: string | null
  provinceName: string | null
}

/** GET /api/roommates/{userId} (RoommateDetailResponse): hồ sơ công khai kèm điểm và 8 dòng chi tiết */
export interface RoommateDetail {
  userId: string
  fullName: string
  avatarUrl: string | null
  gender: ProfileGender | null
  age: number | null
  campus: RoommateCampus | null
  provinceCode: string
  provinceName: string | null
  preferredWards: RoommateWard[]
  budgetMin: number
  budgetMax: number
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
  room: RoommateRoomCard | null
  score: number
  breakdown: RoommateScoreLine[]
  updatedAt: string
}

/** Lời mời đang chờ (RoommateInvitationResponse). user là người kia: người mời (hộp received) hoặc người nhận (hộp sent) */
export interface RoommateInvitation {
  conversationId: string
  user: RoommateCard
  message: string | null
  expiresAt: string
  createdAt: string
}

export type InvitationBox = 'received' | 'sent'

/** Kết quả chấp nhận, từ chối, hủy. Chấp nhận xong mở chat bằng conversationId */
export interface RoommateInvitationAction {
  conversationId: string
  status: RoommateRequestStatus
}

/** Người mình đã ẩn khỏi gợi ý (HiddenRoommateResponse) */
export interface HiddenRoommate {
  user: PersonSummary
  hiddenAt: string
}

/** Bộ lọc thêm của gợi ý (RoommateSuggestionQuery), ngoài lọc cứng BR-42 */
export interface RoommateSuggestionQuery {
  campusId?: string | null
  budgetMin?: number | null
  budgetMax?: number | null
  hasRoom?: boolean | null
  page?: number
}
