import type { PagedResult } from '@/types/api'
import type { MapPin, RoomSummary } from '@/types/room'
import type { RoomSearchQuery } from '@/types/search'
import { request, USE_MOCK } from './client'
import { delay } from './mock/delay'
import { mockMapPins, mockSearchRooms } from './mock/search'

// Tìm phòng (RoomsController.cs), không cần đăng nhập:
//   GET /api/rooms      → PagedResult<RoomSummary>  20 phòng mỗi trang
//   GET /api/rooms/map  → MapPin[]                  cùng bộ lọc, mỗi dãy trọ một ghim, tối đa 500
// Tham số và quy tắc kết hợp: xem RoomSearchQuery trong src/types/search.ts.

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
