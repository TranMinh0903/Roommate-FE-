// Kiểu dữ liệu phòng và danh mục, khớp DTO của backend RoomMate
// (RoomMate.Domain/DTO/ResponseModel/SearchResponses.cs, ListingResponses.cs, AdminResponses.cs).
// Tên trường viết camelCase vì ASP.NET Core trả JSON camelCase. Mã định danh (Guid) là chuỗi.
// Giá trị enum là chuỗi tiếng Anh, khớp RoomMate.Domain/Enums; chữ tiếng Việt để hiện ra nằm ở src/lib/labels.ts.

export type RoomType = 'BoardingRoom' | 'MiniApartment' | 'Dormitory' | 'WholeHouse'

/** Trạng thái phòng (BR-14) */
export type RoomStatus = 'Available' | 'AvailableSoon' | 'Rented' | 'Hidden'

/** Trạng thái duyệt tin. Không có bản nháp trên server: client giữ bản nháp, phòng được tạo khi gửi duyệt */
export type ApprovalStatus = 'PendingReview' | 'Approved' | 'Rejected' | 'Suspended'

/** Giới tính được ở */
export type GenderRestriction = 'Any' | 'Male' | 'Female'

/** Phương tiện khi lọc theo thời gian đi (BR-22) */
export type TravelMode = 'walk' | 'bike' | 'motorbike'

/** Khoảng cách và thời gian đi (ước tính) tới một cơ sở trường. Thời gian là null khi backend chưa tính xong (BR-24) */
export interface CampusTravel {
  campusId: string
  schoolName: string
  schoolShortName: string | null
  campusName: string
  /** Khoảng cách đường chim bay, mét */
  straightLineMeters: number
  walkMinutes: number | null
  bikeMinutes: number | null
  motorbikeMinutes: number | null
}

/** Thẻ phòng trong kết quả tìm kiếm, tin đã lưu, phòng đã xem (RoomCardResponse) */
export interface RoomSummary {
  id: string
  title: string
  coverImageUrl: string | null
  roomType: RoomType
  areaM2: number
  /** Giá thuê mỗi tháng, đồng */
  monthlyRent: number
  maxOccupants: number
  genderRestriction: GenderRestriction
  status: RoomStatus
  /** Ngày phòng trống (yyyy-MM-dd), có khi status là AvailableSoon */
  availableFrom: string | null
  propertyId: string
  addressLine: string
  wardName: string
  provinceName: string
  latitude: number
  longitude: number
  ratingAverage: number
  ratingCount: number
  /** Đang được đẩy tin, hiện nhãn "Nổi bật" (FR-BOOST-03) */
  isFeatured: boolean
  /** Lần cập nhật gần nhất, ISO 8601 (UTC) */
  updatedAt: string
  /** Chỉ có khi đang lọc theo một cơ sở trường */
  campus?: CampusTravel | null
}

/** Một ghim trên bản đồ = một dãy trọ có phòng khớp bộ lọc (MapPinResponse) */
export interface MapPin {
  propertyId: string
  propertyName: string
  latitude: number
  longitude: number
  /** Giá thấp nhất trong các phòng khớp bộ lọc */
  minRent: number
  roomCount: number
  hasFeatured: boolean
}

/** Cơ sở trường (CampusResponse) */
export interface Campus {
  id: string
  schoolName: string
  /** Tên viết tắt, ví dụ "ĐH FPT". Có thể trống */
  schoolShortName: string | null
  schoolLogoUrl: string | null
  /** Tên cơ sở, ví dụ "Cơ sở 1" */
  name: string
  address: string
  wardId: number
  wardName: string
  provinceName: string
  latitude: number
  longitude: number
  isHidden: boolean
}

/** Tỉnh/thành phố (ProvinceResponse, GET /api/locations/provinces) */
export interface Province {
  code: string
  name: string
  kind: 'City' | 'Province'
}

/** Xã/phường của một tỉnh (WardResponse, GET /api/locations/provinces/{code}/wards), chỉ những xã/phường còn dùng */
export interface Ward {
  id: number
  code: string
  name: string
  kind: 'Ward' | 'Commune' | 'SpecialZone'
}

/** Tiện ích (AmenityResponse). `name` là tiếng Anh, tên tiếng Việt lấy theo `code` ở src/lib/labels.ts */
export interface Amenity {
  id: number
  code: string
  name: string
  icon: string | null
}
