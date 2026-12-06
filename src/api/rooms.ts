import type { PagedResult } from '@/types/api'
import type { MapPin, RoomSummary } from '@/types/room'
import type { Conversation } from '@/types/chat'
import type { Appointment, CostEstimate, RoomDetail, RoomReviews } from '@/types/roomDetail'
import type { RoomSearchQuery } from '@/types/search'
import { currentAccessToken, request, USE_MOCK } from './client'
import { mockStartConversation } from './mock/chat'
import { delay } from './mock/delay'
import * as mockDetail from './mock/rooms'
import { mockMapPins, mockSearchRooms } from './mock/search'

// Tìm phòng (RoomsController.cs), không cần đăng nhập:
//   GET /api/rooms      → PagedResult<RoomSummary>  20 phòng mỗi trang
//   GET /api/rooms/map  → MapPin[]                  cùng bộ lọc, mỗi dãy trọ một ghim, tối đa 500
// Tham số và quy tắc kết hợp: xem RoomSearchQuery trong src/types/search.ts.
//
// Trang chi tiết phòng:
//   GET  /api/rooms/{id}                     → RoomDetail (khách xem được; đăng nhập thì có isSaved và được ghi vào "Đã xem")
//   POST /api/rooms/{id}/phone               → { phone }  chỉ Người thuê (BR-25)
//   GET  /api/rooms/{id}/cost-estimate       ?occupants&electricityKwh&waterM3 → CostEstimate
//   GET  /api/rooms/{id}/reviews?page=       → RoomReviews, 20 mỗi trang
//   POST /api/rooms/{id}/appointments        { scheduledAt (có múi giờ), note? } → Appointment, chỉ Người thuê
//   POST /api/rooms/{id}/conversations       → Conversation (đã có thì trả hội thoại cũ), chỉ Người thuê

export function searchRooms(query: RoomSearchQuery, signal?: AbortSignal): Promise<PagedResult<RoomSummary>> {
  if (USE_MOCK) return delay(mockSearchRooms(query))
  return request<PagedResult<RoomSummary>>('/rooms', { query: { ...query }, signal })
}

export function getMapPins(query: Omit<RoomSearchQuery, 'page' | 'sort'>, signal?: AbortSignal): Promise<MapPin[]> {
  if (USE_MOCK) return delay(mockMapPins(query), 250)
  return request<MapPin[]>('/rooms/map', { query: { ...query }, signal })
}

/** Trang chủ: vài phòng mới nhất trong 2 km quanh một cơ sở trường (tin đang đẩy đứng trước, BR-92) */
export async function getLatestRooms(params: { campusId: string; limit?: number }): Promise<RoomSummary[]> {
  const page = await searchRooms({ campusId: params.campusId, radiusKm: 2, sort: 'newest' })
  return page.items.slice(0, params.limit ?? 4)
}

/** Trang chủ: tổng số phòng đang cho thuê (lấy totalCount của trang kết quả đầu) */
export async function countRooms(query: RoomSearchQuery = {}): Promise<number> {
  return (await searchRooms(query)).totalCount
}

export async function getRoomDetail(id: string, signal?: AbortSignal): Promise<RoomDetail> {
  if (USE_MOCK) return mockDetail.mockRoomDetail(id, await currentAccessToken())
  return request<RoomDetail>(`/rooms/${id}`, { signal })
}

export async function revealPhone(id: string): Promise<string> {
  if (USE_MOCK) return (await mockDetail.mockRevealPhone(id, await currentAccessToken())).phone
  return (await request<{ phone: string }>(`/rooms/${id}/phone`, { method: 'POST' })).phone
}

export function getCostEstimate(
  id: string,
  params: { occupants: number; electricityKwh?: number; waterM3?: number },
  signal?: AbortSignal,
): Promise<CostEstimate> {
  if (USE_MOCK) return mockDetail.mockCostEstimate(id, params.occupants, params.electricityKwh, params.waterM3)
  return request<CostEstimate>(`/rooms/${id}/cost-estimate`, { query: params, signal })
}

export function getRoomReviews(id: string, page = 1): Promise<RoomReviews> {
  if (USE_MOCK) return mockDetail.mockRoomReviews(id, page)
  return request<RoomReviews>(`/rooms/${id}/reviews`, { query: { page } })
}

/** `scheduledAt`: ISO có múi giờ, ví dụ 2026-12-05T09:30:00+07:00 (backend từ chối giờ không ghi múi giờ) */
export async function createAppointment(roomId: string, scheduledAt: string, note: string | null): Promise<Appointment> {
  if (USE_MOCK) return mockDetail.mockCreateAppointment(roomId, await currentAccessToken(), scheduledAt, note)
  return request<Appointment>(`/rooms/${roomId}/appointments`, { method: 'POST', json: { scheduledAt, note } })
}

export async function startConversation(roomId: string): Promise<Conversation> {
  if (USE_MOCK) return mockStartConversation(roomId, await currentAccessToken())
  return request<Conversation>(`/rooms/${roomId}/conversations`, { method: 'POST' })
}
