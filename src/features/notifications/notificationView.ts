import type { TFunction } from 'i18next'
import type { UserRole } from '@/types/auth'
import type { AppNotification, NotificationType } from '@/types/notification'
import type { RejectionReason } from '@/types/listing'
import type { IconName } from '@/components/ui/Icon'
import { paths } from '@/routes'
import { appointmentTime } from '@/lib/appointments'
import { formatDate, formatMonthYear, formatVnd } from '@/lib/format'
import { rejectionReasonLabel } from '@/lib/labels'

// Một thông báo của backend (câu tiếng Anh + type + data.args) thành nội dung hiển thị theo ngôn ngữ đang chọn, biểu tượng và
// màn hình mở ra khi bấm. Thông báo cũ không có data.args: tiêu đề vẫn dịch theo loại, nội dung giữ câu tiếng Anh của backend.

export type NotificationTone = 'primary' | 'success' | 'warning' | 'danger'

export type NotificationView = {
  title: string
  body: string
  /** 'en' khi nội dung là câu tiếng Anh của backend (để trình đọc màn hình đọc đúng giọng) */
  bodyLang?: 'en'
  icon: IconName
  tone: NotificationTone
  /** Màn hình mở ra khi bấm; null khi web chưa có màn hình cho loại này (lượt thuê, hóa đơn, chi chung: dùng app điện thoại) */
  to: string | null
}

const STYLE: Record<NotificationType, { icon: IconName; tone: NotificationTone }> = {
  AppointmentRequested: { icon: 'cal', tone: 'primary' },
  AppointmentConfirmed: { icon: 'cal', tone: 'success' },
  AppointmentRejected: { icon: 'cal', tone: 'danger' },
  AppointmentCancelled: { icon: 'cal', tone: 'danger' },
  AppointmentExpired: { icon: 'clock', tone: 'warning' },
  AppointmentCompleted: { icon: 'starO', tone: 'primary' },
  AppointmentReminder: { icon: 'clock', tone: 'primary' },
  ListingApproved: { icon: 'check', tone: 'success' },
  ListingRejected: { icon: 'home', tone: 'danger' },
  ListingSuspended: { icon: 'eyeOff', tone: 'warning' },
  ListingReopened: { icon: 'eye', tone: 'success' },
  ConfirmAvailableReminder: { icon: 'refresh', tone: 'warning' },
  ReviewReceived: { icon: 'starO', tone: 'primary' },
  ReviewReplied: { icon: 'chat', tone: 'primary' },
  TenancyInvitation: { icon: 'home', tone: 'primary' },
  MeterReadingSubmitted: { icon: 'bolt', tone: 'primary' },
  InvoiceSent: { icon: 'card', tone: 'primary' },
  InvoiceReminder: { icon: 'card', tone: 'warning' },
  PaymentSubmitted: { icon: 'bank', tone: 'primary' },
  PaymentConfirmed: { icon: 'bank', tone: 'success' },
  PaymentRejected: { icon: 'bank', tone: 'danger' },
  ExpenseAdded: { icon: 'card', tone: 'primary' },
  ExpenseUpdated: { icon: 'card', tone: 'primary' },
  ExpenseDeleted: { icon: 'card', tone: 'warning' },
  SettlementRecorded: { icon: 'bank', tone: 'primary' },
  SettlementConfirmed: { icon: 'bank', tone: 'success' },
  SettlementRejected: { icon: 'bank', tone: 'danger' },
  SettlementReminder: { icon: 'bank', tone: 'warning' },
  DebtReminder: { icon: 'card', tone: 'warning' },
  RoommateInvitation: { icon: 'users', tone: 'primary' },
  RoommateInvitationAccepted: { icon: 'users', tone: 'success' },
  RoommateMatch: { icon: 'users', tone: 'primary' },
  RoommateProfileExpiring: { icon: 'users', tone: 'warning' },
  RoommateProfileDeactivated: { icon: 'users', tone: 'danger' },
}

/** Loại có nội dung cố định hoặc chỉ cần data.count: dịch được cả khi thông báo không có data.args */
const NO_ARGS: ReadonlySet<string> = new Set(['RoommateMatch', 'RoommateProfileExpiring', 'RoommateProfileDeactivated'])

export function isKnownType(type: string): type is NotificationType {
  return Object.hasOwn(STYLE, type)
}

const trimEnd = (text: string) => text.replace(/[\s.]+$/, '')

/** Giá trị chèn vào câu: giờ hẹn theo giờ Việt Nam, tiền, kỳ hóa đơn, lý do từ chối tin theo ngôn ngữ đang chọn */
function values(n: AppNotification): Record<string, string | number> {
  const a = n.data?.args ?? {}
  const v: Record<string, string | number> = { ...a }
  if (a.time) v.time = appointmentTime(a.time).full
  for (const key of ['amount', 'total'] as const) if (a[key] && !Number.isNaN(Number(a[key]))) v[key] = formatVnd(Number(a[key]))
  if (a.period && /^\d{4}-\d{2}$/.test(a.period)) v.period = formatMonthYear(`${a.period}-01`)
  if (a.due) v.due = formatDate(a.due)
  if (a.reasons) {
    const labels = a.reasons.split(',').filter(Boolean).map((r) => rejectionReasonLabel(r as RejectionReason))
    v.reason = [labels.join(', '), a.note?.trim()].filter(Boolean).join(': ')
  }
  if (typeof v.reason === 'string') v.reason = trimEnd(v.reason)
  if (n.type === 'RoommateMatch') v.count = Number(n.data?.count ?? 0) || 1
  return v
}

function link(n: AppNotification, role: UserRole): string | null {
  const roomId = n.data?.roomId
  const conversationId = n.data?.conversationId
  switch (n.type) {
    case 'AppointmentRequested':
    case 'AppointmentConfirmed':
    case 'AppointmentRejected':
    case 'AppointmentCancelled':
    case 'AppointmentExpired':
    case 'AppointmentReminder':
      return role === 'Landlord' ? paths.host.viewings : paths.appointments
    case 'AppointmentCompleted':
    case 'ReviewReceived':
    case 'ReviewReplied':
      return roomId ? paths.room(roomId) : null
    case 'ListingRejected':
      return roomId ? paths.host.editListing(roomId) : paths.host.buildings
    case 'ListingApproved':
    case 'ListingSuspended':
    case 'ListingReopened':
    case 'ConfirmAvailableReminder':
      return paths.host.buildings
    case 'RoommateInvitation':
      return `${paths.roommates}?muc=loi-moi`
    case 'RoommateInvitationAccepted':
      return conversationId ? paths.conversation(conversationId) : paths.roommates
    case 'RoommateMatch':
      return paths.roommates
    case 'RoommateProfileExpiring':
    case 'RoommateProfileDeactivated':
      return `${paths.roommates}?muc=ho-so`
    default:
      return null
  }
}

export function notificationView(n: AppNotification, role: UserRole, t: TFunction): NotificationView {
  if (!isKnownType(n.type)) return { title: n.title, body: n.body, bodyLang: 'en', icon: 'bell', tone: 'primary', to: null }
  const style = STYLE[n.type]
  const title = t(`notifications.types.${n.type}.title`)
  const canTranslate = NO_ARGS.has(n.type) || Boolean(n.data?.args && Object.keys(n.data.args).length)
  const body = canTranslate ? t(`notifications.types.${n.type}.body`, values(n)) : n.body
  return { title, body, bodyLang: canTranslate ? undefined : 'en', icon: style.icon, tone: style.tone, to: link(n, role) }
}
