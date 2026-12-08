import type { GenderRestriction, RoomType } from '@/types/room'
import { currentAccessToken, request, USE_MOCK } from './client'
import { mockWriteDescription } from './mock/ai'

// Tính năng AI (AiController.cs, FR-AI). Hiện FE dùng:
//   POST /api/ai/listing-description   ListingDescriptionRequest → { description, remainingToday }  chỉ Chủ trọ (FR-AI-03)
//        Bản nháp mô tả bằng tiếng Anh, 100-300 từ, chỉ dùng thông tin đã nhập và thông tin của dãy trọ (BR-75); gọi lại để "Viết lại".
//        Lỗi: VALIDATION_FAILED (propertyId, roomType, areaM2 0-1.000, monthlyRent 1-100.000.000, maxOccupants 1-20, deposit >= 0),
//        PROPERTY_NOT_FOUND (404), AI_QUOTA_EXCEEDED (429, hết 10 lượt hôm nay, retryAfterSeconds tới 0:00 giờ Việt Nam),
//        AI_UNAVAILABLE (503, Gemini lỗi hoặc bản nháp không đạt: không trừ lượt, BR-73).
// Backend không có API xem số lượt còn lại: chỉ biết sau mỗi lần gọi (remainingToday).

export interface ListingDescriptionRequest {
  propertyId: string
  roomType: RoomType
  areaM2: number
  floor: number | null
  maxOccupants: number
  genderRestriction: GenderRestriction
  monthlyRent: number
  deposit: number | null
  amenityIds: number[]
}

export interface ListingDescriptionResponse {
  description: string
  remainingToday: number
}

export async function writeListingDescription(input: ListingDescriptionRequest): Promise<ListingDescriptionResponse> {
  if (USE_MOCK) return mockWriteDescription(await currentAccessToken(), input)
  return request<ListingDescriptionResponse>('/ai/listing-description', { method: 'POST', json: input })
}
