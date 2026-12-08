import { campuses, mockRooms, type MockRoom } from './data'
import { SAMPLE_LANDLORD_ID } from './db'

// Chủ trọ mẫu chutro@roommate.vn (Nguyễn Thị Lan, "Cô Lan") sở hữu những phòng nào. Mọi chỗ cần biết phòng hay dãy trọ nào là của
// chủ trọ mẫu (chi tiết phòng, lịch xem phòng, tin nhắn, sau này Dãy trọ của tôi, Đăng phòng) đều lấy từ file này.
//
// Không tạo danh sách phòng riêng: chủ trọ mẫu sở hữu các dãy trọ đã sinh sẵn trong data.ts (mockRooms), nên tìm kiếm, chi tiết
// phòng, đặt lịch và chat vẫn khớp nhau. Hiện là hai dãy tên "Cô Lan" gần ĐH Khoa học Tự nhiên (5 phòng). Các dãy "Cô Lan" khác
// vẫn là chủ trọ giả không đăng nhập được. Muốn thêm dãy cho chủ trọ mẫu thì sửa điều kiện lọc ở SAMPLE_LANDLORD_PROPERTY_IDS.

export { SAMPLE_LANDLORD_ID }

/** Mã các dãy trọ (propertyId) của chủ trọ mẫu */
export const SAMPLE_LANDLORD_PROPERTY_IDS: ReadonlySet<string> = new Set(
  mockRooms.filter((r) => r.propertyName.endsWith('Cô Lan') && r.wardName === campuses[2].wardName).map((r) => r.propertyId),
)

/** Các phòng của chủ trọ mẫu, theo thứ tự trong mockRooms */
export const sampleLandlordRooms: MockRoom[] = mockRooms.filter((r) => SAMPLE_LANDLORD_PROPERTY_IDS.has(r.propertyId))

/** Mã các phòng của chủ trọ mẫu */
export const SAMPLE_LANDLORD_ROOM_IDS: ReadonlySet<string> = new Set(sampleLandlordRooms.map((r) => r.id))

/** Phòng (hoặc mã phòng) này có phải của chủ trọ mẫu không */
export function isSampleLandlordRoom(room: MockRoom | string): boolean {
  return typeof room === 'string' ? SAMPLE_LANDLORD_ROOM_IDS.has(room) : SAMPLE_LANDLORD_PROPERTY_IDS.has(room.propertyId)
}
