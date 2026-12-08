// Lượt thuê (TenanciesController.cs), khớp RoomMate.Domain/DTO/ResponseModel/TenancyResponses.cs.
// Hiện mới dùng danh sách lượt thuê đang hoạt động của chủ trọ (Dãy trọ của tôi biết phòng nào đang có người thuê).

/** Thành viên của lượt thuê. status: Invited, Active, Left, Declined... */
export interface TenancyMember {
  id: string
  /** null: người ở chưa có tài khoản */
  userId: string | null
  displayName: string
  avatarUrl: string | null
  phone: string | null
  isRepresentative: boolean
  status: string
  inviteEmail: string | null
  invitePhone: string | null
  inviteExpiresAt: string | null
  joinedAt: string | null
  leftAt: string | null
}

/** Hóa đơn kỳ gần nhất; period dạng "YYYY-MM" */
export interface InvoiceSummary {
  id: string
  period: string
  status: string
  totalAmount: number
  paidAmount: number
  dueDate: string | null
}

/** Một lượt thuê đang hoạt động (LandlordTenancyItem) */
export interface LandlordTenancy {
  id: string
  roomId: string
  roomTitle: string
  startDate: string
  monthlyRent: number
  activeMembers: number
  maxOccupants: number
  representative: TenancyMember | null
  latestInvoice: InvoiceSummary | null
}

/** Lượt thuê đang hoạt động của một dãy trọ (LandlordTenancyGroup) */
export interface LandlordTenancyGroup {
  propertyId: string
  propertyName: string
  tenancies: LandlordTenancy[]
}
