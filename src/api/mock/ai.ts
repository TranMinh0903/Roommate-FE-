import type { ListingDescriptionRequest, ListingDescriptionResponse } from '../ai'
import { ApiError } from '../client'
import { amenities, campuses } from './data'
import { invalid, simulate } from './delay'
import { mutate, read, requireRole } from './db'
import { activeProperty } from './landlord'
import { wardInfo } from './locations'

// Bản giả của POST /api/ai/listing-description (AiService.WriteDescriptionAsync): cùng kiểm tra, cùng hạn mức 10 lượt mỗi ngày
// (tính lại lúc 0:00 giờ Việt Nam), cùng mã lỗi. Không gọi Gemini: ghép một bản nháp tiếng Anh cố định từ đúng các thông tin
// backend gửi cho AI (thông số phòng, nội quy, tiện ích, xã/phường, tỉnh, trường trong 5 km), không thêm gì khác (BR-75).
// Giống backend: không ghi giá thuê, tiền cọc hay phí nào (giá đổi sau khi đăng thì mô tả sẽ sai; trang phòng có bảng giá riêng).
// Gọi lại ("Viết lại") thì đổi sang cách viết thứ hai.

const DAILY_LIMIT = 10 // GeminiSettings.DailyDescriptionLimit
const HOUR = 3_600_000

/** 0:00 hôm nay theo giờ Việt Nam (UTC) */
function vnDayStart(now: number) {
  const vn = new Date(now + 7 * HOUR)
  return Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate()) - 7 * HOUR
}

const TYPE: Record<string, string> = { BoardingRoom: 'boarding room', MiniApartment: 'mini apartment', Dormitory: 'dormitory room', WholeHouse: 'whole house' }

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
    if (!(r.maxOccupants >= 1 && r.maxOccupants <= 20)) errors.maxOccupants = ['Maximum occupants must be between 1 and 20.']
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
      const room = amenities.filter((a) => r.amenityIds.includes(a.id)).map((a) => a.name.toLowerCase())
      const costs =
        'The rent, deposit, electricity, water and service fees are in the price list next to this description, always with the latest prices, and you can work out a monthly estimate there before you book a viewing.'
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
              `Costs are simple to plan. ${costs}`,
              `House rules: ${rules} ${kit}`,
            ]
          : [
              `Looking for a place near your campus in ${area}? This ${r.areaM2} m² ${TYPE[r.roomType]}${floor} is for up to ${people}${gender}. ${kit}`,
              `What about the costs? ${costs}`,
              `${rules} ${campusText}`,
            ]
      let text = paragraphs.join('\n\n')
      // BR-75: bản nháp phải từ 100 từ; câu thêm chỉ nhắc cách nhắn tin và đặt lịch, không thêm thông tin mới
      if (text.split(/\s+/).length < 100)
        text += '\n\nIf the room looks right for you, send the landlord a message or book a viewing time in the app, and you will hear back as soon as the landlord replies.'
      return { description: text, remainingToday: DAILY_LIMIT - used.length - 1 }
    })
  }, 1200)
}
