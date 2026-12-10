import type { PagedResult } from '@/types/api'
import type { Appointment, CostEstimate, CostLine, FeeBillingType, PublicProperty, Review, RoomDetail, RoomReviews, SavedRoom, WaterBillingType } from '@/types/roomDetail'
import { APPOINTMENT, COST, REVIEW_PAGE_SIZE, SAVED_MAX, VIEWED_MAX } from '@/lib/rules'
import { ApiError } from '../client'
import { getDeviceId } from '../client'
import { amenities, campuses, type MockRoom } from './data'
import { invalid, simulate } from './delay'
import { mutate, read, requireRole, settleAppointments, userOf, type Db } from './db'
import { activeListing, activeProperty, allMockRooms, findMockRoom, isDeletedRoom, ownerOf } from './landlord'
import { wardInfo } from './locations'
import { notify } from './notifications'
import { toCard, travelTo } from './search'

// Bản giả của trang chi tiết phòng, đánh giá, ước tính chi phí, lưu tin, lịch hẹn (RoomSearchService.cs, ReviewService.cs...).
// Phòng sinh sẵn: thông tin dãy trọ, chủ trọ, đánh giá sinh theo mã phòng nên lần nào mở cũng giống nhau.
// Phòng do chủ trọ quản lý (src/api/mock/landlord.ts): lấy đúng dữ liệu chủ trọ đã nhập (mô tả, ảnh, giá điện nước của dãy...).

/** Số ngẫu nhiên cố định theo một chuỗi (mã phòng, mã dãy trọ) */
function seededFrom(text: string) {
  let seed = 0
  for (const ch of text) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) | 0
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Phòng mở được: Đã duyệt và không Ẩn (SearchRepositories.GetOpenableRoomAsync); phòng Đã cho thuê vẫn mở được */
function findRoom(id: string): MockRoom {
  const room = read((data) => findMockRoom(data, id))
  if (!room || (room.approvalStatus ?? 'Approved') !== 'Approved' || room.status === 'Hidden') throw new ApiError(404, 'ROOM_NOT_FOUND')
  return room
}

const OWNER_FULL_NAMES: Record<string, string> = {
  'Cô Lan': 'Nguyễn Thị Lan',
  'Bác Tư': 'Trần Văn Tư',
  'Chị Hạnh': 'Lê Thị Hạnh',
  'Anh Minh': 'Phạm Quang Minh',
  'Cô Thủy': 'Võ Thị Thủy',
  'Chú Sáu': 'Huỳnh Văn Sáu',
  'Chị Vy': 'Đặng Tường Vy',
  'Anh Khoa': 'Bùi Đăng Khoa',
}

function property(room: MockRoom): PublicProperty {
  const own = read((data) => activeProperty(data, room.propertyId))
  if (own) {
    const { landlordId: _l, deletedAt: _d, createdAt: _c, updatedAt: _u, ...fees } = own
    const ward = wardInfo(own.wardId)
    return { ...fees, wardName: ward?.wardName ?? room.wardName, provinceCode: ward?.provinceCode ?? '79', provinceName: ward?.provinceName ?? room.provinceName }
  }
  const rand = seededFrom(room.propertyId)
  const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)]
  const water: WaterBillingType = pick(['PerPerson', 'PerPerson', 'PerCubicMeter', 'FixedPerRoom'] as const)
  const fee = (): FeeBillingType => (rand() < 0.75 ? 'PerRoom' : 'PerPerson')
  const c = campuses.find((x) => x.wardName === room.wardName) ?? campuses[0]
  return {
    id: room.propertyId,
    name: room.propertyName,
    addressLine: room.addressLine,
    wardId: c.wardId,
    wardName: room.wardName,
    provinceCode: '79',
    provinceName: room.provinceName,
    latitude: room.latitude,
    longitude: room.longitude,
    electricityPrice: pick([3500, 3800, 3800, 4000]),
    waterPrice: water === 'PerCubicMeter' ? pick([18_000, 20_000, 25_000]) : water === 'PerPerson' ? pick([80_000, 100_000, 120_000]) : 150_000,
    waterBillingType: water,
    internetFee: pick([0, 80_000, 100_000, 100_000]),
    internetBillingType: fee(),
    trashFee: pick([0, 20_000, 30_000]),
    trashBillingType: 'PerRoom',
    parkingFee: pick([0, 50_000, 100_000, 100_000]),
    parkingBillingType: rand() < 0.6 ? 'PerPerson' : 'PerRoom',
    curfewTime: room.hasCurfew ? pick(['22:00', '22:30', '23:00']) : null,
    sharedWithLandlord: room.sharedWithLandlord,
    allowPets: room.allowPets,
  }
}

/** Mỗi dãy trọ sinh sẵn một chủ trọ giả; dãy trong db (của chủ trọ mẫu hay chủ trọ tự đăng ký) là tài khoản đăng nhập được */
function landlordId(room: MockRoom) {
  return read((data) => ownerOf(data, room)) ?? `0193c0de-4000-7000-8000-${room.propertyId.slice(-12)}`
}

/** Tên chủ trọ của dãy trọ trong db */
function landlordName(id: string): string | null {
  return read((data) => data.users.find((u) => u.id === id)?.fullName ?? null)
}

function description(room: MockRoom, p: PublicProperty): string {
  const rand = seededFrom(room.id)
  const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)]
  const first = pick([
    `Phòng rộng ${room.areaM2} m², sạch sẽ, mới sơn lại đầu năm. Cửa sổ thoáng nên ban ngày không cần bật đèn.`,
    `Phòng ${room.areaM2} m² nằm trong hẻm yên tĩnh, xe máy vào tận cửa. Có kệ bếp nhỏ và chỗ phơi đồ riêng.`,
    `Phòng ${room.areaM2} m² ở tầng ${1 + Math.floor(rand() * 4)}, nhiều nắng buổi sáng, có góc học tập cạnh cửa sổ.`,
  ])
  const second = [
    p.curfewTime ? `Cổng đóng lúc ${p.curfewTime}, ai về trễ nhắn chủ trọ trước.` : 'Giờ giấc tự do, cổng khóa vân tay.',
    p.sharedWithLandlord ? 'Chủ trọ ở tầng trệt, có việc gì cũng gọi được ngay.' : 'Không chung chủ, có camera ở hành lang và chỗ để xe.',
    p.allowPets ? 'Nuôi thú cưng nhỏ được, nhớ giữ vệ sinh chung.' : 'Không nuôi thú cưng.',
  ].join(' ')
  const third = `Hợp đồng tối thiểu ${pick([3, 6, 6, 12])} tháng, cọc ${room.monthlyRent >= 3_000_000 ? '1 tháng' : '1 tháng'} tiền phòng. Liên hệ qua chat trong app để hẹn giờ đi xem.`
  return `${first}\n\n${second}\n\n${third}`
}

export function detailOf(room: MockRoom, isSaved: boolean): RoomDetail {
  const p = property(room)
  const index = Number(room.id.slice(-3)) - 1
  const own = read((data) => activeListing(data, room.id))
  const images = own?.images ?? Array.from({ length: 5 }, (_, i) => ({
    publicId: `mock/${room.id}/${i}`,
    url: `/images/rooms/room-${((index + i) % 6) + 1}.jpg`,
  }))
  const siblings = read(allMockRooms).filter((r) => r.propertyId === room.propertyId && (r.approvalStatus ?? 'Approved') === 'Approved')
  const reviewed = siblings.filter((r) => r.ratingCount > 0)
  const owner = room.propertyName.split(' ').slice(-2).join(' ')
  const ownerId = landlordId(room)
  return {
    id: room.id,
    title: room.title,
    roomCode: own ? own.roomCode : `P${String(index + 1).padStart(3, '0')}`,
    roomType: room.roomType,
    areaM2: room.areaM2,
    floor: own ? own.floor : room.roomType === 'WholeHouse' ? null : 1 + (index % 4),
    maxOccupants: room.maxOccupants,
    genderRestriction: room.genderRestriction,
    monthlyRent: room.monthlyRent,
    deposit: own ? own.deposit : room.monthlyRent,
    description: own ? own.description : description(room, p),
    images,
    amenities: amenities.filter((a) => room.amenityIds.includes(a.id)),
    status: room.status,
    availableFrom: room.availableFrom,
    ratingAverage: room.ratingAverage,
    ratingCount: room.ratingCount,
    isFeatured: room.isFeatured,
    isSaved,
    updatedAt: room.updatedAt,
    property: p,
    landlord: {
      id: ownerId,
      fullName: landlordName(ownerId) ?? OWNER_FULL_NAMES[owner] ?? owner,
      avatarUrl: null,
      joinedAt: '2024-03-12T02:00:00Z',
      activeListings: activeListingsOf(ownerId) ?? siblings.length + 2,
      ratingAverage: reviewed.length ? Math.round((reviewed.reduce((s, r) => s + r.ratingAverage, 0) / reviewed.length) * 10) / 10 : 0,
      ratingCount: reviewed.reduce((s, r) => s + r.ratingCount, 0),
    },
    travelTimes: campuses
      .map((c) => travelTo(room, c.id))
      .filter((t) => t !== null)
      .sort((a, b) => a.straightLineMeters - b.straightLineMeters),
  }
}

/** Số tin đang hiển thị của chủ trọ có dãy trong db; chủ trọ giả thì null */
function activeListingsOf(ownerId: string): number | null {
  return read((data) => {
    if (!data.listingProperties.some((p) => p.landlordId === ownerId)) return null
    return allMockRooms(data).filter(
      (r) => ownerOf(data, r) === ownerId && r.approvalStatus === 'Approved' && (r.status === 'Available' || r.status === 'AvailableSoon'),
    ).length
  })
}

/**
 * Ghi lượt xem hoặc lượt bấm Hiện số của phòng trong db (thống kê FR-LIST-08). BR-26: cùng người (hoặc cùng thiết bị khi là khách)
 * xem trong 24 giờ chỉ tính một lần; chủ trọ xem tin của mình không tính. BR-25: mỗi lần bấm Hiện số đều tính.
 */
function recordEvent(data: Db, roomId: string, type: 'View' | 'PhoneReveal', userId: string | null) {
  const own = activeListing(data, roomId)
  if (!own) return
  if (userId && activeProperty(data, own.propertyId)?.landlordId === userId) return
  const viewer = userId ? `u:${userId}` : `d:${getDeviceId()}`
  const now = Date.now()
  if (type === 'View' && data.roomEvents.some((e) => e.roomId === roomId && e.type === 'View' && e.viewer === viewer && now - Date.parse(e.at) < 86_400_000)) return
  // Chỉ giữ 30 ngày như bảng room_events của backend
  data.roomEvents = data.roomEvents.filter((e) => now - Date.parse(e.at) < 30 * 86_400_000)
  data.roomEvents.push({ roomId, type, viewer, at: new Date(now).toISOString() })
}

/** Người đang đăng nhập (nếu có) mà không báo lỗi: trang chi tiết không cần đăng nhập */
function optionalUser(token: string | null) {
  try {
    return token ? userOf(token) : null
  } catch {
    return null
  }
}

export function mockRoomDetail(id: string, token: string | null): Promise<RoomDetail> {
  return simulate(() => {
    const room = findRoom(id)
    const user = optionalUser(token)
    if (!user) {
      mutate((data) => recordEvent(data, id, 'View', null))
      return detailOf(room, false)
    }
    // BR-26: ghi lượt xem vào lịch sử của người đang đăng nhập
    const saved = mutate((data) => {
      recordEvent(data, id, 'View', user.id)
      const list = (data.viewed[user.id] ?? []).filter((v) => v.roomId !== id)
      data.viewed[user.id] = [{ roomId: id, at: new Date().toISOString() }, ...list].slice(0, VIEWED_MAX)
      return (data.saved[user.id] ?? []).some((s) => s.roomId === id)
    })
    return detailOf(room, saved)
  }, 450)
}

export function mockRevealPhone(id: string, token: string | null): Promise<{ phone: string }> {
  return simulate(() => {
    const user = requireRole(token, 'Tenant')
    const room = findRoom(id)
    mutate((data) => recordEvent(data, id, 'PhoneReveal', user.id))
    const n = String(Number.parseInt(room.propertyId.slice(-6), 10) * 7919).padStart(8, '0').slice(-8)
    return { phone: `+849${n}` }
  }, 300)
}

export function mockCostEstimate(id: string, occupants: number, electricityKwh?: number, waterM3?: number): Promise<CostEstimate> {
  return simulate(() => {
    const room = findRoom(id)
    const p = property(room)
    const errors: Record<string, string[]> = {}
    if (occupants < 1 || occupants > room.maxOccupants) errors.occupants = [`Occupants must be between 1 and ${room.maxOccupants} for this room.`]
    if (electricityKwh !== undefined && (electricityKwh < 0 || electricityKwh > COST.maxKwh)) errors.electricityKwh = ['Electricity must be between 0 and 5,000 kWh.']
    if (Object.keys(errors).length) throw invalid(errors)
    const kwh = electricityKwh ?? COST.defaultKwh
    const assumed = waterM3 === undefined && p.waterBillingType === 'PerCubicMeter'
    const m3 = waterM3 ?? COST.assumedWaterM3PerPerson * occupants
    const fee = (item: CostLine['item'], price: number, billing: FeeBillingType): CostLine => ({
      item,
      amount: billing === 'PerPerson' ? price * occupants : price,
      note: billing === 'PerPerson' ? 'Per person' : 'Per room',
    })
    const lines: CostLine[] = [
      { item: 'Rent', amount: room.monthlyRent, note: 'Monthly rent' },
      { item: 'Electricity', amount: kwh * p.electricityPrice, note: `${kwh} kWh` },
      {
        item: 'Water',
        amount: p.waterBillingType === 'PerCubicMeter' ? Math.round(m3 * p.waterPrice) : p.waterBillingType === 'PerPerson' ? occupants * p.waterPrice : p.waterPrice,
        note: p.waterBillingType,
      },
      fee('Internet', p.internetFee, p.internetBillingType),
      fee('Trash', p.trashFee, p.trashBillingType),
      fee('Parking', p.parkingFee, p.parkingBillingType),
    ]
    const total = lines.reduce((s, l) => s + l.amount, 0)
    return { occupants, electricityKwh: kwh, waterM3: m3, waterAssumed: assumed, lines, total, perPerson: Math.ceil(total / occupants / 1000) * 1000 }
  }, 220)
}

const REVIEWERS = ['Thu Hà', 'Quốc Bảo', 'Ngọc Trâm', 'Minh Khang', 'Gia Hân', 'Tuấn Kiệt', 'Bảo Ngọc', 'Hoàng Nam', 'Khánh Linh', 'Đức Huy']
const COMMENTS: Record<number, string[]> = {
  5: [
    'Phòng y như ảnh, sạch sẽ. Chủ trọ trả lời tin nhắn nhanh, sửa đồ hỏng trong ngày.',
    'Ở được 8 tháng, khu yên tĩnh, đi học chỉ mất mấy phút. Điện nước tính đúng giá ghi trên tin.',
    'Hẻm rộng, xe vào tận cửa. Cổng vân tay nên về trễ cũng không phiền ai.',
  ],
  4: [
    'Phòng ổn so với giá, hơi nóng buổi chiều nhưng có máy lạnh. Chủ trọ dễ tính.',
    'Đi xem đúng giờ hẹn, chủ trọ giải thích rõ từng khoản tiền. Phòng thực tế hơi nhỏ hơn trong ảnh.',
  ],
  3: ['Phòng được, nhưng hẻm hay ngập khi mưa lớn. Nên ghé xem buổi tối trước khi cọc.'],
  2: ['Wifi yếu vào buổi tối, báo mấy lần mới được sửa.'],
  1: ['Tiền điện tính cao hơn giá ghi trên tin, mình đã báo lại.'],
}

function reviewsOf(room: MockRoom): Review[] {
  const rand = seededFrom(`${room.id}/reviews`)
  const list: Review[] = []
  for (let i = 0; i < room.ratingCount; i++) {
    // Điểm lệch quanh điểm trung bình của phòng
    const rating = Math.max(1, Math.min(5, Math.round(room.ratingAverage + (rand() - 0.5) * 1.6)))
    const pool = COMMENTS[rating]
    const created = new Date(Date.parse(room.updatedAt) - (i * 9 + rand() * 6) * 86_400_000).toISOString()
    const replied = rand() < 0.35
    list.push({
      id: `${room.id.slice(0, -4)}${String(i).padStart(4, '0')}`,
      roomId: room.id,
      reviewer: { id: `reviewer-${i}`, fullName: REVIEWERS[(i + room.areaM2) % REVIEWERS.length], avatarUrl: null },
      rating,
      comment: pool[Math.floor(rand() * pool.length)],
      landlordReply: replied ? 'Cảm ơn bạn đã góp ý. Mình đã kiểm tra và sửa lại rồi nhé.' : null,
      landlordRepliedAt: replied ? created : null,
      isHidden: false,
      hiddenReason: null,
      canEdit: false,
      createdAt: created,
      updatedAt: created,
    })
  }
  return list
}

export function mockRoomReviews(id: string, page: number): Promise<RoomReviews> {
  return simulate(() => {
    const room = findRoom(id)
    const all = reviewsOf(room)
    const distribution: Record<string, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
    for (const r of all) distribution[r.rating]++
    const items = all.slice((page - 1) * REVIEW_PAGE_SIZE, page * REVIEW_PAGE_SIZE)
    const reviews: PagedResult<Review> = { items, page, pageSize: REVIEW_PAGE_SIZE, totalCount: all.length }
    // Điểm trung bình lấy theo phòng để khớp số trên thẻ (đánh giá mẫu chỉ lệch quanh số này)
    const average = all.length ? room.ratingAverage : 0
    return { summary: { average, count: all.length, distribution }, reviews }
  }, 380)
}

export function mockCreateAppointment(roomId: string, token: string | null, scheduledAt: string, note: string | null): Promise<Appointment> {
  return simulate(() => {
    const user = requireRole(token, 'Tenant')
    const room = findRoom(roomId)
    const at = new Date(scheduledAt)
    const now = Date.now()
    const vnHour = (at.getUTCHours() + 7) % 24 + at.getUTCMinutes() / 60
    if (Number.isNaN(at.getTime())) throw invalid({ scheduledAt: ['Choose a date and time.'] })
    if (at.getTime() < now + APPOINTMENT.minLeadHours * 3_600_000) throw invalid({ scheduledAt: ['The viewing must be at least 2 hours from now.'] })
    if (at.getTime() > now + APPOINTMENT.maxDaysAhead * 86_400_000) throw invalid({ scheduledAt: ['The viewing must be within the next 14 days.'] })
    if (vnHour < 7 || vnHour > 21) throw invalid({ scheduledAt: ['Viewings are between 7:00 and 21:00 (Vietnam time).'] })
    if (note && note.length > APPOINTMENT.noteMax) throw invalid({ note: ['Note must not exceed 500 characters.'] })
    return mutate((data) => {
      // Lịch chờ đã quá giờ không còn tính là đang chờ (backend: AppointmentStatusJob)
      settleAppointments(data)
      const mine = data.appointments.filter((a) => a.tenant.id === user.id && (a.status === 'Pending' || a.status === 'Confirmed'))
      if (mine.some((a) => a.roomId === roomId)) throw new ApiError(409, 'APPOINTMENT_EXISTS')
      if (mine.filter((a) => a.status === 'Pending').length >= 5) throw new ApiError(409, 'TOO_MANY_PENDING_APPOINTMENTS')
      const detail = detailOf(room, false)
      const created = new Date().toISOString()
      const appointment: Appointment = {
        id: crypto.randomUUID(),
        roomId,
        roomTitle: room.title,
        roomCoverImageUrl: room.coverImageUrl,
        propertyName: room.propertyName,
        addressLine: room.addressLine,
        wardName: room.wardName,
        provinceName: room.provinceName,
        tenant: { id: user.id, fullName: user.fullName, avatarUrl: null },
        landlord: { id: detail.landlord.id, fullName: detail.landlord.fullName, avatarUrl: null },
        scheduledAt: at.toISOString(),
        note,
        status: 'Pending',
        confirmedAt: null,
        rejectReason: null,
        cancelReason: null,
        cancelledById: null,
        createdAt: created,
        updatedAt: created,
      }
      data.appointments.push(appointment)
      // FR-APT-01: báo chủ trọ có yêu cầu xem phòng mới
      notify(data, appointment.landlord.id, 'AppointmentRequested', { name: user.fullName, room: appointment.roomTitle, time: appointment.scheduledAt }, {
        roomId: appointment.roomId,
        appointmentId: appointment.id,
      })
      return appointment
    })
  }, 500)
}

// ---- Tin đã lưu, phòng đã xem ----

/** Tin đã gỡ hoặc ngừng hiển thị vẫn nằm trong danh sách, isAvailable = false (BR-37, RoomSearchService.IsOpenable) */
function toSaved(entries: { roomId: string; at: string }[]): SavedRoom[] {
  return read((data) =>
    entries.flatMap(({ roomId, at }) => {
      const room = findMockRoom(data, roomId, true)
      if (!room) return []
      const openable = !isDeletedRoom(data, roomId) && (room.approvalStatus ?? 'Approved') === 'Approved' && room.status !== 'Hidden'
      return [{ room: toCard(room, null), isAvailable: openable, at }]
    }),
  )
}

export function mockSavedRooms(token: string | null): Promise<SavedRoom[]> {
  return simulate(() => {
    const user = userOf(token)
    return toSaved(read((data) => data.saved[user.id] ?? []))
  }, 300)
}

export function mockViewedRooms(token: string | null): Promise<SavedRoom[]> {
  return simulate(() => {
    const user = userOf(token)
    return toSaved(read((data) => data.viewed[user.id] ?? []))
  }, 300)
}

export function mockSaveRoom(roomId: string, token: string | null): Promise<null> {
  return simulate(() => {
    const user = userOf(token)
    findRoom(roomId)
    return mutate((data) => {
      const list = data.saved[user.id] ?? []
      if (list.some((s) => s.roomId === roomId)) return null
      if (list.length >= SAVED_MAX) throw new ApiError(409, 'SAVED_LIMIT_REACHED')
      data.saved[user.id] = [{ roomId, at: new Date().toISOString() }, ...list]
      return null
    })
  }, 250)
}

export function mockUnsaveRoom(roomId: string, token: string | null): Promise<null> {
  return simulate(() => {
    const user = userOf(token)
    return mutate((data) => {
      data.saved[user.id] = (data.saved[user.id] ?? []).filter((s) => s.roomId !== roomId)
      return null
    })
  }, 250)
}
