import type { Appointment, AppointmentStatus } from '@/types/roomDetail'
import { APPOINTMENT_LIFECYCLE } from '@/lib/rules'
import { ApiError } from '../client'
import { mockRooms, type MockRoom } from './data'
import { invalid, simulate } from './delay'
import { mutate, requireRole, settleAppointments, userOf, type Db, type MockUser } from './db'
import { detailOf } from './rooms'

// Bản giả của AppointmentService (backend) cho màn Lịch hẹn: danh sách của người thuê, hủy lịch.
// Đặt lịch giả nằm ở mockCreateAppointment (src/api/mock/rooms.ts) vì gọi từ trang chi tiết phòng.

/** Người thuê mẫu sinhvien@roommate.vn (src/api/mock/db.ts) */
const SAMPLE_TENANT_ID = '0193c0de-3000-7000-8000-000000000001'

const HOUR = 3_600_000
const DAY = 24 * HOUR

/** Thời điểm UTC của `hh:mm` giờ Việt Nam, cách hôm nay (theo giờ Việt Nam) `days` ngày */
function vnTime(days: number, hh: number, mm = 0, now = Date.now()): string {
  const vnToday = new Date(now + 7 * HOUR)
  return new Date(Date.UTC(vnToday.getUTCFullYear(), vnToday.getUTCMonth(), vnToday.getUTCDate() + days, hh - 7, mm)).toISOString()
}

function build(room: MockRoom, tenant: MockUser, scheduledAt: string, status: AppointmentStatus, extra: Partial<Appointment> = {}): Appointment {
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
function seedSamples(data: Db) {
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

export function mockMyAppointments(token: string | null, status?: AppointmentStatus): Promise<Appointment[]> {
  return simulate(() => {
    const user = requireRole(token, 'Tenant')
    return mutate((data) => {
      seedSamples(data)
      settleAppointments(data)
      return data.appointments
        .filter((a) => a.tenant.id === user.id && (!status || a.status === status))
        .sort((a, b) => Date.parse(b.scheduledAt) - Date.parse(a.scheduledAt))
    })
  })
}

/** Người thuê hoặc chủ trọ của lịch hủy trước giờ hẹn, bắt buộc có lý do (BR-33) */
export function mockCancelAppointment(id: string, token: string | null, reason: string): Promise<Appointment> {
  return simulate(() => {
    const user = userOf(token)
    const text = reason.trim()
    if (text.length === 0 || text.length > APPOINTMENT_LIFECYCLE.reasonMax)
      throw invalid({ reason: [`A reason between 1 and ${APPOINTMENT_LIFECYCLE.reasonMax} characters is required.`] })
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
      return { ...appointment }
    })
  }, 450)
}
