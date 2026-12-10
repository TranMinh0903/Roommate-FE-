import type { Appointment, AppointmentStatus, PersonSummary } from '@/types/roomDetail'
import { APPOINTMENT_LIFECYCLE } from '@/lib/rules'
import { ApiError } from '../client'
import { mockRooms, type MockRoom } from './data'
import { invalid, simulate } from './delay'
import { mutate, requireRole, SAMPLE_LANDLORD_ID, SAMPLE_TENANT_ID, SAMPLE_VIEWERS, settleAppointments, userOf, type Db } from './db'
import { sampleLandlordRooms } from './landlord'
import { notify } from './notifications'
import { detailOf } from './rooms'

// Bản giả của AppointmentService (backend): lịch của người thuê, lịch của chủ trọ, xác nhận, từ chối, hủy.
// Có cùng kiểm tra, thứ tự kiểm tra và mã lỗi như backend. Đặt lịch giả nằm ở mockCreateAppointment (src/api/mock/rooms.ts)
// vì gọi từ trang chi tiết phòng. Người thuê và chủ trọ dùng chung danh sách lịch trong db, nên người thuê mẫu đặt lịch ở phòng
// của chủ trọ mẫu thì chủ trọ mẫu thấy ngay, chủ trọ xác nhận hay từ chối thì Lịch hẹn của người thuê đổi theo.

const HOUR = 3_600_000
const DAY = 24 * HOUR

/** FR-APT-04: lịch tuần của chủ trọ tải tối đa 31 ngày mỗi lần (AppointmentService.MaxRangeDays) */
const MAX_RANGE_DAYS = 31

/** Thời điểm UTC của `hh:mm` giờ Việt Nam, cách hôm nay (theo giờ Việt Nam) `days` ngày */
function vnTime(days: number, hh: number, mm = 0, now = Date.now()): string {
  const vnToday = new Date(now + 7 * HOUR)
  return new Date(Date.UTC(vnToday.getUTCFullYear(), vnToday.getUTCMonth(), vnToday.getUTCDate() + days, hh - 7, mm)).toISOString()
}

function build(room: MockRoom, tenant: Pick<PersonSummary, 'id' | 'fullName'>, scheduledAt: string, status: AppointmentStatus, extra: Partial<Appointment> = {}): Appointment {
  const landlord = detailOf(room, false).landlord
  const createdAt = new Date(Math.min(Date.now(), Date.parse(scheduledAt)) - 2 * DAY).toISOString()
  return {
    id: crypto.randomUUID(),
    roomId: room.id,
    roomTitle: room.title,
    roomCoverImageUrl: room.coverImageUrl,
    propertyName: room.propertyName,
    addressLine: room.addressLine,
    wardName: room.wardName,
    provinceName: room.provinceName,
    tenant: { id: tenant.id, fullName: tenant.fullName, avatarUrl: null },
    landlord: { id: landlord.id, fullName: landlord.fullName, avatarUrl: null },
    scheduledAt,
    note: null,
    status,
    confirmedAt: null,
    rejectReason: null,
    cancelReason: null,
    cancelledById: null,
    createdAt,
    updatedAt: createdAt,
    ...extra,
  }
}

/** Lần đầu người thuê mẫu mở Lịch hẹn: thêm vài lịch đủ các trạng thái để xem được giao diện */
function seedTenantSamples(data: Db) {
  if (data.appointmentsSeeded) return
  data.appointmentsSeeded = true
  const tenant = data.users.find((u) => u.id === SAMPLE_TENANT_ID)
  if (!tenant || data.appointments.some((a) => a.tenant.id === tenant.id)) return
  const now = Date.now()
  const room = (i: number) => mockRooms[i % mockRooms.length]
  const ago = (ms: number) => new Date(now - ms).toISOString()
  data.appointments.push(
    build(room(4), tenant, vnTime(1, 9, 30), 'Confirmed', { note: 'Mình đi cùng một bạn nữa, muốn xem cả chỗ để xe.', confirmedAt: ago(3 * HOUR) }),
    build(room(11), tenant, vnTime(3, 18), 'Pending'),
    build(room(27), tenant, vnTime(2, 8), 'Rejected', {
      rejectReason: 'Phòng này vừa có người đặt cọc. Bạn xem giúp mình phòng khác cùng dãy nhé.',
      updatedAt: ago(5 * HOUR),
    }),
    build(room(19), tenant, vnTime(-5, 17), 'Completed', { confirmedAt: ago(7 * DAY), updatedAt: ago(5 * DAY) }),
    build(room(36), tenant, vnTime(-2, 10), 'Cancelled', {
      cancelReason: 'Mình đã tìm được phòng khác gần trường hơn.',
      cancelledById: tenant.id,
      updatedAt: ago(4 * DAY),
    }),
    build(room(41), tenant, vnTime(-8, 19), 'Expired', { updatedAt: ago(8 * DAY) }),
  )
}

/**
 * Lần đầu (người thuê mẫu hoặc chủ trọ mẫu) mở lịch: thêm lịch xem phòng mẫu cho hai dãy trọ của chủ trọ mẫu, đủ các trạng thái,
 * có hai yêu cầu cùng giờ cùng phòng (gợi ý "dẫn xem chung"). Một yêu cầu là của người thuê mẫu, để thử xác nhận ở tài khoản
 * chủ trọ rồi xem kết quả ở Lịch hẹn của người thuê.
 */
function seedLandlordSamples(data: Db) {
  if (data.landlordAppointmentsSeeded) return
  data.landlordAppointmentsSeeded = true
  const landlord = data.users.find((u) => u.id === SAMPLE_LANDLORD_ID)
  if (!landlord || sampleLandlordRooms.length < 5 || data.appointments.some((a) => a.landlord.id === landlord.id)) return
  const now = Date.now()
  const ago = (ms: number) => new Date(now - ms).toISOString()
  const room = (i: number) => sampleLandlordRooms[i]
  const v = SAMPLE_VIEWERS
  const sent = (hoursAgo: number) => ({ createdAt: ago(hoursAgo * HOUR), updatedAt: ago(hoursAgo * HOUR) })

  data.appointments.push(
    build(room(1), v[0], vnTime(1, 18, 30), 'Pending', { note: 'Em muốn hỏi phòng có chỗ để 2 xe máy không ạ?', ...sent(14) }),
    build(room(0), v[1], vnTime(2, 19), 'Pending', sent(4)),
    build(room(3), v[7], vnTime(8, 18), 'Pending', sent(2)),
    build(room(0), v[2], vnTime(3, 17), 'Confirmed', { ...sent(30), confirmedAt: ago(26 * HOUR), updatedAt: ago(26 * HOUR) }),
    build(room(2), v[3], vnTime(4, 9, 30), 'Confirmed', {
      note: 'Em xem giúp bạn cùng lớp luôn ạ.',
      ...sent(50),
      confirmedAt: ago(40 * HOUR),
      updatedAt: ago(40 * HOUR),
    }),
    build(room(1), v[4], vnTime(6, 15), 'Confirmed', { ...sent(20), confirmedAt: ago(18 * HOUR), updatedAt: ago(18 * HOUR) }),
    build(room(4), v[10], vnTime(5, 10), 'Rejected', {
      rejectReason: 'Phòng vừa có người đặt cọc. Bạn xem giúp mình phòng khác cùng dãy nhé.',
      ...sent(9),
      updatedAt: ago(6 * HOUR),
    }),
    build(room(4), v[5], vnTime(1, 8), 'Cancelled', {
      cancelReason: 'Tôi bận đột xuất vào giờ này. Bạn đặt giúp tôi giờ khác nhé.',
      cancelledById: landlord.id,
      ...sent(28),
      updatedAt: ago(3 * HOUR),
    }),
    build(room(2), v[5], vnTime(-1, 18), 'Completed', { ...sent(72), confirmedAt: ago(60 * HOUR) }),
    build(room(0), v[6], vnTime(-2, 9), 'Expired', { ...sent(80), updatedAt: ago(2 * DAY) }),
    build(room(1), v[8], vnTime(-3, 16), 'Cancelled', {
      cancelReason: 'Mình đã tìm được phòng khác.',
      cancelledById: v[8].id,
      ...sent(6 * 24),
      updatedAt: ago(4 * DAY),
    }),
    build(room(3), v[9], vnTime(-6, 10), 'Completed', { ...sent(9 * 24), confirmedAt: ago(8 * DAY) }),
  )

  // Người thuê mẫu hỏi xem cùng giờ với một người khác (BR-32: chỉ thêm khi không vượt giới hạn của người thuê)
  const tenant = data.users.find((u) => u.id === SAMPLE_TENANT_ID)
  const active = data.appointments.filter((a) => a.tenant.id === SAMPLE_TENANT_ID && (a.status === 'Pending' || a.status === 'Confirmed'))
  if (tenant && !active.some((a) => a.roomId === room(0).id) && active.filter((a) => a.status === 'Pending').length < APPOINTMENT_LIFECYCLE.maxPending)
    data.appointments.push(
      build(room(0), tenant, vnTime(2, 19), 'Pending', { note: 'Mình đi cùng một bạn, muốn xem thêm phòng tầng 2 nếu còn.', ...sent(5) }),
    )
}

function seedSamples(data: Db) {
  // Người thuê mẫu trước: lịch mẫu của người thuê chỉ thêm khi họ chưa có lịch nào
  seedTenantSamples(data)
  seedLandlordSamples(data)
}

const sortByTime = (a: Appointment, b: Appointment) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt)

export function mockMyAppointments(token: string | null, status?: AppointmentStatus): Promise<Appointment[]> {
  return simulate(() => {
    const user = requireRole(token, 'Tenant')
    return mutate((data) => {
      seedSamples(data)
      settleAppointments(data)
      return data.appointments.filter((a) => a.tenant.id === user.id && (!status || a.status === status)).sort((a, b) => sortByTime(b, a))
    })
  })
}

/** GetMineAsLandlordAsync: lọc theo trạng thái và khoảng giờ hẹn [from, to), giờ hẹn sớm nhất trước */
export function mockLandlordAppointments(token: string | null, query: { status?: AppointmentStatus; from?: string; to?: string }): Promise<Appointment[]> {
  return simulate(() => {
    const user = requireRole(token, 'Landlord')
    const from = query.from ? Date.parse(query.from) : null
    const to = query.to ? Date.parse(query.to) : null
    if (from !== null && to !== null && (to <= from || to - from > MAX_RANGE_DAYS * DAY))
      throw invalid({ to: [`'to' must be after 'from' and at most ${MAX_RANGE_DAYS} days later.`] })
    return mutate((data) => {
      seedSamples(data)
      settleAppointments(data)
      return data.appointments
        .filter((a) => {
          const at = Date.parse(a.scheduledAt)
          return a.landlord.id === user.id && (!query.status || a.status === query.status) && (from === null || at >= from) && (to === null || at < to)
        })
        .sort(sortByTime)
    })
  })
}

/** Người thuê hoặc chủ trọ của lịch; người khác thấy như không có */
export function mockAppointment(id: string, token: string | null): Promise<Appointment> {
  return simulate(() => {
    const user = userOf(token)
    return mutate((data) => {
      settleAppointments(data)
      const appointment = data.appointments.find((a) => a.id === id && (a.tenant.id === user.id || a.landlord.id === user.id))
      if (!appointment) throw new ApiError(404, 'APPOINTMENT_NOT_FOUND')
      return { ...appointment }
    })
  }, 250)
}

/**
 * Chủ trọ xác nhận lịch Chờ xác nhận. Lịch đã tới giờ hẹn mà job chưa kịp đổi: backend đổi luôn thành Hết hạn rồi báo
 * APPOINTMENT_EXPIRED (BR-33), nên ở đây không gọi settleAppointments trước để giữ đúng mã lỗi đó.
 */
export function mockConfirmAppointment(id: string, token: string | null): Promise<Appointment> {
  return simulate(() => {
    const user = requireRole(token, 'Landlord')
    // Lỗi trả ra ngoài mutate rồi mới ném, để lịch vừa thành Hết hạn vẫn được lưu
    const outcome = mutate((data): Appointment | ApiError => {
      const appointment = data.appointments.find((a) => a.id === id && a.landlord.id === user.id)
      if (!appointment) return new ApiError(404, 'APPOINTMENT_NOT_FOUND')
      if (appointment.status !== 'Pending') return new ApiError(409, 'APPOINTMENT_STATUS_INVALID')
      const now = new Date().toISOString()
      if (Date.parse(appointment.scheduledAt) <= Date.now()) {
        appointment.status = 'Expired'
        appointment.updatedAt = now
        return new ApiError(409, 'APPOINTMENT_EXPIRED')
      }
      appointment.status = 'Confirmed'
      appointment.confirmedAt = now
      appointment.updatedAt = now
      notify(data, appointment.tenant.id, 'AppointmentConfirmed', { room: appointment.roomTitle, time: appointment.scheduledAt }, ids(appointment))
      return { ...appointment }
    })
    if (outcome instanceof ApiError) throw outcome
    return outcome
  }, 400)
}

/** Mã đi kèm thông báo lịch hẹn (AppointmentService: roomId, appointmentId) */
const ids = (a: Appointment) => ({ roomId: a.roomId, appointmentId: a.id })

function validateReason(reason: string): string {
  const text = reason.trim()
  if (text.length === 0 || text.length > APPOINTMENT_LIFECYCLE.reasonMax)
    throw invalid({ reason: [`A reason between 1 and ${APPOINTMENT_LIFECYCLE.reasonMax} characters is required.`] })
  return text
}

/** Chủ trọ từ chối lịch Chờ xác nhận, bắt buộc có lý do (BR-33). Backend không kiểm tra giờ hẹn ở bước này */
export function mockRejectAppointment(id: string, token: string | null, reason: string): Promise<Appointment> {
  return simulate(() => {
    const user = requireRole(token, 'Landlord')
    const text = validateReason(reason)
    return mutate((data) => {
      const appointment = data.appointments.find((a) => a.id === id && a.landlord.id === user.id)
      if (!appointment) throw new ApiError(404, 'APPOINTMENT_NOT_FOUND')
      if (appointment.status !== 'Pending') throw new ApiError(409, 'APPOINTMENT_STATUS_INVALID')
      appointment.status = 'Rejected'
      appointment.rejectReason = text
      appointment.updatedAt = new Date().toISOString()
      notify(data, appointment.tenant.id, 'AppointmentRejected', { room: appointment.roomTitle, time: appointment.scheduledAt, reason: text }, ids(appointment))
      return { ...appointment }
    })
  }, 450)
}

/** Người thuê hoặc chủ trọ của lịch hủy trước giờ hẹn, bắt buộc có lý do (BR-33) */
export function mockCancelAppointment(id: string, token: string | null, reason: string): Promise<Appointment> {
  return simulate(() => {
    const user = userOf(token)
    const text = validateReason(reason)
    return mutate((data) => {
      settleAppointments(data)
      const appointment = data.appointments.find((a) => a.id === id && (a.tenant.id === user.id || a.landlord.id === user.id))
      if (!appointment) throw new ApiError(404, 'APPOINTMENT_NOT_FOUND')
      if (appointment.status !== 'Pending' && appointment.status !== 'Confirmed') throw new ApiError(409, 'APPOINTMENT_STATUS_INVALID')
      if (Date.parse(appointment.scheduledAt) <= Date.now()) throw new ApiError(409, 'APPOINTMENT_STARTED')
      appointment.status = 'Cancelled'
      appointment.cancelReason = text
      appointment.cancelledById = user.id
      appointment.updatedAt = new Date().toISOString()
      // Báo bên còn lại (người thuê hủy thì báo chủ trọ và ngược lại)
      const other = appointment.tenant.id === user.id ? appointment.landlord.id : appointment.tenant.id
      notify(data, other, 'AppointmentCancelled', { name: user.fullName, room: appointment.roomTitle, time: appointment.scheduledAt, reason: text }, ids(appointment))
      return { ...appointment }
    })
  }, 450)
}
