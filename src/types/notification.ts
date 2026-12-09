// Trung tâm thông báo (NotificationsController.cs, NotificationResponses.cs, FR-NOTI-01).

/**
 * Loại thông báo (NotificationType.cs). Liệt kê các loại backend lưu vào trung tâm thông báo; NewMessage và AccountLocked chỉ
 * gửi đẩy, không lưu. Kiểu để mở (string) cho loại mới backend thêm sau: hiện tiêu đề, nội dung tiếng Anh của backend.
 */
export type NotificationType =
  | 'AppointmentRequested'
  | 'AppointmentConfirmed'
  | 'AppointmentRejected'
  | 'AppointmentCancelled'
  | 'AppointmentExpired'
  | 'AppointmentCompleted'
  | 'AppointmentReminder'
  | 'ListingApproved'
  | 'ListingRejected'
  | 'ListingSuspended'
  | 'ListingReopened'
  | 'ConfirmAvailableReminder'
  | 'ReviewReceived'
  | 'ReviewReplied'
  | 'TenancyInvitation'
  | 'MeterReadingSubmitted'
  | 'InvoiceSent'
  | 'InvoiceReminder'
  | 'PaymentSubmitted'
  | 'PaymentConfirmed'
  | 'PaymentRejected'
  | 'ExpenseAdded'
  | 'ExpenseUpdated'
  | 'ExpenseDeleted'
  | 'SettlementRecorded'
  | 'SettlementConfirmed'
  | 'SettlementRejected'
  | 'SettlementReminder'
  | 'DebtReminder'
  | 'RoommateInvitation'
  | 'RoommateInvitationAccepted'
  | 'RoommateMatch'
  | 'RoommateProfileExpiring'
  | 'RoommateProfileDeactivated'

/**
 * notifications.data: mã để mở đúng màn hình (roomId, appointmentId, conversationId, userId, invoiceId...) và `args` là giá trị
 * gốc đã chèn vào câu tiếng Anh (name, room, time UTC ISO 8601, reason, reasons, note, amount, period...) để web dựng lại câu
 * theo ngôn ngữ đang chọn. Thông báo tạo trước khi backend có `args` thì không có phần này.
 */
export interface NotificationData {
  roomId?: string
  appointmentId?: string
  conversationId?: string
  userId?: string
  /** RoommateMatch: số hồ sơ mới hợp */
  count?: string
  args?: Record<string, string>
  [key: string]: unknown
}

export interface AppNotification {
  id: string
  type: NotificationType | (string & {})
  /** Câu tiếng Anh do backend dựng (dùng khi không dựng lại được bằng ngôn ngữ đang chọn) */
  title: string
  body: string
  data: NotificationData | null
  readAt: string | null
  createdAt: string
}

/** Một trang thông báo, mới nhất trước. nextBefore: gửi lại làm `before` để tải trang tiếp; null là hết */
export interface NotificationPage {
  items: AppNotification[]
  unreadCount: number
  nextBefore: string | null
}
