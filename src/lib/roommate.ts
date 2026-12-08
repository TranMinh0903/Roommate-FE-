// Hiển thị hồ sơ ở ghép: chữ cho các giá trị tiếng Anh của backend, khoảng ngân sách, giá trị từng tiêu chí của điểm hợp nhau,
// và vài lý do ngắn trên thẻ gợi ý (tính từ thẻ của người kia và hồ sơ của mình, vì thẻ gợi ý không kèm 8 dòng điểm).

import i18n, { currentLocale } from '@/i18n'
import type { Profile, ProfileGender } from '@/types/auth'
import type { GuestFrequency, MyRoommateProfile, PreferredGender, RoommateCard, RoommateScoreLine, SleepSchedule } from '@/types/roommate'
import { paths } from '@/routes'
import { toast } from '@/components/ui/toast'
import { formatDate, formatMillions } from './format'

export const SLEEP_SCHEDULES: SleepSchedule[] = ['Early', 'Normal', 'Late']
export const GUEST_FREQUENCIES: GuestFrequency[] = ['Rarely', 'Sometimes', 'Often']
export const PREFERRED_GENDERS: PreferredGender[] = ['Any', 'Female', 'Male']

export function sleepLabel(value: SleepSchedule | string): string {
  return i18n.t(`labels.roommate.sleep.${value as SleepSchedule}`)
}

export function guestLabel(value: GuestFrequency | string): string {
  return i18n.t(`labels.roommate.guests.${value as GuestFrequency}`)
}

export function preferredGenderLabel(value: PreferredGender): string {
  return i18n.t(`labels.roommate.preferredGender.${value}`)
}

/** "2 – 3,5 triệu"; hai đầu bằng nhau thì một số */
export function budgetRange(min: number, max: number): string {
  if (min === max) return formatMillions(min)
  const millions = Math.round(min / 100_000) / 10
  const low = millions.toLocaleString(currentLocale(), { maximumFractionDigits: 1 })
  return i18n.t('roommates.budgetRange', { min: low, max: formatMillions(max) })
}

/** Mức điểm: cao (từ 80, mức FR-RM-08 báo "hồ sơ mới hợp"), khá (từ 60), thấp */
export function scoreLevel(score: number): 'high' | 'mid' | 'low' {
  return score >= 80 ? 'high' : score >= 60 ? 'mid' : 'low'
}

/** "Có thú cưng, không chấp nhận thú cưng" từ chuỗi "hasPet=true,acceptsPet=false" của backend */
function petsText(raw: string): string {
  const has = /hasPet=true/i.test(raw)
  const accepts = /acceptsPet=true/i.test(raw)
  return [i18n.t(has ? 'roommates.values.hasPet' : 'roommates.values.noPet'), i18n.t(accepts ? 'roommates.values.acceptsPet' : 'roommates.values.noPetsPlease')].join(', ')
}

/** Một giá trị của một tiêu chí (myValue hoặc theirValue) thành chữ */
export function criterionValue(line: Pick<RoommateScoreLine, 'criterion'>, raw: string): string {
  switch (line.criterion) {
    case 'SleepSchedule':
      return sleepLabel(raw)
    case 'GuestFrequency':
      return guestLabel(raw)
    case 'Cleanliness':
    case 'NoiseTolerance':
      return i18n.t('roommates.values.scale', { value: raw })
    case 'Smoking':
      return i18n.t(raw === 'true' ? 'roommates.values.smokes' : 'roommates.values.noSmoking')
    case 'Pets':
      return petsText(raw)
    case 'Budget': {
      const [min, max] = raw.split('-').map(Number)
      return Number.isFinite(min) && Number.isFinite(max) ? budgetRange(min, max) : raw
    }
    case 'MoveInDate':
      return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? formatDate(raw) : raw
  }
}

/** Số điểm: 7.5 → "7,5" */
export function formatPoints(points: number): string {
  return points.toLocaleString(currentLocale(), { maximumFractionDigits: 2 })
}

function dayNumber(date: string): number {
  return Math.round(Date.parse(`${date}T00:00:00Z`) / 86_400_000)
}

/**
 * Lý do ngắn trên thẻ gợi ý: cùng trường, ngân sách khớp bao nhiêu, ngày dọn vào gần nhau. Tính đúng như hai tiêu chí
 * Ngân sách, Ngày dọn vào của bảng 12.5a; các tiêu chí thói quen chỉ có trong chi tiết hồ sơ.
 */
export function cardReasons(card: RoommateCard, mine: MyRoommateProfile | null): string[] {
  if (!mine) return []
  const reasons: string[] = []
  if (card.campus && mine.campus && card.campus.id === mine.campus.id) reasons.push(i18n.t('roommates.reasons.sameCampus'))
  const overlap = Math.min(card.budgetMax, mine.budgetMax) - Math.max(card.budgetMin, mine.budgetMin)
  const narrower = Math.min(card.budgetMax - card.budgetMin, mine.budgetMax - mine.budgetMin)
  if (overlap >= 0) {
    const percent = narrower === 0 ? 100 : Math.round((overlap / narrower) * 100)
    reasons.push(percent >= 100 ? i18n.t('roommates.reasons.budgetFull') : i18n.t('roommates.reasons.budget', { percent }))
  }
  const days = Math.abs(dayNumber(card.moveInDate) - dayNumber(mine.moveInDate))
  if (days === 0) reasons.push(i18n.t('roommates.reasons.sameMoveIn'))
  else if (days <= 14) reasons.push(i18n.t('roommates.reasons.moveIn', { count: days }))
  return reasons
}

/** "21 tuổi · Nữ" (bỏ phần không có). BR-45: chỉ có tuổi, không có ngày sinh */
export function personFacts(age: number | null, gender: ProfileGender | null): string {
  return [age !== null ? i18n.t('roommates.age', { count: age }) : null, gender ? i18n.t(`account.genders.${gender}`) : null].filter(Boolean).join(' · ')
}

/** Lời mời vừa chấp nhận, từ chối hoặc hủy ở trang này, theo conversationId */
export type AnsweredInvitations = Record<string, 'Accepted' | 'Declined' | 'Cancelled'>

/** Số lời mời còn chờ trong một hộp (bỏ những lời mời vừa trả lời); undefined khi chưa tải xong */
export function pendingCount(list: { conversationId: string }[] | undefined, answered: AnsweredInvitations): number | undefined {
  return list?.filter((i) => !answered[i.conversationId]).length
}

/** BR-40: hồ sơ ở ghép cần ảnh đại diện và giới tính trong hồ sơ người dùng (thiếu thì 409 PROFILE_INCOMPLETE) */
export function isAccountReady(account: Profile | null | undefined): boolean {
  return Boolean(account?.avatarUrl?.trim() && account.gender)
}

/** Backend trả 409 PROFILE_INCOMPLETE khi tạo hoặc bật hồ sơ: báo đúng việc cần làm, kèm nút sang trang Tài khoản */
export function toastProfileIncomplete() {
  toast(i18n.t('roommates.gate.toast'), { tone: 'error', ms: 8000, action: { label: i18n.t('roommates.gate.cta'), to: paths.changePassword } })
}
