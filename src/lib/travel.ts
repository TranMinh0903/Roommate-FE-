import type { RoomSummary, TravelMode } from '@/types/room'
import { formatDistance } from './format'
import { TRAVEL_MODE_LABEL } from './labels'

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
  const minutes = mode === 'walk' ? c.walkMinutes : mode === 'bike' ? c.bikeMinutes : c.motorbikeMinutes
  const km = formatDistance(c.straightLineMeters)
  if (minutes === null) return { text: `Cách trường ${km} đường chim bay`, estimated: false }
  const time = `${minutes} phút ${TRAVEL_MODE_LABEL[mode]}`
  return { text: first === 'minutes' ? `${time} · ${km} tới trường` : `${km} · ${time} tới trường`, estimated: true }
}
