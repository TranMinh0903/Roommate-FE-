// Form dãy trọ (FR-LIST-01): giá trị đang nhập, kiểm tra trên trình duyệt cùng quy tắc với ListingValidator.ValidateProperty,
// đổi sang PropertyInput để gửi backend, và đổi câu lỗi tiếng Anh theo trường của backend thành câu theo ngôn ngữ đang chọn.
// Dùng chung cho hộp thoại Thêm/Sửa dãy trọ và bước 1 của Đăng phòng.

import type { TFunction } from 'i18next'
import type { LandlordProperty, PropertyInput } from '@/types/listing'
import type { FeeBillingType, WaterBillingType } from '@/types/roomDetail'
import { collapseSpaces } from '@/lib/listing'
import { PROPERTY } from '@/lib/rules'

export type PropertyDraft = {
  name: string
  provinceCode: string
  /** Mã xã/phường dạng chuỗi ("" là chưa chọn) */
  wardId: string
  addressLine: string
  latitude: number | null
  longitude: number | null
  /** Số tiền dạng chuỗi chữ số ("" là chưa nhập) */
  electricityPrice: string
  waterPrice: string
  waterBillingType: WaterBillingType
  internetFee: string
  internetBillingType: FeeBillingType
  trashFee: string
  trashBillingType: FeeBillingType
  parkingFee: string
  parkingBillingType: FeeBillingType
  /** "HH:mm"; "" là giờ giấc tự do */
  curfewTime: string
  sharedWithLandlord: boolean
  allowPets: boolean
}

export type PropertyField =
  | 'name'
  | 'provinceCode'
  | 'wardId'
  | 'addressLine'
  | 'location'
  | 'electricityPrice'
  | 'waterPrice'
  | 'internetFee'
  | 'trashFee'
  | 'parkingFee'
  | 'curfewTime'

export type PropertyErrors = Partial<Record<PropertyField, string>>

/** Tỉnh mặc định khi tạo dãy mới: TP. Hồ Chí Minh */
export const DEFAULT_PROVINCE = '79'

export function emptyPropertyDraft(): PropertyDraft {
  return {
    name: '',
    provinceCode: DEFAULT_PROVINCE,
    wardId: '',
    addressLine: '',
    latitude: null,
    longitude: null,
    electricityPrice: '',
    waterPrice: '',
    waterBillingType: 'PerPerson',
    internetFee: '0',
    internetBillingType: 'PerRoom',
    trashFee: '0',
    trashBillingType: 'PerRoom',
    parkingFee: '0',
    parkingBillingType: 'PerPerson',
    curfewTime: '',
    sharedWithLandlord: false,
    allowPets: false,
  }
}

export function propertyToDraft(p: LandlordProperty): PropertyDraft {
  return {
    name: p.name,
    provinceCode: p.provinceCode,
    wardId: String(p.wardId),
    addressLine: p.addressLine,
    latitude: p.latitude,
    longitude: p.longitude,
    electricityPrice: String(p.electricityPrice),
    waterPrice: String(p.waterPrice),
    waterBillingType: p.waterBillingType,
    internetFee: String(p.internetFee),
    internetBillingType: p.internetBillingType,
    trashFee: String(p.trashFee),
    trashBillingType: p.trashBillingType,
    parkingFee: String(p.parkingFee),
    parkingBillingType: p.parkingBillingType,
    curfewTime: p.curfewTime ?? '',
    sharedWithLandlord: p.sharedWithLandlord,
    allowPets: p.allowPets,
  }
}

const amount = (text: string) => (text === '' ? null : Number(text))

export function draftToInput(d: PropertyDraft): PropertyInput {
  return {
    name: collapseSpaces(d.name),
    addressLine: collapseSpaces(d.addressLine),
    wardId: d.wardId ? Number(d.wardId) : null,
    latitude: d.latitude,
    longitude: d.longitude,
    electricityPrice: amount(d.electricityPrice),
    waterPrice: amount(d.waterPrice),
    waterBillingType: d.waterBillingType,
    internetFee: amount(d.internetFee),
    internetBillingType: d.internetBillingType,
    trashFee: amount(d.trashFee),
    trashBillingType: d.trashBillingType,
    parkingFee: amount(d.parkingFee),
    parkingBillingType: d.parkingBillingType,
    curfewTime: d.curfewTime || null,
    sharedWithLandlord: d.sharedWithLandlord,
    allowPets: d.allowPets,
  }
}

export function insideVietnam(lat: number | null, lng: number | null): boolean {
  return lat !== null && lng !== null && lat >= PROPERTY.latMin && lat <= PROPERTY.latMax && lng >= PROPERTY.lngMin && lng <= PROPERTY.lngMax
}

/** Kiểm tra như ListingValidator.ValidateProperty; câu lỗi theo ngôn ngữ đang chọn */
export function validatePropertyDraft(d: PropertyDraft, t: TFunction): PropertyErrors {
  const e: PropertyErrors = {}
  const name = collapseSpaces(d.name)
  if (!name) e.name = t('properties.form.errors.nameRequired')
  else if (name.length > PROPERTY.nameMax) e.name = t('properties.form.errors.nameMax', { max: PROPERTY.nameMax })
  if (!d.provinceCode) e.provinceCode = t('properties.form.errors.provinceRequired')
  if (!d.wardId) e.wardId = t('properties.form.errors.wardRequired')
  const address = collapseSpaces(d.addressLine)
  if (!address) e.addressLine = t('properties.form.errors.addressRequired')
  else if (address.length > PROPERTY.addressMax) e.addressLine = t('properties.form.errors.addressMax', { max: PROPERTY.addressMax })
  if (!insideVietnam(d.latitude, d.longitude)) e.location = t('properties.form.errors.location')
  if (d.electricityPrice === '' || Number(d.electricityPrice) > PROPERTY.electricityMax) e.electricityPrice = t('properties.form.errors.electricity')
  for (const key of ['waterPrice', 'internetFee', 'trashFee', 'parkingFee'] as const) {
    if (d[key] === '' || Number(d[key]) > PROPERTY.feeMax) e[key] = t('properties.form.errors.fee')
  }
  return e
}

/** Câu lỗi theo trường của backend (tiếng Anh) → câu theo ngôn ngữ đang chọn, đặt dưới đúng ô */
export function serverPropertyErrors(fieldErrors: Record<string, string[]>, t: TFunction): PropertyErrors {
  const e: PropertyErrors = {}
  const first = (key: string) => fieldErrors[key]?.[0]
  if (first('name')) e.name = /exceed/.test(first('name')!) ? t('properties.form.errors.nameMax', { max: PROPERTY.nameMax }) : t('properties.form.errors.nameRequired')
  if (first('addressLine'))
    e.addressLine = /exceed/.test(first('addressLine')!) ? t('properties.form.errors.addressMax', { max: PROPERTY.addressMax }) : t('properties.form.errors.addressRequired')
  if (first('wardId'))
    e.wardId = /merger/.test(first('wardId')!) ? t('properties.form.errors.wardRetired') : /exist/.test(first('wardId')!) ? t('properties.form.errors.wardMissing') : t('properties.form.errors.wardRequired')
  if (first('location')) e.location = t('properties.form.errors.location')
  if (first('electricityPrice')) e.electricityPrice = t('properties.form.errors.electricity')
  for (const key of ['waterPrice', 'internetFee', 'trashFee', 'parkingFee'] as const) if (first(key)) e[key] = t('properties.form.errors.fee')
  if (first('curfewTime')) e.curfewTime = t('properties.form.errors.curfew')
  return e
}

/** Địa chỉ hoặc vị trí ghim đổi so với dãy đã lưu: các phòng Đã duyệt sẽ về Chờ duyệt (BR-11) */
export function addressChanged(d: PropertyDraft, p: LandlordProperty): boolean {
  return collapseSpaces(d.addressLine) !== p.addressLine || Number(d.wardId) !== p.wardId || d.latitude !== p.latitude || d.longitude !== p.longitude
}
