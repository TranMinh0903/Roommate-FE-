import type { PagedResult } from '@/types/api'
import type {
  HiddenRoommate,
  InvitationBox,
  MyRoommateProfile,
  RoommateCard,
  RoommateDetail,
  RoommateInvitation,
  RoommateInvitationAction,
  RoommateProfileInput,
  RoommateSuggestionQuery,
} from '@/types/roommate'
import { currentAccessToken, request, USE_MOCK } from './client'
import * as mock from './mock/roommates'

// Tìm bạn ở ghép (RoommatesController.cs, FR-RM-01 đến FR-RM-08), chỉ Người thuê (vai trò khác: 403 FORBIDDEN):
//   GET    /api/roommates/profile                  → MyRoommateProfile; chưa có hồ sơ: 404 ROOMMATE_PROFILE_NOT_FOUND
//   PUT    /api/roommates/profile                  RoommateProfileInput → MyRoommateProfile (201 tạo, 200 sửa)
//                                                   Lỗi: PROFILE_INCOMPLETE (409, thiếu ảnh đại diện hoặc giới tính), VALIDATION_FAILED
//   PATCH  /api/roommates/profile/active           { isActive } → MyRoommateProfile; bật lại kiểm tra lại PROFILE_INCOMPLETE
//   GET    /api/roommates/suggestions?campusId&budgetMin&budgetMax&hasRoom&page → PagedResult<RoommateCard>
//                                                   điểm cao nhất trước, 20 mỗi trang. Hồ sơ mình tắt/tạm ẩn: 409 ROOMMATE_PROFILE_REQUIRED
//   GET    /api/roommates/{userId}                 → RoommateDetail (điểm + 8 dòng chi tiết). 404 ROOMMATE_PROFILE_NOT_FOUND
//   POST   /api/roommates/{userId}/invitations     { message? } → RoommateInvitation (201). Lỗi theo thứ tự kiểm tra:
//                                                   ROOMMATE_PROFILE_REQUIRED, ROOMMATE_PROFILE_NOT_FOUND (không qua lọc cứng),
//                                                   ROOMMATE_ALREADY_CONNECTED (+ conversationId), ROOMMATE_INVITATION_RECEIVED
//                                                   (+ conversationId), ROOMMATE_INVITATION_PENDING, ROOMMATE_INVITATION_LIMIT,
//                                                   ROOMMATE_REINVITE_TOO_SOON (+ retryAfterSeconds)
//   GET    /api/roommates/invitations?box=received|sent → RoommateInvitation[] chỉ lời mời đang chờ, mới nhất trước
//   POST   /api/roommates/invitations/{conversationId}/accept|decline|cancel → RoommateInvitationAction
//                                                   Lỗi: ROOMMATE_INVITATION_NOT_FOUND, ROOMMATE_INVITATION_FORBIDDEN,
//                                                   ROOMMATE_INVITATION_NOT_PENDING, ROOMMATE_INVITATION_EXPIRED
//   POST   /api/roommates/{userId}/hide            ẩn khỏi gợi ý (làm lại không lỗi); DELETE cùng đường dẫn để bỏ ẩn
//   GET    /api/roommates/hidden                   → HiddenRoommate[]
// Lời mời được chấp nhận thành cuộc chat loại Roommate ở /api/conversations/{conversationId} (màn Tin nhắn).
// Chặn: blockUser trong src/api/chat.ts. Báo cáo hồ sơ: reportRoommateProfile trong src/api/reports.ts.
// Mã lỗi kèm conversationId nằm ở ApiError.fieldErrors.conversationId[0] (invitationConversationId bên dưới).

export async function getMyRoommateProfile(signal?: AbortSignal): Promise<MyRoommateProfile> {
  if (USE_MOCK) return mock.mockGetMine(await currentAccessToken())
  return request<MyRoommateProfile>('/roommates/profile', { signal })
}

export async function saveRoommateProfile(input: RoommateProfileInput): Promise<MyRoommateProfile> {
  if (USE_MOCK) return mock.mockSave(await currentAccessToken(), input)
  return request<MyRoommateProfile>('/roommates/profile', { method: 'PUT', json: input })
}

export async function setRoommateProfileActive(isActive: boolean): Promise<MyRoommateProfile> {
  if (USE_MOCK) return mock.mockSetActive(await currentAccessToken(), isActive)
  return request<MyRoommateProfile>('/roommates/profile/active', { method: 'PATCH', json: { isActive } })
}

export async function getRoommateSuggestions(query: RoommateSuggestionQuery = {}, signal?: AbortSignal): Promise<PagedResult<RoommateCard>> {
  if (USE_MOCK) return mock.mockSuggestions(await currentAccessToken(), query)
  const { campusId, budgetMin, budgetMax, hasRoom, page } = query
  return request<PagedResult<RoommateCard>>('/roommates/suggestions', { query: { campusId, budgetMin, budgetMax, hasRoom, page }, signal })
}

export async function getRoommate(userId: string, signal?: AbortSignal): Promise<RoommateDetail> {
  if (USE_MOCK) return mock.mockDetail(await currentAccessToken(), userId)
  return request<RoommateDetail>(`/roommates/${userId}`, { signal })
}

export async function inviteRoommate(userId: string, message: string | null): Promise<RoommateInvitation> {
  if (USE_MOCK) return mock.mockInvite(await currentAccessToken(), userId, message)
  return request<RoommateInvitation>(`/roommates/${userId}/invitations`, { method: 'POST', json: { message } })
}

export async function getRoommateInvitations(box: InvitationBox, signal?: AbortSignal): Promise<RoommateInvitation[]> {
  if (USE_MOCK) return mock.mockInvitations(await currentAccessToken(), box)
  return request<RoommateInvitation[]>('/roommates/invitations', { query: { box }, signal })
}

export type InvitationVerb = 'accept' | 'decline' | 'cancel'

export async function answerRoommateInvitation(conversationId: string, verb: InvitationVerb): Promise<RoommateInvitationAction> {
  if (USE_MOCK) return mock.mockAnswer(await currentAccessToken(), conversationId, verb)
  return request<RoommateInvitationAction>(`/roommates/invitations/${conversationId}/${verb}`, { method: 'POST' })
}

export async function hideRoommate(userId: string): Promise<void> {
  if (USE_MOCK) {
    await mock.mockHide(await currentAccessToken(), userId)
    return
  }
  await request<null>(`/roommates/${userId}/hide`, { method: 'POST' })
}

export async function unhideRoommate(userId: string): Promise<void> {
  if (USE_MOCK) {
    await mock.mockUnhide(await currentAccessToken(), userId)
    return
  }
  await request<null>(`/roommates/${userId}/hide`, { method: 'DELETE' })
}

export async function getHiddenRoommates(signal?: AbortSignal): Promise<HiddenRoommate[]> {
  if (USE_MOCK) return mock.mockHidden(await currentAccessToken())
  return request<HiddenRoommate[]>('/roommates/hidden', { signal })
}

/** conversationId đi kèm lỗi ROOMMATE_ALREADY_CONNECTED, ROOMMATE_INVITATION_RECEIVED, ROOMMATE_INVITATION_PENDING */
export function invitationConversationId(error: unknown): string | null {
  if (typeof error !== 'object' || error === null || !('fieldErrors' in error)) return null
  const fields = (error as { fieldErrors: Record<string, string[]> }).fieldErrors
  return fields.conversationId?.[0] ?? null
}
