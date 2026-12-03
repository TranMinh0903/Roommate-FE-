import { ApiError, currentAccessToken, request, USE_MOCK } from './client'
import { simulate } from './mock/delay'
import { userOf } from './mock/db'

// Báo cáo nội dung (ChatController.cs, FR-RPT): POST /api/reports { targetType, targetId, reason, description? } (cần đăng nhập).
// Đã có báo cáo đang mở cho cùng nội dung thì 409 REPORT_EXISTS.

export const REPORT_REASONS = ['FakeOrScam', 'WrongInformation', 'AlreadyRented', 'Inappropriate', 'Other'] as const
export type ReportReason = (typeof REPORT_REASONS)[number]

const mockReported = new Set<string>()

export async function reportRoom(roomId: string, reason: ReportReason, description: string | null): Promise<void> {
  if (USE_MOCK) {
    const token = await currentAccessToken()
    await simulate(() => {
      const user = userOf(token)
      const key = `${user.id}/${roomId}`
      if (mockReported.has(key)) throw new ApiError(409, 'REPORT_EXISTS')
      mockReported.add(key)
    }, 400)
    return
  }
  await request('/reports', { method: 'POST', json: { targetType: 'Room', targetId: roomId, reason, description } })
}
