import type { LandlordProperty, LandlordRoom, LandlordRoomsQuery, PropertyInput, RoomInput, RoomStats, RoomStatsPeriod } from '@/types/listing'
import type { LandlordTenancyGroup } from '@/types/tenancy'
import type { RoomImage } from '@/types/roomDetail'
import type { RoomStatus } from '@/types/room'
import { collapseSpaces, isValidAvailableFrom, LINK_IN_TEXT, PHONE_IN_TEXT } from '@/lib/listing'
import { LISTING, LISTING_LIFECYCLE, PROPERTY } from '@/lib/rules'
import { ApiError } from '../client'
import { amenities } from './data'
import { invalid, simulate } from './delay'
import { mutate, read, requireRole, type Db, type MockUser } from './db'
import { activeListing, activeProperty, toPropertyResponse, toRoomResponse } from './landlord'
import type { MockListing, MockProperty } from './listingSeed'
import { wards } from './locations'
import { isUploadedImageUrl } from './uploads'

// Bản giả của LandlordListingsController (ListingService.cs, ListingValidator.cs) và GET /api/landlord/tenancies:
// cùng thứ tự kiểm tra, cùng câu lỗi theo trường (tiếng Anh như backend), cùng mã lỗi. Dữ liệu ở db.listingProperties,
// db.listingRooms (src/api/mock/landlord.ts giải thích cách tìm kiếm, chi tiết phòng dùng chung dữ liệu này).

type Errors = Record<string, string[]>

const WATER = ['PerCubicMeter', 'PerPerson', 'FixedPerRoom'] as const
const FEE = ['PerRoom', 'PerPerson'] as const
const ROOM_TYPES = ['BoardingRoom', 'MiniApartment', 'Dormitory', 'WholeHouse'] as const
const GENDERS = ['Any', 'Male', 'Female'] as const
const STATUSES = ['Available', 'AvailableSoon', 'Rented', 'Hidden'] as const
const APPROVALS = ['PendingReview', 'Approved', 'Rejected', 'Suspended'] as const

/** Chọn một giá trị trong danh sách, không phân biệt hoa thường (như string.Equals OrdinalIgnoreCase của backend) */
function oneOf<T extends string>(value: string | null | undefined, allowed: readonly T[]): T | undefined {
  const v = value?.trim().toLowerCase()
  return allowed.find((a) => a.toLowerCase() === v)
}

const between = (value: number | null | undefined, min: number, max: number) => typeof value === 'number' && value >= min && value <= max

// ---- Kiểm tra (ListingValidator) ----

function validateProperty(r: PropertyInput) {
  const errors: Errors = {}
  const name = collapseSpaces(r.name ?? '')
  if (!name) errors.name = ['Property name is required.']
  else if (name.length > PROPERTY.nameMax) errors.name = ['Property name must not exceed 150 characters.']

  const address = collapseSpaces(r.addressLine ?? '')
  if (!address) errors.addressLine = ['House number and street are required.']
  else if (address.length > PROPERTY.addressMax) errors.addressLine = ['Address must not exceed 255 characters.']
  if (r.wardId === null || r.wardId === undefined) errors.wardId = ['Ward is required.']
  if (!between(r.latitude, PROPERTY.latMin, PROPERTY.latMax) || !between(r.longitude, PROPERTY.lngMin, PROPERTY.lngMax))
    errors.location = ['Pin the property location inside Vietnam.']

  if (!between(r.electricityPrice, 0, PROPERTY.electricityMax)) errors.electricityPrice = ['Electricity price must be between 0 and 10,000 VND per kWh.']
  const fee = (value: number | null, field: string, label: string) => {
    if (!between(value, 0, PROPERTY.feeMax)) errors[field] = [`${label} must be between 0 and 50,000,000 VND.`]
  }
  fee(r.waterPrice, 'waterPrice', 'Water price')
  fee(r.internetFee, 'internetFee', 'Internet fee')
  fee(r.trashFee, 'trashFee', 'Trash fee')
  fee(r.parkingFee, 'parkingFee', 'Parking fee')
  const pick = <T extends string>(value: string, field: string, allowed: readonly T[]) => {
    const match = oneOf(value, allowed)
    if (!match) errors[field] = [`Must be one of: ${allowed.join(', ')}.`]
    return match
  }
  const water = pick(r.waterBillingType, 'waterBillingType', WATER)
  const internet = pick(r.internetBillingType, 'internetBillingType', FEE)
  const trash = pick(r.trashBillingType, 'trashBillingType', FEE)
  const parking = pick(r.parkingBillingType, 'parkingBillingType', FEE)

  let curfew: string | null = null
  if (r.curfewTime?.trim()) {
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(r.curfewTime.trim())) curfew = r.curfewTime.trim()
    else errors.curfewTime = ['Curfew time must use the 24-hour HH:mm format, for example 23:00.']
  }

  if (Object.keys(errors).length) throw invalid(errors)
  return {
    name,
    addressLine: address,
    wardId: r.wardId!,
    latitude: r.latitude!,
    longitude: r.longitude!,
    electricityPrice: r.electricityPrice!,
    waterPrice: r.waterPrice!,
    waterBillingType: water!,
    internetFee: r.internetFee!,
    internetBillingType: internet!,
    trashFee: r.trashFee!,
    trashBillingType: trash!,
    parkingFee: r.parkingFee!,
    parkingBillingType: parking!,
    curfewTime: curfew,
    sharedWithLandlord: Boolean(r.sharedWithLandlord),
    allowPets: Boolean(r.allowPets),
  }
}

/** Ảnh hợp lệ: link https tới file JPG/PNG/WEBP như backend; dữ liệu giả nhận thêm data URL do mockUpload tạo và ảnh mẫu trong /images/rooms */
function isImageUrl(url: string): boolean {
  if (url.startsWith('/images/rooms/')) return true
  if (url.startsWith('data:')) return isUploadedImageUrl(url)
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && /\.(?:jpe?g|png|webp)$/i.test(u.pathname)
  } catch {
    return false
  }
}

function validateStatus(value: string | null | undefined, availableFrom: string | null | undefined, errors: Errors, allowed: readonly RoomStatus[]) {
  const status = oneOf(value, allowed)
  if (!status) {
    errors.status = [`Status must be one of: ${allowed.join(', ')}.`]
    return { status: 'Available' as RoomStatus, availableFrom: null }
  }
  if (status !== 'AvailableSoon') return { status, availableFrom: null }
  if (!isValidAvailableFrom(availableFrom))
    errors.availableFrom = [`Available-from date must be within the next ${LISTING_LIFECYCLE.availableSoonMaxDays} days.`]
  return { status, availableFrom: availableFrom ?? null }
}

function validateRoom(r: RoomInput, forCreate: boolean) {
  const errors: Errors = {}
  const title = collapseSpaces(r.title ?? '')
  if (title.length < LISTING.titleMin || title.length > LISTING.titleMax) errors.title = ['Title must be between 20 and 100 characters.']
  const roomCode = r.roomCode?.trim() ? r.roomCode.trim() : null
  if (roomCode && roomCode.length > LISTING.roomCodeMax) errors.roomCode = ['Room code must not exceed 20 characters.']
  const roomType = oneOf(r.roomType, ROOM_TYPES)
  if (!roomType) errors.roomType = [`Must be one of: ${ROOM_TYPES.join(', ')}.`]
  const gender = oneOf(r.genderRestriction, GENDERS)
  if (!gender) errors.genderRestriction = [`Must be one of: ${GENDERS.join(', ')}.`]
  if (!between(r.areaM2, LISTING.areaMin, LISTING.areaMax) || Math.round(r.areaM2! * 10) / 10 !== r.areaM2)
    errors.areaM2 = ['Area must be between 5 and 200 m² with at most one decimal place.']
  if (r.floor !== null && r.floor !== undefined && !between(r.floor, LISTING.floorMin, LISTING.floorMax)) errors.floor = ['Floor must be between -5 and 100.']
  if (!between(r.maxOccupants, LISTING.peopleMin, LISTING.peopleMax)) errors.maxOccupants = ['Maximum occupants must be between 1 and 10.']
  if (!between(r.monthlyRent, LISTING.priceMin, LISTING.priceMax)) errors.monthlyRent = ['Monthly rent must be between 300,000 and 50,000,000 VND.']
  if (r.deposit === null || r.deposit === undefined || r.deposit < 0 || (typeof r.monthlyRent === 'number' && r.deposit > r.monthlyRent * LISTING.depositMaxMonths))
    errors.deposit = ['Deposit must be between 0 and 3 times the monthly rent.']

  const description = (r.description ?? '').trim()
  if (description.length < LISTING.descriptionMin || description.length > LISTING.descriptionMax)
    errors.description = ['Description must be between 50 and 3,000 characters.']
  else if (PHONE_IN_TEXT.test(description)) errors.description = ['Description must not contain phone numbers. Buyers contact you through the app.']
  else if (LINK_IN_TEXT.test(description)) errors.description = ['Description must not contain links.']

  const images: RoomImage[] = []
  if (!r.images || r.images.length < LISTING.photosMin || r.images.length > LISTING.photosMax) errors.images = ['A listing needs between 3 and 15 photos.']
  else {
    for (const image of r.images) {
      const publicId = image.publicId?.trim() ?? ''
      const url = image.url?.trim() ?? ''
      // Ảnh dữ liệu giả lưu dạng data URL dài hơn 500 ký tự nhiều: chỉ giới hạn độ dài với link thật
      if (!publicId || publicId.length > 255 || (!url.startsWith('data:') && url.length > 500) || !isImageUrl(url)) {
        errors.images = ['Each photo needs a public id and an https URL to a JPG, PNG or WEBP file.']
        break
      }
      images.push({ publicId, url })
    }
    if (!errors.images && new Set(images.map((i) => i.publicId)).size !== images.length) errors.images = ['The same photo was added more than once.']
  }
  const amenityIds = [...new Set(r.amenityIds ?? [])]

  let status: RoomStatus = 'Available'
  let availableFrom: string | null = null
  if (forCreate) ({ status, availableFrom } = validateStatus(r.status ?? 'Available', r.availableFrom, errors, ['Available', 'AvailableSoon']))

  if (Object.keys(errors).length) throw invalid(errors)
  return {
    title,
    roomCode,
    roomType: roomType!,
    areaM2: r.areaM2!,
    floor: r.floor ?? null,
    maxOccupants: r.maxOccupants!,
    genderRestriction: gender!,
    monthlyRent: r.monthlyRent!,
    deposit: r.deposit!,
    description,
    images,
    amenityIds,
    status,
    availableFrom,
  }
}

// ---- Hỗ trợ (ListingService) ----

/** BR-10: Chủ trọ đã xác minh email, có họ tên và số điện thoại mới tạo, sửa được dãy trọ và phòng */
function ensureCanPost(user: MockUser) {
  if (!user.isVerified || !user.fullName.trim() || !user.phone) throw new ApiError(403, 'PROFILE_INCOMPLETE')
}

function findProperty(data: Db, landlordId: string, id: string): MockProperty {
  const p = activeProperty(data, id)
  if (!p || p.landlordId !== landlordId) throw new ApiError(404, 'PROPERTY_NOT_FOUND')
  return p
}

function findRoom(data: Db, landlordId: string, id: string): MockListing {
  const r = activeListing(data, id)
  if (!r || activeProperty(data, r.propertyId)?.landlordId !== landlordId) throw new ApiError(404, 'ROOM_NOT_FOUND')
  return r
}

/** Chỉ chọn mới được xã/phường đang dùng (mock không có xã/phường đã sáp nhập) */
function ensureWard(wardId: number) {
  if (!wards.some((w) => w.id === wardId)) throw invalid({ wardId: ['The selected ward does not exist.'] })
}

/** Tiện ích phải còn hiển thị, trừ tiện ích phòng đã chọn từ trước (BR-83) */
function ensureAmenities(ids: number[], alreadySelected: number[]) {
  const visible = new Set(amenities.map((a) => a.id))
  if (ids.some((id) => !visible.has(id) && !alreadySelected.includes(id))) throw invalid({ amenityIds: ['One or more amenities do not exist.'] })
}

const now = () => new Date().toISOString()

// ---- Dãy trọ ----

export function mockCreateProperty(token: string | null, input: PropertyInput): Promise<LandlordProperty> {
  return simulate(() => {
    const user = requireRole(token, 'Landlord')
    ensureCanPost(user)
    const valid = validateProperty(input)
    ensureWard(valid.wardId)
    return mutate((data) => {
      const at = now()
      const property: MockProperty = { id: crypto.randomUUID(), landlordId: user.id, ...valid, createdAt: at, updatedAt: at, deletedAt: null }
      data.listingProperties.push(property)
      return toPropertyResponse(data, property)
    })
  }, 450)
}

/** Dãy mới tạo đứng trước (ListingRepository.GetPropertiesAsync) */
export function mockGetProperties(token: string | null): Promise<LandlordProperty[]> {
  return simulate(() => {
    const user = requireRole(token, 'Landlord')
    return read((data) =>
      data.listingProperties
        .filter((p) => p.landlordId === user.id && !p.deletedAt)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((p) => toPropertyResponse(data, p)),
    )
  }, 300)
}

export function mockGetProperty(token: string | null, id: string): Promise<LandlordProperty> {
  return simulate(() => {
    const user = requireRole(token, 'Landlord')
    return read((data) => toPropertyResponse(data, findProperty(data, user.id, id)))
  }, 250)
}

export function mockUpdateProperty(token: string | null, id: string, input: PropertyInput): Promise<LandlordProperty> {
  return simulate(() => {
    const user = requireRole(token, 'Landlord')
    ensureCanPost(user)
    read((data) => findProperty(data, user.id, id))
    const valid = validateProperty(input)
    return mutate((data) => {
      const property = findProperty(data, user.id, id)
      if (valid.wardId !== property.wardId) ensureWard(valid.wardId)
      const at = now()
      const addressChanged = valid.addressLine !== property.addressLine || valid.wardId !== property.wardId
      const locationChanged = valid.latitude !== property.latitude || valid.longitude !== property.longitude
      Object.assign(property, valid, { updatedAt: at })
      // BR-11: sửa địa chỉ hoặc vị trí ghim đưa mọi phòng Đã duyệt về Chờ duyệt; giá điện nước, phí dịch vụ thì không
      if (addressChanged || locationChanged)
        for (const r of data.listingRooms)
          if (r.propertyId === id && !r.deletedAt && r.approvalStatus === 'Approved') Object.assign(r, { approvalStatus: 'PendingReview', submittedAt: at })
      return toPropertyResponse(data, property)
    })
  }, 450)
}

export function mockDeleteProperty(token: string | null, id: string): Promise<null> {
  return simulate(() => {
    const user = requireRole(token, 'Landlord')
    return mutate((data) => {
      const property = findProperty(data, user.id, id)
      // BR-17: không xóa được khi còn lượt thuê hoạt động; xóa mềm
      if (data.listingRooms.some((r) => r.propertyId === id && !r.deletedAt && r.activeTenancy)) throw new ApiError(409, 'ACTIVE_TENANCY')
      const at = now()
      for (const r of data.listingRooms) if (r.propertyId === id && !r.deletedAt) r.deletedAt = at
      property.deletedAt = at
      return null
    })
  }, 400)
}

// ---- Phòng ----

/**
 * BR-12 (ListingService.EnsureRoomCodeFreeAsync): mã phòng không trùng với phòng khác còn hoạt động trong cùng dãy, không phân biệt
 * hoa thường; phòng đang sửa giữ nguyên mã của mình thì được, phòng không có mã thì không kiểm tra.
 */
function ensureRoomCodeFree(data: Db, propertyId: string, roomCode: string | null, exceptId: string | null) {
  if (!roomCode) return
  const code = roomCode.toLowerCase()
  const taken = data.listingRooms.some(
    (r) => r.propertyId === propertyId && r.id !== exceptId && !r.deletedAt && r.roomCode?.trim().toLowerCase() === code,
  )
  if (taken) throw new ApiError(409, 'ROOM_CODE_TAKEN', { roomCode: ['Another room in this property already uses this room code.'] })
}

export function mockCreateRoom(token: string | null, propertyId: string, input: RoomInput): Promise<LandlordRoom> {
  return simulate(() => {
    const user = requireRole(token, 'Landlord')
    ensureCanPost(user)
    read((data) => findProperty(data, user.id, propertyId))
    const valid = validateRoom(input, true)
    ensureAmenities(valid.amenityIds, [])
    return mutate((data) => {
      findProperty(data, user.id, propertyId)
      ensureRoomCodeFree(data, propertyId, valid.roomCode, null)
      const at = now()
      // BR-11: tin mới bắt đầu ở Chờ duyệt
      const room: MockListing = {
        id: crypto.randomUUID(),
        propertyId,
        ...valid,
        approvalStatus: 'PendingReview',
        rejectionReasons: [],
        rejectionNote: null,
        submittedAt: at,
        reviewedAt: null,
        lastConfirmedAt: at,
        ratingAverage: 0,
        ratingCount: 0,
        boostEndsAt: null,
        createdAt: at,
        updatedAt: at,
        deletedAt: null,
        activeTenancy: null,
        baseStats: null,
      }
      data.listingRooms.push(room)
      return toRoomResponse(data, room)
    })
  }, 550)
}

/** Phòng của tôi, mới cập nhật đứng trước (ListingRepository.GetRoomsAsync) */
export function mockGetRooms(token: string | null, query: LandlordRoomsQuery): Promise<LandlordRoom[]> {
  return simulate(() => {
    const user = requireRole(token, 'Landlord')
    const errors: Errors = {}
    const approval = query.approvalStatus ? oneOf(query.approvalStatus, APPROVALS) : undefined
    if (query.approvalStatus?.trim() && !approval) errors.approvalStatus = [`Must be one of: ${APPROVALS.join(', ')}.`]
    const status = query.status ? oneOf(query.status, STATUSES) : undefined
    if (query.status?.trim() && !status) errors.status = [`Must be one of: ${STATUSES.join(', ')}.`]
    if (Object.keys(errors).length) throw invalid(errors)
    return read((data) =>
      data.listingRooms
        .filter((r) => {
          const p = activeListing(data, r.id) && activeProperty(data, r.propertyId)
          return p && p.landlordId === user.id
        })
        .filter((r) => (!query.propertyId || r.propertyId === query.propertyId) && (!approval || r.approvalStatus === approval) && (!status || r.status === status))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map((r) => toRoomResponse(data, r)),
    )
  }, 350)
}

export function mockGetRoom(token: string | null, id: string): Promise<LandlordRoom> {
  return simulate(() => {
    const user = requireRole(token, 'Landlord')
    return read((data) => toRoomResponse(data, findRoom(data, user.id, id)))
  }, 250)
}

export function mockUpdateRoom(token: string | null, id: string, input: RoomInput): Promise<LandlordRoom> {
  return simulate(() => {
    const user = requireRole(token, 'Landlord')
    ensureCanPost(user)
    const current = read((data) => findRoom(data, user.id, id))
    const valid = validateRoom(input, false)
    ensureAmenities(valid.amenityIds, current.amenityIds)
    return mutate((data) => {
      const room = findRoom(data, user.id, id)
      ensureRoomCodeFree(data, room.propertyId, valid.roomCode, room.id)
      const at = now()
      const sameImages = JSON.stringify(valid.images) === JSON.stringify(room.images.map(({ publicId, url }) => ({ publicId, url })))
      const keyFieldsChanged =
        valid.title !== room.title || valid.description !== room.description || valid.monthlyRent !== room.monthlyRent || valid.deposit !== room.deposit || !sameImages
      // BR-11: tin Đã duyệt sửa trường quan trọng thì về Chờ duyệt; BR-18: tin Bị từ chối sửa là gửi duyệt lại
      if ((room.approvalStatus === 'Approved' && keyFieldsChanged) || room.approvalStatus === 'Rejected')
        Object.assign(room, { approvalStatus: 'PendingReview', rejectionReasons: [], rejectionNote: null, submittedAt: at })
      // PUT không đổi trạng thái phòng (dùng PATCH status)
      const { status: _s, availableFrom: _a, ...fields } = valid
      Object.assign(room, fields, { lastConfirmedAt: at, updatedAt: at })
      return toRoomResponse(data, room)
    })
  }, 550)
}

export function mockUpdateRoomStatus(token: string | null, id: string, status: string, availableFrom: string | null): Promise<LandlordRoom> {
  return simulate(() => {
    const user = requireRole(token, 'Landlord')
    read((data) => findRoom(data, user.id, id))
    const errors: Errors = {}
    const next = validateStatus(status, availableFrom, errors, STATUSES)
    if (Object.keys(errors).length) throw invalid(errors)
    return mutate((data) => {
      const room = findRoom(data, user.id, id)
      // BR-14: phòng đang có lượt thuê thì không mở cho thuê lại
      if ((next.status === 'Available' || next.status === 'AvailableSoon') && room.activeTenancy) throw new ApiError(409, 'ACTIVE_TENANCY')
      const at = now()
      Object.assign(room, { status: next.status, availableFrom: next.availableFrom, lastConfirmedAt: at, updatedAt: at })
      return toRoomResponse(data, room)
    })
  }, 350)
}

export function mockConfirmRoomAvailable(token: string | null, id: string): Promise<LandlordRoom> {
  return simulate(() => {
    const user = requireRole(token, 'Landlord')
    return mutate((data) => {
      const room = findRoom(data, user.id, id)
      if (room.activeTenancy) throw new ApiError(409, 'ACTIVE_TENANCY')
      // BR-15: xác nhận lại thì tin hiển thị lại (phòng bị tự ẩn về Còn trống), không cần duyệt
      if (room.status === 'Hidden' || room.status === 'Rented') Object.assign(room, { status: 'Available', availableFrom: null })
      const at = now()
      Object.assign(room, { lastConfirmedAt: at, updatedAt: at })
      return toRoomResponse(data, room)
    })
  }, 350)
}

export function mockDeleteRoom(token: string | null, id: string): Promise<null> {
  return simulate(() => {
    const user = requireRole(token, 'Landlord')
    return mutate((data) => {
      const room = findRoom(data, user.id, id)
      if (room.activeTenancy) throw new ApiError(409, 'ACTIVE_TENANCY')
      room.deletedAt = now()
      return null
    })
  }, 400)
}

// ---- Thống kê (FR-LIST-08) ----

const DAY = 86_400_000

export function mockRoomStats(token: string | null, id: string): Promise<RoomStats> {
  return simulate(() => {
    const user = requireRole(token, 'Landlord')
    return read((data) => {
      const room = findRoom(data, user.id, id)
      const at = Date.now()
      const base = room.baseStats ?? Array<number>(11).fill(0)
      const live = (days: number): RoomStatsPeriod => {
        const from = at - days * DAY
        const inWindow = (iso: string) => Date.parse(iso) > from && Date.parse(iso) <= at
        const events = data.roomEvents.filter((e) => e.roomId === id && inWindow(e.at))
        return {
          views: events.filter((e) => e.type === 'View').length,
          phoneReveals: events.filter((e) => e.type === 'PhoneReveal').length,
          // Lượt lưu còn giữ của tài khoản chưa xóa (tài khoản đã xóa không còn trong users)
          saves: Object.entries(data.saved).filter(([uid]) => data.users.some((u) => u.id === uid)).flatMap(([, list]) => list).filter((s) => s.roomId === id && inWindow(s.at)).length,
          chats: data.conversations.filter((c) => c.roomId === id && c.type === 'RoomInquiry' && inWindow(c.createdAt)).length,
          appointments: data.appointments.filter((a) => a.roomId === id && inWindow(a.createdAt)).length,
        }
      }
      const add = (p: RoomStatsPeriod, offset: number): RoomStatsPeriod => ({
        views: p.views + base[offset],
        phoneReveals: p.phoneReveals + base[offset + 1],
        saves: p.saves + base[offset + 2],
        chats: p.chats + base[offset + 3],
        appointments: p.appointments + base[offset + 4],
      })
      const totalSaves = Object.entries(data.saved).filter(([uid]) => data.users.some((u) => u.id === uid)).flatMap(([, list]) => list).filter((s) => s.roomId === id).length
      return { roomId: id, generatedAt: new Date(at).toISOString(), last7Days: add(live(7), 0), last30Days: add(live(30), 5), totalSaves: totalSaves + base[10] }
    })
  }, 300)
}

// ---- Lượt thuê đang hoạt động (TenanciesController.LandlordTenancies) ----

export function mockLandlordTenancies(token: string | null, propertyId?: string): Promise<LandlordTenancyGroup[]> {
  return simulate(() => {
    const user = requireRole(token, 'Landlord')
    return read((data) =>
      data.listingProperties
        .filter((p) => p.landlordId === user.id && !p.deletedAt && (!propertyId || p.id === propertyId))
        .map((p) => ({
          propertyId: p.id,
          propertyName: p.name,
          tenancies: data.listingRooms
            .filter((r) => r.propertyId === p.id && !r.deletedAt && r.activeTenancy)
            .sort((a, b) => a.title.localeCompare(b.title, 'vi'))
            .map((r) => ({
              id: r.activeTenancy!.id,
              roomId: r.id,
              roomTitle: r.title,
              startDate: r.activeTenancy!.startDate,
              monthlyRent: r.monthlyRent,
              activeMembers: r.activeTenancy!.members,
              maxOccupants: r.maxOccupants,
              representative: {
                id: `${r.activeTenancy!.id.slice(0, -4)}0001`,
                userId: null,
                displayName: r.activeTenancy!.representative,
                avatarUrl: null,
                phone: null,
                isRepresentative: true,
                status: 'Active',
                inviteEmail: null,
                invitePhone: null,
                inviteExpiresAt: null,
                joinedAt: r.activeTenancy!.startDate,
                leftAt: null,
              },
              latestInvoice: null,
            })),
        }))
        .filter((g) => g.tenancies.length > 0)
        .sort((a, b) => a.propertyName.localeCompare(b.propertyName, 'vi')),
    )
  }, 300)
}
