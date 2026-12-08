import type { ProfileGender } from '@/types/auth'
import type { GuestFrequency, PreferredGender, RoommateCriterion, SleepSchedule } from '@/types/roommate'

// Bản giả của RoommateScorer.cs (backend): lọc cứng BR-42 và điểm hợp nhau BR-43 (bảng 12.5a của SRS), hàm thuần.
// Giữ đúng từng con số như backend để gợi ý trong dữ liệu giả có thứ tự giống thật. Đổi trọng số ở backend thì sửa cả ở đây.

/** Phần hồ sơ cần để lọc và chấm điểm (gender lấy từ hồ sơ người dùng) */
export type ScorableProfile = {
  gender: ProfileGender | null
  preferredGender: PreferredGender
  provinceCode: string
  campusId: string | null
  preferredWardIds: number[]
  budgetMin: number
  budgetMax: number
  /** "2026-12-20" */
  moveInDate: string
  sleepSchedule: SleepSchedule
  cleanliness: number
  noiseTolerance: number
  smokes: boolean
  hasPet: boolean
  acceptsPet: boolean
  guestFrequency: GuestFrequency
}

export type ScoreItem = { criterion: RoommateCriterion; points: number; maxPoints: number; myValue: string; theirValue: string }

const SLEEP_ORDER: SleepSchedule[] = ['Early', 'Normal', 'Late']
const GUEST_ORDER: GuestFrequency[] = ['Rarely', 'Sometimes', 'Often']

/** "Any" hợp mọi giới tính; giới tính Other (hoặc chưa khai) chỉ hợp "Any" */
export function genderFits(gender: ProfileGender | null, preferred: PreferredGender): boolean {
  return preferred === 'Any' || (gender !== null && gender === preferred)
}

/** Hai khoảng ngân sách giao nhau, chạm ở biên vẫn tính */
export function budgetsOverlap(a: ScorableProfile, b: ScorableProfile): boolean {
  return a.budgetMin <= b.budgetMax && b.budgetMin <= a.budgetMax
}

/**
 * BR-42: (a) giới tính mỗi người hợp mong muốn của người kia, (b) ngân sách giao nhau, (c) cùng tỉnh và (cùng trường hoặc
 * có chung ít nhất một xã/phường). Không xét bật/tắt, tạm ẩn, chặn, ẩn: các điều kiện đó lọc riêng.
 */
export function isMatch(a: ScorableProfile, b: ScorableProfile): boolean {
  return (
    genderFits(a.gender, b.preferredGender) &&
    genderFits(b.gender, a.preferredGender) &&
    budgetsOverlap(a, b) &&
    a.provinceCode === b.provinceCode &&
    ((a.campusId !== null && a.campusId === b.campusId) || a.preferredWardIds.some((id) => b.preferredWardIds.includes(id)))
  )
}

function steps<T>(order: T[], a: T, b: T): number {
  const i = order.indexOf(a)
  const j = order.indexOf(b)
  return i < 0 || j < 0 ? order.length : Math.abs(i - j)
}

/** Số ngày giữa hai ngày "yyyy-MM-dd" */
function dayDiff(a: string, b: string): number {
  return Math.round(Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000)
}

/** 10 × phần giao / khoảng hẹp hơn; khoảng hẹp hơn dài 0 thì 10; rời nhau (chỉ xảy ra ở trang chi tiết) thì 0 */
function budgetPoints(a: ScorableProfile, b: ScorableProfile): number {
  const overlap = Math.min(a.budgetMax, b.budgetMax) - Math.max(a.budgetMin, b.budgetMin)
  if (overlap < 0) return 0
  const narrower = Math.min(a.budgetMax - a.budgetMin, b.budgetMax - b.budgetMin)
  // Backend tính bằng decimal; làm tròn 10 chữ số để sai số của số thực không làm lệch mốc .5 khi làm tròn tổng
  return narrower === 0 ? 10 : Math.round(((10 * overlap) / narrower) * 1e10) / 1e10
}

const text = (v: number | boolean) => String(v)
const pets = (p: ScorableProfile) => `hasPet=${p.hasPet},acceptsPet=${p.acceptsPet}`
const budget = (p: ScorableProfile) => `${p.budgetMin}-${p.budgetMax}`

/** BR-43: điểm nhìn từ `me` (myValue là của me); tổng làm tròn, .5 làm tròn lên (MidpointRounding.AwayFromZero) */
export function score(me: ScorableProfile, them: ScorableProfile): { total: number; items: ScoreItem[] } {
  const sleepSteps = steps(SLEEP_ORDER, me.sleepSchedule, them.sleepSchedule)
  const guestSteps = steps(GUEST_ORDER, me.guestFrequency, them.guestFrequency)
  const days = dayDiff(me.moveInDate, them.moveInDate)
  const items: ScoreItem[] = [
    { criterion: 'SleepSchedule', points: sleepSteps === 0 ? 20 : sleepSteps === 1 ? 10 : 0, maxPoints: 20, myValue: me.sleepSchedule, theirValue: them.sleepSchedule },
    { criterion: 'Cleanliness', points: Math.max(0, 20 - 5 * Math.abs(me.cleanliness - them.cleanliness)), maxPoints: 20, myValue: text(me.cleanliness), theirValue: text(them.cleanliness) },
    { criterion: 'Smoking', points: me.smokes === them.smokes ? 15 : 0, maxPoints: 15, myValue: text(me.smokes), theirValue: text(them.smokes) },
    {
      criterion: 'Pets',
      // Một người có thú cưng mà người kia không chấp nhận (xét cả hai chiều) thì 0
      points: (me.hasPet && !them.acceptsPet) || (them.hasPet && !me.acceptsPet) ? 0 : 10,
      maxPoints: 10,
      myValue: pets(me),
      theirValue: pets(them),
    },
    { criterion: 'NoiseTolerance', points: Math.max(0, 10 - 2.5 * Math.abs(me.noiseTolerance - them.noiseTolerance)), maxPoints: 10, myValue: text(me.noiseTolerance), theirValue: text(them.noiseTolerance) },
    { criterion: 'GuestFrequency', points: guestSteps === 0 ? 10 : guestSteps === 1 ? 5 : 0, maxPoints: 10, myValue: me.guestFrequency, theirValue: them.guestFrequency },
    { criterion: 'Budget', points: budgetPoints(me, them), maxPoints: 10, myValue: budget(me), theirValue: budget(them) },
    { criterion: 'MoveInDate', points: days <= 14 ? 5 : days <= 30 ? 2 : 0, maxPoints: 5, myValue: me.moveInDate, theirValue: them.moveInDate },
  ]
  const sum = items.reduce((s, i) => s + i.points, 0)
  // Điểm luôn dương nên Math.round (làm tròn .5 lên) giống AwayFromZero; bỏ sai số nhỏ của số thực trước khi làm tròn
  return { total: Math.round(Math.round(sum * 1e6) / 1e6), items }
}
