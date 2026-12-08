import { ApiError, currentAccessToken, request, USE_MOCK } from './client'
import { simulate } from './mock/delay'
import { userOf } from './mock/db'

// Báo cáo nội dung (ChatController.cs, FR-RPT-01, FR-CHAT-04): POST /api/reports { targetType, targetId, reason, description? }
// (cần đăng nhập). targetType: Room, User, Review, Message, Conversation, RoommateProfile. Mô tả tối đa 1.000 ký tự.
// Đã có báo cáo đang mở cho cùng nội dung thì 409 REPORT_EXISTS (BR-36).

export const REPORT_REASONS = ['FakeOrScam', 'WrongInformation', 'AlreadyRented', 'Inappropriate', 'Other'] as const
export type ReportReason = (typeof REPORT_REASONS)[number]

export type ReportTarget = 'Room' | 'User' | 'Review' | 'Message' | 'Conversation' | 'RoommateProfile'

export const REPORT_DESCRIPTION_MAX = 1000

const mockReported = new Set<string>()

async function report(targetType: ReportTarget, targetId: string, reason: ReportReason, description: string | null): Promise<void> {
  if (USE_MOCK) {
    const token = await currentAccessToken()
    await simulate(() => {
      const user = userOf(token)
      const key = `${user.id}/${targetType}/${targetId}`
      if (mockReported.has(key)) throw new ApiError(409, 'REPORT_EXISTS')
      mockReported.add(key)
    }, 400)
    return
  }
  await request('/reports', { method: 'POST', json: { targetType, targetId, reason, description } })
}

export function reportRoom(roomId: string, reason: ReportReason, description: string | null): Promise<void> {
  return report('Room', roomId, reason, description)
}

/** Báo cáo cả cuộc trò chuyện (FR-CHAT-04): chỉ người trong hội thoại báo cáo được */
export function reportConversation(conversationId: string, reason: ReportReason, description: string | null): Promise<void> {
  return report('Conversation', conversationId, reason, description)
}

/** Báo cáo hồ sơ ở ghép (FR-RM-07): targetId là id người dùng chủ hồ sơ. 5 người khác nhau báo cáo thì hồ sơ tạm ẩn (BR-36) */
export function reportRoommateProfile(userId: string, reason: ReportReason, description: string | null): Promise<void> {
  return report('RoommateProfile', userId, reason, description)
}
