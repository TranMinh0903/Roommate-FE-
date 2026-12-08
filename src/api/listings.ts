import type { LandlordProperty, LandlordRoom, LandlordRoomsQuery, PropertyInput, RoomInput, RoomStats } from '@/types/listing'
import type { RoomStatus } from '@/types/room'
import { currentAccessToken, request, USE_MOCK } from './client'
import * as mock from './mock/listings'

// Dãy trọ và phòng của chủ trọ đang đăng nhập (LandlordListingsController.cs, FR-LIST-01 đến FR-LIST-08), chỉ Chủ trọ:
//   POST   /api/landlord/properties              PropertyInput → LandlordProperty (201)
//   GET    /api/landlord/properties              → LandlordProperty[]  dãy mới tạo đứng trước
//   GET    /api/landlord/properties/{id}         → LandlordProperty
//   PUT    /api/landlord/properties/{id}         PropertyInput (gửi đủ mọi trường) → LandlordProperty
//                                                BR-11: đổi địa chỉ (số nhà, xã/phường) hoặc vị trí ghim đưa mọi phòng Đã duyệt của dãy
//                                                về Chờ duyệt; đổi giá điện nước, phí, nội quy thì không.
//   DELETE /api/landlord/properties/{id}         xóa mềm dãy cùng mọi phòng. Lỗi: ACTIVE_TENANCY (409, còn lượt thuê hoạt động)
//   POST   /api/landlord/properties/{id}/rooms   RoomInput → LandlordRoom (201)  tạo phòng và gửi duyệt (bắt đầu ở Chờ duyệt);
//                                                status khi tạo: Available hoặc AvailableSoon kèm availableFrom (trong 60 ngày tới)
//   GET    /api/landlord/rooms?propertyId=&approvalStatus=&status= → LandlordRoom[]  mới cập nhật đứng trước
//   GET    /api/landlord/rooms/{id}              → LandlordRoom
//   GET    /api/landlord/rooms/{id}/stats        → RoomStats  lượt xem, hiện số, lưu, chat, lịch hẹn trong 7 và 30 ngày (FR-LIST-08)
//   PUT    /api/landlord/rooms/{id}              RoomInput (gửi đủ; status bị bỏ qua) → LandlordRoom
//                                                BR-11: tin Đã duyệt sửa tiêu đề, mô tả, giá thuê, tiền cọc hoặc ảnh thì về Chờ duyệt;
//                                                sửa tiện ích, mã phòng, diện tích, tầng... thì không. BR-18: tin Bị từ chối sửa là gửi lại.
//   PATCH  /api/landlord/rooms/{id}/status       { status, availableFrom } → LandlordRoom  không cần duyệt lại (BR-14).
//                                                Lỗi: ACTIVE_TENANCY (409) khi mở lại phòng đang có lượt thuê
//   POST   /api/landlord/rooms/{id}/confirm-available → LandlordRoom  "Vẫn còn trống" (BR-15): tin tự ẩn hiện lại, không cần duyệt
//   DELETE /api/landlord/rooms/{id}              xóa mềm. Lỗi: ACTIVE_TENANCY (409)
// Lỗi chung: VALIDATION_FAILED (400, câu theo trường), PROFILE_INCOMPLETE (403, BR-10: chưa xác minh email, thiếu họ tên hoặc
// số điện thoại; chỉ khi tạo, sửa), PROPERTY_NOT_FOUND / ROOM_NOT_FOUND (404, kể cả của chủ trọ khác).
// Backend không lưu bản nháp: tin chỉ có trên server từ lúc gửi duyệt (FR-LIST-03).

export async function getProperties(signal?: AbortSignal): Promise<LandlordProperty[]> {
  if (USE_MOCK) return mock.mockGetProperties(await currentAccessToken())
  return request<LandlordProperty[]>('/landlord/properties', { signal })
}

export async function getProperty(id: string, signal?: AbortSignal): Promise<LandlordProperty> {
  if (USE_MOCK) return mock.mockGetProperty(await currentAccessToken(), id)
  return request<LandlordProperty>(`/landlord/properties/${id}`, { signal })
}

export async function createProperty(input: PropertyInput): Promise<LandlordProperty> {
  if (USE_MOCK) return mock.mockCreateProperty(await currentAccessToken(), input)
  return request<LandlordProperty>('/landlord/properties', { method: 'POST', json: input })
}

export async function updateProperty(id: string, input: PropertyInput): Promise<LandlordProperty> {
  if (USE_MOCK) return mock.mockUpdateProperty(await currentAccessToken(), id, input)
  return request<LandlordProperty>(`/landlord/properties/${id}`, { method: 'PUT', json: input })
}

export async function deleteProperty(id: string): Promise<void> {
  if (USE_MOCK) await mock.mockDeleteProperty(await currentAccessToken(), id)
  else await request<null>(`/landlord/properties/${id}`, { method: 'DELETE' })
}

export async function createRoom(propertyId: string, input: RoomInput): Promise<LandlordRoom> {
  if (USE_MOCK) return mock.mockCreateRoom(await currentAccessToken(), propertyId, input)
  return request<LandlordRoom>(`/landlord/properties/${propertyId}/rooms`, { method: 'POST', json: input })
}

export async function getMyRooms(query: LandlordRoomsQuery = {}, signal?: AbortSignal): Promise<LandlordRoom[]> {
  if (USE_MOCK) return mock.mockGetRooms(await currentAccessToken(), query)
  return request<LandlordRoom[]>('/landlord/rooms', { query: { ...query }, signal })
}

export async function getMyRoom(id: string, signal?: AbortSignal): Promise<LandlordRoom> {
  if (USE_MOCK) return mock.mockGetRoom(await currentAccessToken(), id)
  return request<LandlordRoom>(`/landlord/rooms/${id}`, { signal })
}

export async function getRoomStats(id: string, signal?: AbortSignal): Promise<RoomStats> {
  if (USE_MOCK) return mock.mockRoomStats(await currentAccessToken(), id)
  return request<RoomStats>(`/landlord/rooms/${id}/stats`, { signal })
}

export async function updateRoom(id: string, input: RoomInput): Promise<LandlordRoom> {
  if (USE_MOCK) return mock.mockUpdateRoom(await currentAccessToken(), id, input)
  return request<LandlordRoom>(`/landlord/rooms/${id}`, { method: 'PUT', json: input })
}

/** `availableFrom` (yyyy-MM-dd) bắt buộc khi status là AvailableSoon */
export async function updateRoomStatus(id: string, status: RoomStatus, availableFrom: string | null = null): Promise<LandlordRoom> {
  if (USE_MOCK) return mock.mockUpdateRoomStatus(await currentAccessToken(), id, status, availableFrom)
  return request<LandlordRoom>(`/landlord/rooms/${id}/status`, { method: 'PATCH', json: { status, availableFrom } })
}

export async function confirmRoomAvailable(id: string): Promise<LandlordRoom> {
  if (USE_MOCK) return mock.mockConfirmRoomAvailable(await currentAccessToken(), id)
  return request<LandlordRoom>(`/landlord/rooms/${id}/confirm-available`, { method: 'POST' })
}

export async function deleteRoom(id: string): Promise<void> {
  if (USE_MOCK) await mock.mockDeleteRoom(await currentAccessToken(), id)
  else await request<null>(`/landlord/rooms/${id}`, { method: 'DELETE' })
}
