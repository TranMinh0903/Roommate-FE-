import type { Amenity, Campus, GenderRestriction, RoomStatus, RoomSummary, RoomType } from '@/types/room'

// Dữ liệu giả để dựng giao diện khi chưa nối backend. Cấu trúc giống hệt dữ liệu backend trả về.
// Tọa độ trường lấy gần đúng; phòng, giá, khoảng cách đều là số mẫu, sinh ngẫu nhiên nhưng cố định giữa các lần tải.

export const campuses: Campus[] = [
  campus('01', 'Trường Đại học FPT', 'ĐH FPT', 'Cơ sở TP.HCM', 'Lô E2a-7, Đường D1, Khu Công nghệ cao', 'Phường Tăng Nhơn Phú', 10.8411, 106.8098),
  campus('02', 'Trường Đại học Bách khoa - ĐHQG TP.HCM', 'ĐH Bách Khoa', 'Cơ sở 1 (Lý Thường Kiệt)', '268 Lý Thường Kiệt', 'Phường Diên Hồng', 10.7725, 106.658),
  campus('03', 'Trường Đại học Khoa học Tự nhiên - ĐHQG TP.HCM', 'ĐH KHTN', 'Cơ sở Nguyễn Văn Cừ', '227 Nguyễn Văn Cừ', 'Phường Chợ Quán', 10.7627, 106.6823),
  campus('04', 'Trường Đại học Kinh tế TP.HCM', 'UEH', 'Cơ sở A', '59C Nguyễn Đình Chiểu', 'Phường Xuân Hòa', 10.7833, 106.695),
  campus('05', 'Trường Đại học Tôn Đức Thắng', 'ĐH Tôn Đức Thắng', 'Cơ sở Tân Phong', '19 Nguyễn Hữu Thọ', 'Phường Tân Hưng', 10.7326, 106.6992),
  campus('06', 'Trường Đại học Văn Lang', 'ĐH Văn Lang', 'Cơ sở chính', '69/68 Đặng Thùy Trâm', 'Phường Bình Lợi Trung', 10.8272, 106.699),
]

function campus(n: string, schoolName: string, short: string, name: string, address: string, ward: string, lat: number, lng: number): Campus {
  return {
    id: `0193c0de-0000-7000-8000-0000000000${n}`,
    schoolName,
    schoolShortName: short,
    schoolLogoUrl: null,
    name,
    address,
    wardId: Number(n),
    wardName: ward,
    provinceName: 'Thành phố Hồ Chí Minh',
    latitude: lat,
    longitude: lng,
    isHidden: false,
  }
}

/** Giống dữ liệu khởi tạo bảng amenities trong database/schema.sql của backend */
export const amenities: Amenity[] = [
  ['air_conditioner', 'Air conditioner'],
  ['private_bathroom', 'Private bathroom'],
  ['loft', 'Loft'],
  ['parking', 'Parking'],
  ['wifi', 'Wi-Fi'],
  ['washing_machine', 'Washing machine'],
  ['kitchen', 'Kitchen'],
  ['fridge', 'Refrigerator'],
  ['water_heater', 'Water heater'],
  ['wardrobe', 'Wardrobe'],
  ['bed', 'Bed'],
  ['window', 'Window'],
  ['balcony', 'Balcony'],
  ['elevator', 'Elevator'],
  ['security_camera', 'Security camera'],
  ['fingerprint_lock', 'Fingerprint lock'],
].map(([code, name], i) => ({ id: i + 1, code, name, icon: null }))

/** Phòng giả kèm vài trường chỉ dùng để lọc (thẻ phòng thật không có các trường này) */
export type MockRoom = RoomSummary & {
  propertyName: string
  amenityIds: number[]
  hasCurfew: boolean
  sharedWithLandlord: boolean
  allowPets: boolean
}

// ---- Sinh phòng giả ----

// Bộ sinh số ngẫu nhiên có hạt giống: lần nào tải trang cũng ra cùng một bộ dữ liệu
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const STREETS: Record<string, string[]> = {
  '01': ['Lê Văn Việt', 'Man Thiện', 'Đình Phong Phú', 'Tăng Nhơn Phú', 'Lã Xuân Oai', 'Đường D2'],
  '02': ['Tô Hiến Thành', 'Thành Thái', 'Bắc Hải', 'Sư Vạn Hạnh', 'Lý Thường Kiệt', 'Ba Tháng Hai'],
  '03': ['Trần Hưng Đạo', 'An Dương Vương', 'Nguyễn Trãi', 'Trần Bình Trọng', 'Nguyễn Văn Cừ', 'Hùng Vương'],
  '04': ['Nguyễn Đình Chiểu', 'Võ Văn Tần', 'Trần Quốc Thảo', 'Bàn Cờ', 'Cao Thắng', 'Kỳ Đồng'],
  '05': ['Nguyễn Hữu Thọ', 'Nguyễn Thị Thập', 'Lê Văn Lương', 'Huỳnh Tấn Phát', 'Trần Xuân Soạn'],
  '06': ['Đặng Thùy Trâm', 'Nơ Trang Long', 'Phan Văn Trị', 'Lê Quang Định', 'Nguyễn Xí'],
}

const TITLES: Record<RoomType, string[]> = {
  BoardingRoom: [
    'Phòng sáng, cửa sổ lớn, gần chợ',
    'Phòng có gác lửng, để xe trong nhà',
    'Phòng yên tĩnh trong hẻm, WC riêng',
    'Phòng mới sơn lại, có máy lạnh',
    'Phòng có góc học cạnh cửa sổ',
    'Phòng 2 giường cho bạn ở ghép',
    'Phòng tầng trệt, ra vào bằng vân tay',
  ],
  MiniApartment: [
    'Studio có bếp riêng, gác lửng',
    'Căn hộ mini có ban công, nhiều nắng',
    'Căn hộ mini có thang máy, giờ tự do',
    'Studio máy giặt riêng, gần trạm xe buýt',
  ],
  Dormitory: ['Giường tầng ký túc xá mini, có tủ khóa', 'Ở ghép 4 người, mỗi người một tủ riêng', 'Giường tầng cho nữ, gần trạm xe buýt'],
  WholeHouse: ['Nhà nguyên căn 2 phòng ngủ cho nhóm bạn', 'Nhà nhỏ trong hẻm, ở được 4 người'],
}

const PROPERTY_PREFIX = ['Nhà trọ', 'Dãy trọ', 'Căn hộ', 'Nhà trọ', 'Khu trọ']
const OWNER_NAMES = ['Cô Lan', 'Bác Tư', 'Chị Hạnh', 'Anh Minh', 'Cô Thủy', 'Chú Sáu', 'Chị Vy', 'Anh Khoa']

const RENT: Record<RoomType, [number, number]> = {
  BoardingRoom: [1_800_000, 4_000_000],
  MiniApartment: [3_200_000, 6_500_000],
  Dormitory: [900_000, 1_800_000],
  WholeHouse: [6_000_000, 11_000_000],
}
const AREA: Record<RoomType, [number, number]> = { BoardingRoom: [14, 26], MiniApartment: [22, 38], Dormitory: [24, 40], WholeHouse: [45, 90] }
const PEOPLE: Record<RoomType, [number, number]> = { BoardingRoom: [1, 3], MiniApartment: [1, 3], Dormitory: [4, 8], WholeHouse: [3, 6] }

function buildRooms(): MockRoom[] {
  const rand = seeded(20261201)
  const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)]
  const between = (min: number, max: number) => min + rand() * (max - min)
  const now = Date.now()
  const rooms: MockRoom[] = []
  let roomNo = 0
  let propertyNo = 0

  for (const c of campuses) {
    const key = c.id.slice(-2)
    const propertyCount = 9
    for (let p = 0; p < propertyCount; p++) {
      propertyNo++
      // Dãy trọ rải từ 0,3 km tới 6 km quanh trường, gần trường thì dày hơn
      const km = 0.3 + Math.pow(rand(), 1.6) * 5.7
      const angle = rand() * Math.PI * 2
      const lat = c.latitude + (km * Math.cos(angle)) / 111.32
      const lng = c.longitude + (km * Math.sin(angle)) / (111.32 * Math.cos((c.latitude * Math.PI) / 180))
      const street = STREETS[key][p % STREETS[key].length] // đường nào cũng có ít nhất một dãy trọ
      const house = rand() < 0.6 ? `${Math.floor(between(12, 480))}/${Math.floor(between(2, 40))}` : `Hẻm ${Math.floor(between(20, 400))}`
      const propertyId = `0193c0de-1000-7000-8000-${String(propertyNo).padStart(12, '0')}`
      const propertyName = `${pick(PROPERTY_PREFIX)} ${pick(OWNER_NAMES)}`
      const hasCurfew = rand() < 0.35
      const sharedWithLandlord = rand() < 0.2
      const allowPets = rand() < 0.25
      const roomsHere = 1 + Math.floor(rand() * 3)

      for (let r = 0; r < roomsHere; r++) {
        roomNo++
        const roomType: RoomType = rand() < 0.55 ? 'BoardingRoom' : rand() < 0.6 ? 'MiniApartment' : rand() < 0.75 ? 'Dormitory' : 'WholeHouse'
        const [rentMin, rentMax] = RENT[roomType]
        const [areaMin, areaMax] = AREA[roomType]
        const [pMin, pMax] = PEOPLE[roomType]
        const soon = rand() < 0.15
        const ratingCount = rand() < 0.3 ? 0 : Math.floor(between(1, 24))
        const status: RoomStatus = soon ? 'AvailableSoon' : 'Available'
        const gender: GenderRestriction = roomType === 'Dormitory' ? pick(['Male', 'Female'] as const) : rand() < 0.85 ? 'Any' : pick(['Male', 'Female'] as const)
        const amenityIds = amenities.filter(() => rand() < 0.45).map((a) => a.id)
        if (rand() < 0.8 && !amenityIds.includes(1)) amenityIds.unshift(1) // phần lớn phòng có máy lạnh

        rooms.push({
          id: `0193c0de-2000-7000-8000-${String(roomNo).padStart(12, '0')}`,
          title: pick(TITLES[roomType]),
          coverImageUrl: `/images/rooms/room-${((roomNo - 1) % 6) + 1}.jpg`,
          roomType,
          areaM2: Math.round(between(areaMin, areaMax)),
          monthlyRent: Math.round(between(rentMin, rentMax) / 100_000) * 100_000,
          maxOccupants: Math.round(between(pMin, pMax)),
          genderRestriction: gender,
          status,
          availableFrom: soon ? new Date(now + between(3, 50) * 86_400_000).toISOString().slice(0, 10) : null,
          propertyId,
          addressLine: `${house} ${street}`,
          wardName: c.wardName,
          provinceName: c.provinceName,
          latitude: Number(lat.toFixed(6)),
          longitude: Number(lng.toFixed(6)),
          ratingAverage: ratingCount ? Math.round(between(3.6, 5) * 10) / 10 : 0,
          ratingCount,
          isFeatured: rand() < 0.08,
          updatedAt: new Date(now - Math.pow(rand(), 2) * 20 * 86_400_000).toISOString(),
          campus: null,
          propertyName,
          amenityIds,
          hasCurfew,
          sharedWithLandlord,
          allowPets,
        })
      }
    }
  }
  // Một tin đã bị chủ trọ ẩn: không hiện khi tìm, nhưng vẫn nằm trong tin đã lưu ("Không còn hiển thị", BR-37)
  rooms[rooms.length - 1].status = 'Hidden'
  return rooms
}

export const mockRooms: MockRoom[] = buildRooms()

/**
 * Dãy trọ của chủ trọ mẫu chutro@roommate.vn (Nguyễn Thị Lan, "Cô Lan"): hai dãy "Cô Lan" gần ĐH Khoa học Tự nhiên, 5 phòng.
 * src/api/mock/rooms.ts gắn chủ trọ của các phòng này với tài khoản mẫu, nên người thuê mẫu đặt lịch hay nhắn tin ở các phòng
 * này thì chủ trọ mẫu thấy được (màn Lịch xem phòng, Tin nhắn). Các dãy "Cô Lan" khác vẫn là chủ trọ giả không đăng nhập được.
 */
export const SAMPLE_LANDLORD_PROPERTY_IDS: ReadonlySet<string> = new Set(
  mockRooms.filter((r) => r.propertyName.endsWith('Cô Lan') && r.wardName === campuses[2].wardName).map((r) => r.propertyId),
)

/** Các phòng của chủ trọ mẫu, theo thứ tự trong mockRooms */
export const sampleLandlordRooms: MockRoom[] = mockRooms.filter((r) => SAMPLE_LANDLORD_PROPERTY_IDS.has(r.propertyId))
