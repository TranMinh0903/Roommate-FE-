// Dãy trọ và phòng của chủ trọ (LandlordListingsController.cs, FR-LIST-01 đến FR-LIST-08), danh mục địa chỉ (CatalogController.cs).
// Khớp RoomMate.Domain/DTO/ResponseModel/ListingResponses.cs và RequestModel/ListingRequests.cs.

import type { ApprovalStatus, GenderRestriction, RoomStatus, RoomType } from './room'
import type { FeeBillingType, RoomImage, WaterBillingType } from './roomDetail'

/** Tỉnh, thành phố (ProvinceResponse). kind: City (thành phố trực thuộc trung ương) hoặc Province */
export interface Province {
  code: string
  name: string
  kind: 'City' | 'Province'
}

/** Xã, phường đang dùng (WardResponse). kind: Ward, Commune, SpecialZone */
export interface Ward {
  id: number
  code: string
  name: string
  kind: 'Ward' | 'Commune' | 'SpecialZone'
}

/** Dãy trọ của chủ trọ (PropertyResponse). Giá điện nước, phí dịch vụ áp dụng cho mọi phòng trong dãy (BR-16) */
export interface LandlordProperty {
  id: string
  name: string
  addressLine: string
  wardId: number
  wardName: string
  provinceCode: string
  provinceName: string
  /** Xã/phường của dãy đã bị sáp nhập: sửa dãy vẫn giữ được, chọn lại thì chỉ chọn được xã/phường đang dùng */
  wardIsRetired: boolean
  latitude: number
  longitude: number
  /** Đồng mỗi kWh */
  electricityPrice: number
  waterPrice: number
  waterBillingType: WaterBillingType
  internetFee: number
  internetBillingType: FeeBillingType
  trashFee: number
  trashBillingType: FeeBillingType
  parkingFee: number
  parkingBillingType: FeeBillingType
  /** "23:00"; null là giờ giấc tự do */
  curfewTime: string | null
  sharedWithLandlord: boolean
  allowPets: boolean
  /** Số phòng chưa xóa trong dãy */
  roomCount: number
  createdAt: string
  updatedAt: string
}

/** Thân POST/PUT /api/landlord/properties (PropertyRequest). Sửa phải gửi đủ mọi trường */
export interface PropertyInput {
  name: string
  addressLine: string
  wardId: number | null
  latitude: number | null
  longitude: number | null
  electricityPrice: number | null
  waterPrice: number | null
  waterBillingType: WaterBillingType
  internetFee: number | null
  internetBillingType: FeeBillingType
  trashFee: number | null
  trashBillingType: FeeBillingType
  parkingFee: number | null
  parkingBillingType: FeeBillingType
  /** "HH:mm" 24 giờ; null là giờ giấc tự do */
  curfewTime: string | null
  sharedWithLandlord: boolean
  allowPets: boolean
}

/** Lý do Admin từ chối tin (BR-18) */
export type RejectionReason = 'WrongPhotos' | 'WrongInformation' | 'Violation' | 'Duplicate' | 'Other'

/** Phòng nhìn từ phía chủ trọ (RoomResponse): có trạng thái duyệt và lý do từ chối (FR-LIST-03) */
export interface LandlordRoom {
  id: string
  propertyId: string
  propertyName: string
  title: string
  roomCode: string | null
  roomType: RoomType
  areaM2: number
  floor: number | null
  maxOccupants: number
  genderRestriction: GenderRestriction
  monthlyRent: number
  deposit: number
  description: string
  /** Ảnh đầu tiên là ảnh bìa */
  images: RoomImage[]
  amenityIds: number[]
  status: RoomStatus
  /** yyyy-MM-dd, có khi status là AvailableSoon */
  availableFrom: string | null
  approvalStatus: ApprovalStatus
  rejectionReasons: RejectionReason[]
  rejectionNote: string | null
  submittedAt: string
  reviewedAt: string | null
  /** Lần chủ trọ sửa tin, đổi trạng thái hoặc xác nhận còn trống gần nhất (BR-15 tính 30 và 45 ngày từ mốc này) */
  lastConfirmedAt: string
  ratingAverage: number
  ratingCount: number
  /** Đang được đẩy tin tới lúc này (FR-BOOST) */
  boostEndsAt: string | null
  createdAt: string
  updatedAt: string
}

/**
 * Thân POST /api/landlord/properties/{id}/rooms và PUT /api/landlord/rooms/{id} (RoomRequest). Sửa phải gửi đủ mọi trường.
 * status, availableFrom chỉ dùng khi tạo (Available hoặc AvailableSoon kèm ngày); khi sửa backend bỏ qua, đổi bằng PATCH status.
 */
export interface RoomInput {
  title: string
  roomCode: string | null
  roomType: RoomType | null
  areaM2: number | null
  floor: number | null
  maxOccupants: number | null
  genderRestriction: GenderRestriction
  monthlyRent: number | null
  deposit: number | null
  description: string
  images: RoomImage[]
  amenityIds: number[]
  status?: Extract<RoomStatus, 'Available' | 'AvailableSoon'>
  availableFrom?: string | null
}

/** Lọc GET /api/landlord/rooms */
export interface LandlordRoomsQuery {
  propertyId?: string
  approvalStatus?: ApprovalStatus
  status?: RoomStatus
}

/** Số liệu của một khoảng thời gian (RoomStatsPeriod) */
export interface RoomStatsPeriod {
  views: number
  phoneReveals: number
  saves: number
  chats: number
  appointments: number
}

/** FR-LIST-08 (RoomStatsResponse): 7 và 30 ngày tính lùi từ generatedAt, kèm tổng lượt lưu hiện có */
export interface RoomStats {
  roomId: string
  generatedAt: string
  last7Days: RoomStatsPeriod
  last30Days: RoomStatsPeriod
  totalSaves: number
}
