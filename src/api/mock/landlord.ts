import type { LandlordProperty, LandlordRoom } from '@/types/listing'
import { campuses, mockRooms, type MockRoom } from './data'
import { read, SAMPLE_LANDLORD_ID, type Db } from './db'
import type { MockListing, MockProperty } from './listingSeed'
import { wardInfo } from './locations'

// Dãy trọ và phòng do chủ trọ quản lý trong chế độ dữ liệu giả. Mọi chỗ cần biết phòng hay dãy trọ nào là của chủ trọ nào
// (tìm kiếm, chi tiết phòng, đặt lịch, lịch xem phòng, tin nhắn, Dãy trọ của tôi, Đăng phòng) đều lấy từ file này.
//
// Chủ trọ mẫu chutro@roommate.vn (Nguyễn Thị Lan, "Cô Lan") sở hữu hai dãy "Cô Lan" gần ĐH Khoa học Tự nhiên đã sinh sẵn trong
// data.ts. Từ khi có Dãy trọ của tôi, hai dãy này (và mọi dãy, phòng chủ trọ tạo thêm) nằm trong cơ sở dữ liệu giả
// (db.listingProperties, db.listingRooms; dữ liệu ban đầu ở listingSeed.ts) để sửa, đổi trạng thái, xóa được. allMockRooms()
// ghép các phòng này với phòng sinh sẵn của chủ trọ giả khác, nên tìm kiếm, chi tiết phòng, đặt lịch và chat luôn khớp với
// những gì chủ trọ vừa sửa: phòng Đã duyệt còn trống thì tìm thấy, phòng Chờ duyệt hay Ẩn thì không (BR-11, BR-20).

export { SAMPLE_LANDLORD_ID }

/** Mã các dãy trọ sinh sẵn trong data.ts thuộc chủ trọ mẫu */
export const SAMPLE_LANDLORD_PROPERTY_IDS: ReadonlySet<string> = new Set(
  mockRooms.filter((r) => r.propertyName.endsWith('Cô Lan') && r.wardName === campuses[2].wardName).map((r) => r.propertyId),
)

/** Các phòng sinh sẵn của chủ trọ mẫu, theo thứ tự trong mockRooms (lịch xem phòng, hội thoại mẫu dùng các phòng này) */
export const sampleLandlordRooms: MockRoom[] = mockRooms.filter((r) => SAMPLE_LANDLORD_PROPERTY_IDS.has(r.propertyId))

// ---- Chuyển dữ liệu trong db sang dạng API trả về ----

export function activeProperty(data: Db, id: string): MockProperty | undefined {
  return data.listingProperties.find((p) => p.id === id && !p.deletedAt)
}

export function activeListing(data: Db, id: string): MockListing | undefined {
  const room = data.listingRooms.find((r) => r.id === id && !r.deletedAt)
  return room && activeProperty(data, room.propertyId) ? room : undefined
}

/** PropertyResponse */
export function toPropertyResponse(data: Db, p: MockProperty): LandlordProperty {
  const { landlordId: _l, deletedAt: _d, ...rest } = p
  const ward = wardInfo(p.wardId) ?? { wardName: '', provinceCode: '', provinceName: '' }
  const roomCount = data.listingRooms.filter((r) => r.propertyId === p.id && !r.deletedAt).length
  return { ...rest, ...ward, wardIsRetired: false, roomCount }
}

/** RoomResponse */
export function toRoomResponse(data: Db, r: MockListing): LandlordRoom {
  const { deletedAt: _d, activeTenancy: _t, baseStats: _s, ...rest } = r
  const property = data.listingProperties.find((p) => p.id === r.propertyId)
  return { ...rest, propertyName: property?.name ?? '' }
}

/** Phòng của chủ trọ ở dạng phòng giả dùng chung cho tìm kiếm, chi tiết phòng, tin nhắn */
function toMockRoom(r: MockListing, p: MockProperty): MockRoom {
  const ward = wardInfo(p.wardId)
  return {
    id: r.id,
    title: r.title,
    coverImageUrl: r.images[0]?.url ?? null,
    roomType: r.roomType,
    areaM2: r.areaM2,
    monthlyRent: r.monthlyRent,
    maxOccupants: r.maxOccupants,
    genderRestriction: r.genderRestriction,
    status: r.status,
    availableFrom: r.availableFrom,
    propertyId: p.id,
    addressLine: p.addressLine,
    wardName: ward?.wardName ?? '',
    provinceName: ward?.provinceName ?? '',
    latitude: p.latitude,
    longitude: p.longitude,
    ratingAverage: r.ratingAverage,
    ratingCount: r.ratingCount,
    isFeatured: r.boostEndsAt !== null && Date.parse(r.boostEndsAt) > Date.now(),
    updatedAt: r.updatedAt,
    campus: null,
    propertyName: p.name,
    amenityIds: r.amenityIds,
    hasCurfew: p.curfewTime !== null,
    sharedWithLandlord: p.sharedWithLandlord,
    allowPets: p.allowPets,
    approvalStatus: r.approvalStatus,
  }
}

/**
 * Mọi phòng của dữ liệu giả: phòng sinh sẵn của chủ trọ giả, cộng phòng chưa xóa trong db.listingRooms (kể cả Chờ duyệt, Ẩn:
 * nơi gọi tự lọc theo approvalStatus, status giống backend).
 */
export function allMockRooms(data: Db): MockRoom[] {
  const managed = new Set(data.listingProperties.map((p) => p.id))
  const fixed = mockRooms.filter((r) => !managed.has(r.propertyId) && !SAMPLE_LANDLORD_PROPERTY_IDS.has(r.propertyId))
  const own: MockRoom[] = []
  for (const r of data.listingRooms) {
    const p = activeProperty(data, r.propertyId)
    if (p && !r.deletedAt) own.push(toMockRoom(r, p))
  }
  return [...own, ...fixed]
}

/** Tìm một phòng giả theo mã. includeDeleted: cả phòng đã xóa (tin đã lưu, hội thoại cũ vẫn hiện thẻ phòng) */
export function findMockRoom(data: Db, id: string, includeDeleted = false): MockRoom | undefined {
  const own = data.listingRooms.find((r) => r.id === id)
  if (own) {
    const p = data.listingProperties.find((x) => x.id === own.propertyId)
    if (!p || (!includeDeleted && (own.deletedAt || p.deletedAt))) return undefined
    return toMockRoom(own, p)
  }
  return mockRooms.find((r) => r.id === id)
}

/** Phòng đã bị xóa (chính phòng hoặc cả dãy) */
export function isDeletedRoom(data: Db, id: string): boolean {
  const own = data.listingRooms.find((r) => r.id === id)
  if (!own) return false
  return Boolean(own.deletedAt || data.listingProperties.find((p) => p.id === own.propertyId)?.deletedAt)
}

/** Chủ trọ của phòng: phòng trong db theo dãy trọ, phòng sinh sẵn thì null (nơi gọi tự đặt chủ trọ giả) */
export function ownerOf(data: Db, room: MockRoom): string | null {
  return data.listingProperties.find((p) => p.id === room.propertyId)?.landlordId ?? null
}

/** Bản đọc nhanh (không ghi) của các hàm trên */
export function readMockRoom(id: string, includeDeleted = false): MockRoom | undefined {
  return read((data) => findMockRoom(data, id, includeDeleted))
}

/**
 * Bản nháp mẫu của chủ trọ mẫu. Bản nháp tin đăng nằm ở trình duyệt chứ không ở dữ liệu giả hay backend (FR-LIST-03,
 * src/features/listing/drafts.ts); ở chế độ dữ liệu giả, lần đầu chủ trọ mẫu mở danh sách bản nháp thì có sẵn bản này
 * (phòng P301 đã nhập thông tin nhưng chưa có ảnh) để Dãy trọ của tôi có đủ trạng thái "Nháp" như thiết kế.
 */
export const SAMPLE_DRAFT = {
  landlordId: SAMPLE_LANDLORD_ID,
  propertyId: '0193c0de-1000-7000-8000-000000000021',
  room: {
    title: 'Phòng gác lửng có ban công nhỏ, gần chợ',
    roomCode: 'P301',
    floor: '3',
    areaM2: '24',
    maxOccupants: 2,
    monthlyRent: '3000000',
    deposit: '3000000',
    amenityIds: [1, 3, 13],
  },
} as const
