import type { SavedRoom } from '@/types/roomDetail'
import { currentAccessToken, request, USE_MOCK } from './client'
import * as mock from './mock/rooms'

// Tin đã lưu và phòng đã xem (RoomsController.cs), cần đăng nhập:
//   GET    /api/users/me/saved-rooms            → SavedRoom[]  mới lưu trước; tin đã gỡ có isAvailable = false
//   PUT    /api/users/me/saved-rooms/{roomId}   lưu (tối đa 200, BR-37); lưu lại tin đã lưu không lỗi
//   DELETE /api/users/me/saved-rooms/{roomId}   bỏ lưu
//   GET    /api/users/me/viewed-rooms           → SavedRoom[]  50 phòng xem gần nhất (FR-SRCH-10)

export async function getSavedRooms(): Promise<SavedRoom[]> {
  if (USE_MOCK) return mock.mockSavedRooms(await currentAccessToken())
  return request<SavedRoom[]>('/users/me/saved-rooms')
}

export async function getViewedRooms(): Promise<SavedRoom[]> {
  if (USE_MOCK) return mock.mockViewedRooms(await currentAccessToken())
  return request<SavedRoom[]>('/users/me/viewed-rooms')
}

export async function saveRoom(roomId: string): Promise<void> {
  if (USE_MOCK) return void (await mock.mockSaveRoom(roomId, await currentAccessToken()))
  await request<null>(`/users/me/saved-rooms/${roomId}`, { method: 'PUT' })
}

export async function unsaveRoom(roomId: string): Promise<void> {
  if (USE_MOCK) return void (await mock.mockUnsaveRoom(roomId, await currentAccessToken()))
  await request<null>(`/users/me/saved-rooms/${roomId}`, { method: 'DELETE' })
}
