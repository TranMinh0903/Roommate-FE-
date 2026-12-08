import type { LandlordTenancyGroup } from '@/types/tenancy'
import { currentAccessToken, request, USE_MOCK } from './client'
import { mockLandlordTenancies } from './mock/listings'

// Lượt thuê (TenanciesController.cs). Hiện FE mới dùng:
//   GET /api/landlord/tenancies?propertyId=   → LandlordTenancyGroup[]  chỉ Chủ trọ: lượt thuê đang hoạt động theo dãy trọ (FR-TEN-07),
//                                              dãy không có lượt thuê nào thì không có trong danh sách.
// Dãy trọ của tôi dùng để biết phòng nào đang có người thuê: không mở lại, không xóa được (BR-14, BR-17).

export async function getLandlordTenancies(propertyId?: string, signal?: AbortSignal): Promise<LandlordTenancyGroup[]> {
  if (USE_MOCK) return mockLandlordTenancies(await currentAccessToken(), propertyId)
  return request<LandlordTenancyGroup[]>('/landlord/tenancies', { query: { propertyId }, signal })
}
