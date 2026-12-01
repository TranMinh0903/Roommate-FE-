// Các giới hạn lấy từ SRS và backend. Dùng chung cho kiểm tra form và hiển thị gợi ý,
// để khi SRS đổi số chỉ cần sửa một chỗ.

export const PAGE_SIZE = 20 // BR-21, RoomSearchService.PageSize

export const LISTING = {
  titleMin: 20,
  titleMax: 100,
  descriptionMin: 50,
  descriptionMax: 3000,
  photosMin: 3,
  photosMax: 15,
  priceMin: 300_000,
  priceMax: 50_000_000,
  depositMaxMonths: 3,
  areaMin: 5,
  areaMax: 200,
  peopleMin: 1,
  peopleMax: 10,
} as const // BR-12

export const SEARCH_RADIUS_KM = [1, 2, 3, 5, 10] as const // FR-SRCH-03, SearchValidator.RadiiKm
export const TRAVEL_MINUTES = [10, 15, 20, 30] as const // FR-SRCH-03, SearchValidator.TravelMinutes
export const MAP_PIN_LIMIT = 500 // RoomSearchService.MaxMapPins
export const SEARCH_TEXT_MAX = 200 // SearchValidator: q tối đa 200 ký tự
