// Thông tin phòng đang soạn ở Đăng phòng (FR-LIST-02, FR-LIST-03): giá trị form, kiểm tra cùng quy tắc với
// ListingValidator.ValidateRoom (BR-12, BR-14), đổi sang RoomInput, đổi câu lỗi theo trường của backend, và cho biết lần sửa nào
// đưa tin đã duyệt về Chờ duyệt (BR-11).

import type { TFunction } from 'i18next'
import type { LandlordRoom, RoomInput } from '@/types/listing'
import type { GenderRestriction, RoomType } from '@/types/room'
import type { RoomImage } from '@/types/roomDetail'
import { collapseSpaces, isValidAvailableFrom, LINK_IN_TEXT, PHONE_IN_TEXT, vnToday } from '@/lib/listing'
import { LISTING, LISTING_LIFECYCLE } from '@/lib/rules'

export type RoomDraft = {
  title: string
  roomCode: string
  roomType: RoomType
  /** Tầng dạng chuỗi ("" là không ghi, "0" là tầng trệt) */
  floor: string
  /** Diện tích dạng chuỗi số, tối đa một chữ số thập phân ("20.5") */
  areaM2: string
  maxOccupants: number
  genderRestriction: GenderRestriction
  /** Số tiền dạng chuỗi chữ số */
  monthlyRent: string
  deposit: string
  /** Tình trạng khi đăng (chỉ khi tạo mới) */
  status: 'Available' | 'AvailableSoon'
  availableFrom: string
  amenityIds: number[]
  /** Ảnh đã tải lên, ảnh đầu tiên là ảnh bìa */
  images: RoomImage[]
  description: string
}

export type RoomField =
  | 'title'
  | 'roomCode'
  | 'roomType'
  | 'floor'
  | 'areaM2'
  | 'maxOccupants'
  | 'genderRestriction'
  | 'monthlyRent'
  | 'deposit'
  | 'availableFrom'
  | 'amenityIds'
  | 'images'
  | 'description'

export type RoomErrors = Partial<Record<RoomField, string>>

/** Bước của từng ô: lỗi từ backend thì mở đúng bước đó */
export const FIELD_STEP: Record<RoomField, 2 | 3> = {
  title: 2,
  roomCode: 2,
  roomType: 2,
  floor: 2,
  areaM2: 2,
  maxOccupants: 2,
  genderRestriction: 2,
  monthlyRent: 2,
  deposit: 2,
  availableFrom: 2,
  amenityIds: 2,
  images: 3,
  description: 3,
}

export function emptyRoomDraft(): RoomDraft {
  return {
    title: '',
    roomCode: '',
    roomType: 'BoardingRoom',
    floor: '',
    areaM2: '',
    maxOccupants: 2,
    genderRestriction: 'Any',
    monthlyRent: '',
    deposit: '',
    status: 'Available',
    availableFrom: '',
    amenityIds: [],
    images: [],
    description: '',
  }
}

export function roomToDraft(r: LandlordRoom): RoomDraft {
  return {
    title: r.title,
    roomCode: r.roomCode ?? '',
    roomType: r.roomType,
    floor: r.floor === null ? '' : String(r.floor),
    areaM2: String(r.areaM2),
    maxOccupants: r.maxOccupants,
    genderRestriction: r.genderRestriction,
    monthlyRent: String(r.monthlyRent),
    deposit: String(r.deposit),
    status: r.status === 'AvailableSoon' ? 'AvailableSoon' : 'Available',
    availableFrom: r.availableFrom ?? '',
    amenityIds: r.amenityIds,
    images: r.images,
    description: r.description,
  }
}

/** Bản sao làm bản nháp mới cùng dãy (FR-LIST-07): giữ mọi thông tin trừ ảnh; mã phòng thêm "-B" */
export function copyRoomDraft(r: LandlordRoom): RoomDraft {
  return { ...roomToDraft(r), roomCode: r.roomCode ? `${r.roomCode}-B`.slice(0, LISTING.roomCodeMax) : '', images: [], status: 'Available', availableFrom: '' }
}

/** "Đăng thêm phòng giống phòng này": giữ giá, diện tích, tiện ích; tiêu đề, ảnh, mô tả để trống; mã phòng tăng một (P204 → P205) */
export function nextRoomDraft(d: RoomDraft): RoomDraft {
  const m = /^(.*?)(\d+)$/.exec(d.roomCode.trim())
  const code = m ? `${m[1]}${String(Number(m[2]) + 1).padStart(m[2].length, '0')}` : ''
  return { ...d, title: '', roomCode: code, images: [], description: '', status: 'Available', availableFrom: '' }
}

const num = (text: string) => (text.trim() === '' ? null : Number(text))

export function draftToRoomInput(d: RoomDraft, forCreate: boolean): RoomInput {
  return {
    title: collapseSpaces(d.title),
    roomCode: d.roomCode.trim() || null,
    roomType: d.roomType,
    areaM2: num(d.areaM2),
    floor: num(d.floor),
    maxOccupants: d.maxOccupants,
    genderRestriction: d.genderRestriction,
    monthlyRent: num(d.monthlyRent),
    deposit: num(d.deposit),
    description: d.description.trim(),
    images: d.images,
    amenityIds: d.amenityIds,
    ...(forCreate ? { status: d.status, availableFrom: d.status === 'AvailableSoon' ? d.availableFrom || null : null } : {}),
  }
}

/** Ngày trống gợi ý khi vừa chọn Sắp trống */
export function defaultAvailableFrom(): string {
  return vnToday(7)
}

// ---- Kiểm tra ----

export function descriptionProblem(text: string): 'length' | 'phone' | 'link' | null {
  const d = text.trim()
  if (d.length < LISTING.descriptionMin || d.length > LISTING.descriptionMax) return 'length'
  if (PHONE_IN_TEXT.test(d)) return 'phone'
  if (LINK_IN_TEXT.test(d)) return 'link'
  return null
}

/** Mã phòng đã dùng trong một dãy, viết thường (BR-12: không trùng trong dãy, không phân biệt hoa thường), bỏ phòng đang sửa */
export function takenRoomCodes(rooms: readonly LandlordRoom[], propertyId: string | null, exceptRoomId: string | null): Set<string> {
  return new Set(
    rooms
      .filter((r) => r.propertyId === propertyId && r.id !== exceptRoomId && r.roomCode?.trim())
      .map((r) => r.roomCode!.trim().toLowerCase()),
  )
}

/** Lỗi của bước 2 (thông tin phòng); câu theo ngôn ngữ đang chọn. `taken`: mã phòng khác trong dãy đã dùng (takenRoomCodes) */
export function roomInfoErrors(d: RoomDraft, forCreate: boolean, t: TFunction, taken: ReadonlySet<string> = new Set()): RoomErrors {
  const e: RoomErrors = {}
  const title = collapseSpaces(d.title)
  if (title.length < LISTING.titleMin || title.length > LISTING.titleMax)
    e.title = t('listing.errors.title', { min: LISTING.titleMin, max: LISTING.titleMax, count: title.length })
  const code = d.roomCode.trim()
  if (code.length > LISTING.roomCodeMax) e.roomCode = t('listing.errors.roomCode', { max: LISTING.roomCodeMax })
  else if (code && taken.has(code.toLowerCase())) e.roomCode = t('listing.errors.roomCodeTaken', { code })
  const area = num(d.areaM2)
  if (area === null || area < LISTING.areaMin || area > LISTING.areaMax || Math.round(area * 10) / 10 !== area)
    e.areaM2 = t('listing.errors.area', { min: LISTING.areaMin, max: LISTING.areaMax })
  const floor = num(d.floor)
  if (floor !== null && (!Number.isInteger(floor) || floor < LISTING.floorMin || floor > LISTING.floorMax))
    e.floor = t('listing.errors.floor', { min: LISTING.floorMin, max: LISTING.floorMax })
  if (d.maxOccupants < LISTING.peopleMin || d.maxOccupants > LISTING.peopleMax) e.maxOccupants = t('listing.errors.people', { min: LISTING.peopleMin, max: LISTING.peopleMax })
  const rent = num(d.monthlyRent)
  if (rent === null || rent < LISTING.priceMin || rent > LISTING.priceMax) e.monthlyRent = t('listing.errors.rent')
  const deposit = num(d.deposit)
  if (deposit === null) e.deposit = t('listing.errors.depositRequired')
  else if (rent !== null && deposit > rent * LISTING.depositMaxMonths) e.deposit = t('listing.errors.deposit', { months: LISTING.depositMaxMonths })
  if (forCreate && d.status === 'AvailableSoon' && !isValidAvailableFrom(d.availableFrom))
    e.availableFrom = t('listing.errors.availableFrom', { days: LISTING_LIFECYCLE.availableSoonMaxDays })
  return e
}

/** Lỗi của bước 3 (ảnh và mô tả) */
export function photoErrors(d: RoomDraft, t: TFunction): RoomErrors {
  const e: RoomErrors = {}
  if (d.images.length < LISTING.photosMin || d.images.length > LISTING.photosMax)
    e.images = t('listing.errors.photos', { min: LISTING.photosMin, max: LISTING.photosMax, count: d.images.length })
  const problem = descriptionProblem(d.description)
  if (problem === 'length') e.description = t('listing.errors.descriptionLength', { min: LISTING.descriptionMin, max: LISTING.descriptionMax, count: d.description.trim().length })
  else if (problem === 'phone') e.description = t('listing.errors.descriptionPhone')
  else if (problem === 'link') e.description = t('listing.errors.descriptionLink')
  return e
}

/** Câu lỗi tiếng Anh theo trường của backend → câu theo ngôn ngữ đang chọn */
export function serverRoomErrors(fieldErrors: Record<string, string[]>, d: RoomDraft, t: TFunction): RoomErrors {
  const e: RoomErrors = {}
  const has = (key: string) => Boolean(fieldErrors[key]?.length)
  const first = (key: string) => fieldErrors[key]?.[0] ?? ''
  const local = { ...roomInfoErrors(d, true, t), ...photoErrors(d, t) }
  if (has('title')) e.title = local.title ?? t('listing.errors.title', { min: LISTING.titleMin, max: LISTING.titleMax, count: collapseSpaces(d.title).length })
  if (has('roomCode'))
    e.roomCode = /already uses/.test(first('roomCode'))
      ? t('listing.errors.roomCodeTaken', { code: d.roomCode.trim() })
      : t('listing.errors.roomCode', { max: LISTING.roomCodeMax })
  if (has('roomType')) e.roomType = t('listing.errors.roomType')
  if (has('genderRestriction')) e.genderRestriction = t('listing.errors.gender')
  if (has('areaM2')) e.areaM2 = t('listing.errors.area', { min: LISTING.areaMin, max: LISTING.areaMax })
  if (has('floor')) e.floor = t('listing.errors.floor', { min: LISTING.floorMin, max: LISTING.floorMax })
  if (has('maxOccupants')) e.maxOccupants = t('listing.errors.people', { min: LISTING.peopleMin, max: LISTING.peopleMax })
  if (has('monthlyRent')) e.monthlyRent = t('listing.errors.rent')
  if (has('deposit')) e.deposit = t('listing.errors.deposit', { months: LISTING.depositMaxMonths })
  if (has('status') || has('availableFrom')) e.availableFrom = t('listing.errors.availableFrom', { days: LISTING_LIFECYCLE.availableSoonMaxDays })
  if (has('amenityIds')) e.amenityIds = t('listing.errors.amenities')
  if (has('images'))
    e.images = /once/.test(first('images'))
      ? t('listing.errors.photoDuplicate')
      : /public id/.test(first('images'))
        ? t('listing.errors.photoFormat')
        : t('listing.errors.photos', { min: LISTING.photosMin, max: LISTING.photosMax, count: d.images.length })
  if (has('description'))
    e.description = /phone/.test(first('description'))
      ? t('listing.errors.descriptionPhone')
      : /links/.test(first('description'))
        ? t('listing.errors.descriptionLink')
        : t('listing.errors.descriptionLength', { min: LISTING.descriptionMin, max: LISTING.descriptionMax, count: d.description.trim().length })
  return e
}

// ---- Duyệt lại (BR-11, BR-18) ----

export type KeyField = 'title' | 'description' | 'monthlyRent' | 'deposit' | 'images'

/** Trường quan trọng đã sửa so với tin đang có: tin Đã duyệt sửa các trường này thì về Chờ duyệt (ListingService.UpdateRoomAsync) */
export function changedKeyFields(d: RoomDraft, r: LandlordRoom): KeyField[] {
  const changed: KeyField[] = []
  if (collapseSpaces(d.title) !== r.title) changed.push('title')
  if (d.description.trim() !== r.description) changed.push('description')
  if (num(d.monthlyRent) !== r.monthlyRent) changed.push('monthlyRent')
  if (num(d.deposit) !== r.deposit) changed.push('deposit')
  const same = d.images.length === r.images.length && d.images.every((img, i) => img.publicId === r.images[i].publicId && img.url === r.images[i].url)
  if (!same) changed.push('images')
  return changed
}

/** Kết quả khi lưu bản sửa: gửi duyệt lại (Bị từ chối, hoặc Đã duyệt mà sửa trường quan trọng) hay giữ trạng thái duyệt */
export function editOutcome(d: RoomDraft, r: LandlordRoom): 'resubmit' | 'review' | 'keep' {
  if (r.approvalStatus === 'Rejected') return 'resubmit'
  if (r.approvalStatus === 'Approved') return changedKeyFields(d, r).length ? 'review' : 'keep'
  return 'keep'
}
