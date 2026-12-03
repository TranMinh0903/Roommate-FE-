import i18n from '@/i18n'
import type { RoomSummary, TravelMode } from '@/types/room'
import { formatDistance } from './format'
import { travelModeLabel } from './labels'

type TravelInfo = Pick<NonNullable<RoomSummary['campus']>, 'straightLineMeters' | 'walkMinutes' | 'bikeMinutes' | 'motorbikeMinutes'>

export function minutesBy(travel: TravelInfo, mode: TravelMode): number | null {
  return mode === 'walk' ? travel.walkMinutes : mode === 'bike' ? travel.bikeMinutes : travel.motorbikeMinutes
}

/**
 * Dòng "đi tới trường" trên thẻ phòng:
 * - "0,6 km · 3 phút xe máy tới trường" (lọc theo bán kính), hoặc "4 phút xe đạp · 1,1 km tới trường" (lọc theo thời gian);
 * - backend chưa tính xong thời gian đi (BR-24) thì chỉ có "Cách trường 0,6 km đường chim bay".
 * `estimated`: có số phút (là ước tính) hay không, để ghi chú "(ước tính)" cho đúng.
 */
export function travelText(
  room: RoomSummary,
  mode: TravelMode = 'motorbike',
  first: 'minutes' | 'distance' = 'distance',
): { text: string; estimated: boolean } | null {
  const c = room.campus
  if (!c) return null
  const minutes = minutesBy(c, mode)
  const km = formatDistance(c.straightLineMeters)
  if (minutes === null) return { text: i18n.t('travel.straightOnly', { km }), estimated: false }
  const time = i18n.t('travel.minutes', { count: minutes, mode: travelModeLabel(mode) })
  return { text: i18n.t(first === 'minutes' ? 'travel.timeFirst' : 'travel.distanceFirst', { time, km }), estimated: true }
}
