// Trang chi tiết phòng, đánh giá, ước tính chi phí, lịch hẹn, tin đã lưu.
// Khớp RoomMate.Domain/DTO/ResponseModel: SearchResponses.cs, ReviewResponses.cs, AppointmentResponses.cs, ChatResponses.cs.

import type { PagedResult } from './api'
import type { Amenity, CampusTravel, GenderRestriction, RoomStatus, RoomSummary, RoomType } from './room'

/** Nước: theo m³, theo đầu người, hoặc khoán theo phòng */
export type WaterBillingType = 'PerCubicMeter' | 'PerPerson' | 'FixedPerRoom'
/** Internet, rác, gửi xe: theo phòng hoặc theo đầu người */
export type FeeBillingType = 'PerRoom' | 'PerPerson'

/** Bảng giá và điều kiện chung của dãy trọ (BR-16) */
export interface PublicProperty {
  id: string
  name: string
  addressLine: string
  wardId: number
  wardName: string
  provinceCode: string
  provinceName: string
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
  /** "22:30" hoặc null (giờ giấc tự do) */
  curfewTime: string | null
  sharedWithLandlord: boolean
  allowPets: boolean
}

/** Chủ trọ nhìn từ người xem. Số điện thoại chỉ lấy qua nút Hiện số (BR-25) */
export interface PublicLandlord {
  id: string
  fullName: string
  avatarUrl: string | null
  joinedAt: string
  activeListings: number
  ratingAverage: number
  ratingCount: number
}

export interface RoomImage {
  publicId: string
  url: string
}

export interface RoomDetail {
  id: string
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
  images: RoomImage[]
  amenities: Amenity[]
  status: RoomStatus
  availableFrom: string | null
  ratingAverage: number
  ratingCount: number
  isFeatured: boolean
  /** Người đang đăng nhập đã lưu tin này chưa (khách luôn false) */
  isSaved: boolean
  updatedAt: string
  property: PublicProperty
  landlord: PublicLandlord
  /** Các cơ sở trường trong 10 km quanh dãy trọ (BR-22) */
  travelTimes: CampusTravel[]
}

/** Một dòng trong ước tính chi phí. `item`: Rent, Electricity, Water, Internet, Trash, Parking */
export interface CostLine {
  item: 'Rent' | 'Electricity' | 'Water' | 'Internet' | 'Trash' | 'Parking'
  amount: number
  /** Câu tiếng Anh của backend, FE không hiện */
  note: string
}

export interface CostEstimate {
  occupants: number
  electricityKwh: number
  waterM3: number
  /** Nước tính theo m³ mà người dùng chưa nhập số m³: backend giả định 4 m³ mỗi người */
  waterAssumed: boolean
  lines: CostLine[]
  total: number
  /** Làm tròn lên tới 1.000 đ */
  perPerson: number
}

export interface PersonSummary {
  id: string
  fullName: string
  avatarUrl: string | null
}

export interface Review {
  id: string
  roomId: string
  reviewer: PersonSummary
  rating: number
  comment: string
  landlordReply: string | null
  landlordRepliedAt: string | null
  isHidden: boolean
  hiddenReason: string | null
  canEdit: boolean
  createdAt: string
  updatedAt: string
}

export interface RoomReviews {
  summary: {
    average: number
    count: number
    /** Số đánh giá theo từng mức sao, key "1" đến "5" */
    distribution: Record<string, number>
  }
  reviews: PagedResult<Review>
}

export type AppointmentStatus = 'Pending' | 'Confirmed' | 'Rejected' | 'Cancelled' | 'Expired' | 'Completed'

export interface Appointment {
  id: string
  roomId: string
  roomTitle: string
  roomCoverImageUrl: string | null
  propertyName: string
  addressLine: string
  wardName: string
  provinceName: string
  tenant: PersonSummary
  landlord: PersonSummary
  scheduledAt: string
  note: string | null
  status: AppointmentStatus
  confirmedAt: string | null
  rejectReason: string | null
  cancelReason: string | null
  cancelledById: string | null
  createdAt: string
  updatedAt: string
}

/** Chỉ cần id để mở trang Tin nhắn; các trường khác dùng khi làm màn chat */
export interface Conversation {
  id: string
  type: string
}

/** Tin đã lưu hoặc phòng đã xem. isAvailable = false: tin đã gỡ hoặc ngừng hiển thị (BR-37) */
export interface SavedRoom {
  room: RoomSummary
  isAvailable: boolean
  /** Lúc lưu, hoặc lúc xem gần nhất */
  at: string
}
