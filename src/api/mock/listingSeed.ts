import type { LandlordProperty, LandlordRoom } from '@/types/listing'
import type { RoomType } from '@/types/room'
import { mockRooms } from './data'

// Dữ liệu dãy trọ và phòng của chủ trọ mẫu chutro@roommate.vn trong cơ sở dữ liệu giả (src/api/mock/db.ts: listingProperties,
// listingRooms). Hai dãy và năm phòng đầu lấy đúng mã, tên, giá của các phòng "Cô Lan" đã sinh sẵn trong data.ts (lịch xem phòng,
// tin nhắn mẫu đang trỏ tới các phòng đó); thêm vài phòng mới để Dãy trọ của tôi có đủ mọi trạng thái của thiết kế:
// đã duyệt, chờ duyệt, bị từ chối kèm lý do, tự ẩn sau 45 ngày, quá 30 ngày chưa xác nhận, đang có lượt thuê, sắp trống.
// File này chỉ phụ thuộc data.ts để db.ts dùng được khi khởi tạo.

/** Dãy trọ trong dữ liệu giả: như PropertyResponse nhưng tên xã/phường, tỉnh lấy theo wardId (src/api/mock/locations.ts) */
export type MockProperty = Omit<LandlordProperty, 'wardName' | 'provinceCode' | 'provinceName' | 'wardIsRetired' | 'roomCount'> & {
  landlordId: string
  /** Xóa mềm (BR-17) */
  deletedAt: string | null
}

/** Lượt thuê đang hoạt động của một phòng (chưa có màn lượt thuê nên chỉ giữ vài thông tin để hiện và chặn xóa) */
export type MockTenancy = { id: string; startDate: string; representative: string; members: number }

/** Phòng trong dữ liệu giả: như RoomResponse, thêm lượt thuê, số liệu thống kê có sẵn, xóa mềm */
export type MockListing = Omit<LandlordRoom, 'propertyName'> & {
  deletedAt: string | null
  activeTenancy: MockTenancy | null
  /**
   * Số liệu có sẵn của phòng mẫu (trước khi có dữ liệu giả thật): [xem, hiện số, lưu, chat, lịch hẹn] trong 7 ngày rồi trong 30 ngày,
   * cuối cùng là tổng lượt lưu. Thống kê cộng thêm hoạt động thật trong dữ liệu giả (lượt xem, lưu tin, chat, đặt lịch).
   */
  baseStats: number[] | null
}

const DAY = 86_400_000

/** Ngày theo giờ Việt Nam, cách hôm nay `days` ngày (yyyy-MM-dd) */
export function vnDate(days = 0, now = Date.now()): string {
  return new Date(now + 7 * 3_600_000 + days * DAY).toISOString().slice(0, 10)
}

const ROOM_TYPE_TEXT: Record<RoomType, string> = {
  BoardingRoom: 'Phòng',
  MiniApartment: 'Căn hộ mini',
  Dormitory: 'Chỗ ở ký túc xá',
  WholeHouse: 'Nhà nguyên căn',
}

function describe(type: RoomType, area: number, floor: number | null, people: number, extra: string): string {
  return [
    `${ROOM_TYPE_TEXT[type]} rộng ${area} m² ở ${floor ? `tầng ${floor}` : 'tầng trệt'}, ở được tối đa ${people} người. ${extra}`,
    'Hẻm rộng, xe máy vào tận cửa, có camera ở chỗ để xe. Đi bộ ra chợ và trạm xe buýt chỉ vài phút, chạy xe tới ĐH Khoa học Tự nhiên khoảng 5 phút.',
    'Điện nước tính theo bảng giá chung của dãy, ghi chỉ số đầu tháng có ảnh gửi qua app. Bạn chat hoặc đặt lịch xem phòng ngay trên ứng dụng nhé.',
  ].join('\n\n')
}

const photos = (...n: number[]) => n.map((i) => ({ publicId: `roommate/room/sample-${i}`, url: `/images/rooms/room-${i}.jpg` }))

export function buildListingSeed(landlordId: string, now = Date.now()): { properties: MockProperty[]; rooms: MockListing[] } {
  const ago = (days: number) => new Date(now - days * DAY).toISOString()
  const original = (id: string) => mockRooms.find((r) => r.id === id)!

  const a = original('0193c0de-2000-7000-8000-000000000045')
  const b = original('0193c0de-2000-7000-8000-000000000049')
  const properties: MockProperty[] = [
    {
      id: a.propertyId,
      landlordId,
      name: a.propertyName,
      addressLine: a.addressLine,
      wardId: 3,
      latitude: a.latitude,
      longitude: a.longitude,
      electricityPrice: 3800,
      waterPrice: 100_000,
      waterBillingType: 'PerPerson',
      internetFee: 100_000,
      internetBillingType: 'PerRoom',
      trashFee: 20_000,
      trashBillingType: 'PerRoom',
      parkingFee: 100_000,
      parkingBillingType: 'PerPerson',
      curfewTime: '23:00',
      sharedWithLandlord: false,
      allowPets: false,
      createdAt: ago(420),
      updatedAt: ago(40),
      deletedAt: null,
    },
    {
      id: b.propertyId,
      landlordId,
      name: b.propertyName,
      addressLine: b.addressLine,
      wardId: 3,
      latitude: b.latitude,
      longitude: b.longitude,
      electricityPrice: 3500,
      waterPrice: 20_000,
      waterBillingType: 'PerCubicMeter',
      internetFee: 50_000,
      internetBillingType: 'PerPerson',
      trashFee: 15_000,
      trashBillingType: 'PerRoom',
      parkingFee: 0,
      parkingBillingType: 'PerRoom',
      curfewTime: null,
      sharedWithLandlord: true,
      allowPets: true,
      createdAt: ago(300),
      updatedAt: ago(60),
      deletedAt: null,
    },
  ]

  type Seed = Partial<MockListing> & Pick<MockListing, 'id' | 'propertyId' | 'title' | 'roomCode' | 'areaM2' | 'monthlyRent' | 'maxOccupants'>
  const room = (s: Seed, confirmedDaysAgo: number, extra: string): MockListing => {
    const floor = s.floor === undefined ? 1 : s.floor
    const roomType = s.roomType ?? 'BoardingRoom'
    const created = s.createdAt ?? ago(Math.max(confirmedDaysAgo, 60) + 30)
    return {
      roomType,
      floor,
      genderRestriction: 'Any',
      deposit: s.monthlyRent,
      description: describe(roomType, s.areaM2, floor, s.maxOccupants, extra),
      images: photos(1, 2, 3),
      amenityIds: [1, 5, 12],
      status: 'Available',
      availableFrom: null,
      approvalStatus: 'Approved',
      rejectionReasons: [],
      rejectionNote: null,
      submittedAt: created,
      reviewedAt: created,
      lastConfirmedAt: ago(confirmedDaysAgo),
      ratingAverage: 0,
      ratingCount: 0,
      boostEndsAt: null,
      createdAt: created,
      updatedAt: ago(confirmedDaysAgo),
      deletedAt: null,
      activeTenancy: null,
      baseStats: null,
      ...s,
    }
  }
  const from = (id: string) => {
    const r = original(id)
    return { id, propertyId: r.propertyId, title: r.title, areaM2: r.areaM2, monthlyRent: r.monthlyRent, maxOccupants: r.maxOccupants,
      amenityIds: r.amenityIds, ratingAverage: r.ratingAverage, ratingCount: r.ratingCount, genderRestriction: r.genderRestriction, roomType: r.roomType }
  }
  const newId = (n: number) => `0193c0de-2100-7000-8000-${String(n).padStart(12, '0')}`

  const rooms: MockListing[] = [
    // ---- Dãy thứ nhất ----
    room(
      { ...from('0193c0de-2000-7000-8000-000000000045'), roomCode: 'P101', images: photos(3, 4, 5, 6, 1), baseStats: [214, 31, 18, 6, 2, 802, 104, 51, 19, 7, 58] },
      3,
      'Có gác lửng chắc chắn để ngủ hoặc làm góc học, xe để trong nhà nên không lo mưa nắng.',
    ),
    room(
      {
        ...from('0193c0de-2000-7000-8000-000000000046'),
        roomCode: 'P102',
        images: photos(4, 5, 6, 2),
        status: 'AvailableSoon',
        availableFrom: vnDate(12, now),
        baseStats: [96, 12, 9, 3, 1, 355, 40, 30, 8, 3, 34],
      },
      33,
      'Hai giường đơn và hai tủ quần áo riêng, hợp cho bạn ở ghép cùng lớp. Phòng trống từ giữa tháng sau.',
    ),
    room(
      {
        id: newId(1),
        propertyId: a.propertyId,
        title: 'Phòng sáng, cửa sổ lớn nhìn ra hẻm',
        roomCode: 'P201',
        areaM2: 20,
        floor: 2,
        maxOccupants: 2,
        monthlyRent: 2_800_000,
        images: photos(1, 6, 2),
        amenityIds: [1, 2, 9, 10, 12],
        status: 'Rented',
        activeTenancy: { id: '0193c0de-6000-7000-8000-000000000001', startDate: vnDate(-120, now), representative: 'Nguyễn Thu Hà', members: 2 },
        ratingAverage: 4.6,
        ratingCount: 5,
        baseStats: [41, 3, 2, 0, 0, 390, 37, 22, 9, 4, 25],
      },
      12,
      'Cửa sổ lớn nên phòng sáng cả ngày, có WC riêng và máy nước nóng.',
    ),
    room(
      {
        id: newId(2),
        propertyId: a.propertyId,
        title: 'Phòng yên tĩnh, nhiều cây xanh quanh nhà',
        roomCode: 'P202',
        areaM2: 22,
        floor: 2,
        maxOccupants: 2,
        monthlyRent: 3_200_000,
        images: photos(2, 3, 4, 5),
        amenityIds: [1, 2, 5, 11, 12, 13],
        approvalStatus: 'PendingReview',
        submittedAt: ago(1),
        reviewedAt: null,
        createdAt: ago(1),
      },
      1,
      'Ban công nhỏ trồng cây, buổi tối rất yên tĩnh để học bài.',
    ),
    room(
      {
        id: newId(3),
        propertyId: a.propertyId,
        title: 'Phòng có góc học cạnh cửa sổ, WC riêng',
        roomCode: 'P203',
        areaM2: 18,
        floor: 3,
        maxOccupants: 1,
        monthlyRent: 2_600_000,
        images: photos(6, 1, 2),
        amenityIds: [1, 2, 10, 11, 12],
        approvalStatus: 'Rejected',
        rejectionReasons: ['WrongPhotos'],
        rejectionNote: 'Ảnh 2 và ảnh 3 trùng với một tin khác. Thay bằng ảnh chụp chính phòng này rồi gửi lại.',
        submittedAt: ago(3),
        reviewedAt: ago(2),
        createdAt: ago(3),
      },
      2,
      'Bàn học kê sát cửa sổ, có kệ sách và đèn bàn sẵn.',
    ),

    // ---- Dãy thứ hai ----
    room(
      {
        ...from('0193c0de-2000-7000-8000-000000000049'),
        roomCode: 'A1',
        floor: 2,
        images: photos(1, 2, 3, 4),
        boostEndsAt: new Date(now + 4 * DAY).toISOString(),
        baseStats: [132, 20, 11, 4, 2, 488, 61, 37, 12, 5, 40],
      },
      2,
      'Phòng mới sơn lại, máy lạnh mới lắp đầu năm, có khóa vân tay.',
    ),
    room(
      { ...from('0193c0de-2000-7000-8000-000000000050'), roomCode: 'A2', images: photos(2, 3, 4), baseStats: [58, 6, 5, 2, 1, 240, 22, 16, 6, 2, 19] },
      8,
      'Phòng trong hẻm yên tĩnh, WC riêng, có kệ bếp nhỏ.',
    ),
    room(
      {
        ...from('0193c0de-2000-7000-8000-000000000051'),
        roomCode: 'A3',
        floor: null,
        images: photos(3, 4, 5),
        status: 'Hidden',
        baseStats: [0, 0, 0, 0, 0, 61, 5, 4, 1, 0, 9],
      },
      47,
      'Phòng ở tầng trệt, ra vào bằng vân tay, tiện cho bạn hay về muộn.',
    ),
    room(
      {
        id: newId(4),
        propertyId: b.propertyId,
        title: 'Phòng đôi có cửa sổ thoáng, gần chợ',
        roomCode: 'A4',
        areaM2: 21,
        floor: 1,
        maxOccupants: 2,
        monthlyRent: 2_900_000,
        images: photos(5, 6, 1),
        status: 'Rented',
        baseStats: [12, 0, 0, 0, 0, 160, 14, 8, 2, 1, 10],
      },
      20,
      'Phòng đôi có cửa sổ thoáng, gần chợ và quán ăn sinh viên.',
    ),
  ]
  return { properties, rooms }
}
