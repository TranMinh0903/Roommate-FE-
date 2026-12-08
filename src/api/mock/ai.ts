import type { ListingDescriptionRequest, ListingDescriptionResponse } from '../ai'
import type { FeeBillingType, WaterBillingType } from '@/types/roomDetail'
import { ApiError } from '../client'
import { amenities, campuses } from './data'
import { invalid, simulate } from './delay'
import { mutate, read, requireRole } from './db'
import { activeProperty } from './landlord'
import { wardInfo } from './locations'

// Bản giả của POST /api/ai/listing-description (AiService.WriteDescriptionAsync): cùng kiểm tra, cùng hạn mức 10 lượt mỗi ngày
// (tính lại lúc 0:00 giờ Việt Nam), cùng mã lỗi. Không gọi Gemini: ghép một bản nháp tiếng Anh cố định từ đúng các thông tin
// backend gửi cho AI (thông số phòng, phí, nội quy, tiện ích, xã/phường, tỉnh, trường trong 5 km), không thêm gì khác (BR-75).
// Gọi lại ("Viết lại") thì đổi sang cách viết thứ hai.

const DAILY_LIMIT = 10 // GeminiSettings.DailyDescriptionLimit
const HOUR = 3_600_000

/** 0:00 hôm nay theo giờ Việt Nam (UTC) */
function vnDayStart(now: number) {
  const vn = new Date(now + 7 * HOUR)
  return Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate()) - 7 * HOUR
}

const vnd = (n: number) => `${n.toLocaleString('en-US')} VND`
const TYPE: Record<string, string> = { BoardingRoom: 'boarding room', MiniApartment: 'mini apartment', Dormitory: 'dormitory room', WholeHouse: 'whole house' }
const WATER: Record<WaterBillingType, string> = { PerCubicMeter: 'per cubic meter', PerPerson: 'per person each month', FixedPerRoom: 'per room each month' }
const FEE: Record<FeeBillingType, string> = { PerRoom: 'per room', PerPerson: 'per person' }

function km(lat1: number, lng1: number, lat2: number, lng2: number) {
  const rad = Math.PI / 180
  const a = Math.sin(((lat2 - lat1) * rad) / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(a))
}

export function mockWriteDescription(token: string | null, r: ListingDescriptionRequest): Promise<ListingDescriptionResponse> {
  return simulate(() => {
    const user = requireRole(token, 'Landlord')
    const errors: Record<string, string[]> = {}
    if (!r.propertyId) errors.propertyId = ['Choose the property this room belongs to.']
    if (!TYPE[r.roomType]) errors.roomType = ['Room type must be BoardingRoom, MiniApartment, Dormitory or WholeHouse.']
    if (!(r.areaM2 > 0 && r.areaM2 <= 1000)) errors.areaM2 = ['Area must be between 1 and 1,000 m².']
    if (!(r.monthlyRent > 0 && r.monthlyRent <= 100_000_000)) errors.monthlyRent = ['Monthly rent must be between 1 and 100,000,000 VND.']
    if (!(r.maxOccupants >= 1 && r.maxOccupants <= 20)) errors.maxOccupants = ['Maximum occupants must be between 1 and 20.']
    if (r.deposit !== null && r.deposit < 0) errors.deposit = ['Deposit must not be negative.']
    if (Object.keys(errors).length) throw invalid(errors)

    const p = read((data) => activeProperty(data, r.propertyId))
    if (!p || p.landlordId !== user.id) throw new ApiError(404, 'PROPERTY_NOT_FOUND')

    return mutate((data) => {
      const now = Date.now()
      const start = vnDayStart(now)
      const used = (data.aiDescriptionUses[user.id] ?? []).filter((at) => Date.parse(at) >= start)
      if (used.length >= DAILY_LIMIT) throw new ApiError(429, 'AI_QUOTA_EXCEEDED', {}, Math.max(1, Math.ceil((start + 24 * HOUR - now) / 1000)))
      data.aiDescriptionUses[user.id] = [...used, new Date(now).toISOString()]

      const ward = wardInfo(p.wardId)
      const area = ward ? `${ward.wardName}, ${ward.provinceName}` : 'the area'
      const people = `${r.maxOccupants} ${r.maxOccupants === 1 ? 'person' : 'people'}`
      const gender = r.genderRestriction === 'Male' ? ', male tenants only' : r.genderRestriction === 'Female' ? ', female tenants only' : ''
      const floor = r.floor === null ? '' : r.floor === 0 ? ' on the ground floor' : ` on floor ${r.floor}`
      const near = campuses
        .map((c) => ({ c, d: km(p.latitude, p.longitude, c.latitude, c.longitude) }))
        .filter((x) => x.d <= 5)
        .sort((a, b) => a.d - b.d)
        .slice(0, 3)
        .map((x) => `${x.c.schoolName} - ${x.c.name} (about ${x.d.toFixed(1)} km)`)
      const fee = (label: string, amount: number, billing: FeeBillingType) => (amount ? `${label} is ${vnd(amount)} ${FEE[billing]}` : `${label} is free`)
      const room = amenities.filter((a) => r.amenityIds.includes(a.id)).map((a) => a.name.toLowerCase())
      const deposit = r.deposit ? `The deposit is ${vnd(r.deposit)}.` : 'No deposit is required.'
      const costs = [
        `The rent is ${vnd(r.monthlyRent)}/month. ${deposit}`,
        `Electricity costs ${vnd(p.electricityPrice)} per kWh and water is ${vnd(p.waterPrice)} ${WATER[p.waterBillingType]}.`,
        `${fee('Internet', p.internetFee, p.internetBillingType)}, ${fee('trash collection', p.trashFee, p.trashBillingType)}, and ${fee('parking', p.parkingFee, p.parkingBillingType)}.`,
      ].join(' ')
      const rules = [
        p.curfewTime ? `The gate closes at ${p.curfewTime}.` : 'The hours are free, with no curfew.',
        p.sharedWithLandlord ? 'The landlord lives in the same building.' : 'You do not share the building with the landlord.',
        p.allowPets ? 'Pets are allowed.' : 'Pets are not allowed.',
      ].join(' ')
      const kit = room.length ? `The room comes with ${room.join(', ')}.` : 'Amenities are not listed for this room yet.'
      const campusText = near.length ? `Nearby campuses: ${near.join('; ')}.` : 'There is no campus within 5 km in the listing details.'
      const variant = used.length % 2
      const paragraphs =
        variant === 0
          ? [
              `This ${TYPE[r.roomType]} has ${r.areaM2} m² of space${floor} and fits up to ${people}${gender}. It is located in ${area}. ${campusText}`,
              `Monthly costs are simple to plan. ${costs}`,
              `House rules: ${rules} ${kit}`,
            ]
          : [
              `Looking for a place near your campus in ${area}? This ${r.areaM2} m² ${TYPE[r.roomType]}${floor} is for up to ${people}${gender}. ${kit}`,
              `Here is what you pay each month. ${costs}`,
              `${rules} ${campusText}`,
            ]
      let text = paragraphs.join('\n\n')
      // BR-75: bản nháp phải từ 100 từ; câu thêm chỉ nhắc lại cách tính tiền, không thêm thông tin mới
      if (text.split(/\s+/).length < 100)
        text += '\n\nAll prices above come from the shared price list of the building, so you can work out your monthly budget before you book a viewing in the app.'
      return { description: text, remainingToday: DAILY_LIMIT - used.length - 1 }
    })
  }, 1200)
}
