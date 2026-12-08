import type { Appointment, AppointmentStatus } from '@/types/roomDetail'
import { currentAccessToken, request, USE_MOCK } from './client'
import * as mock from './mock/appointments'

// Lịch xem phòng (AppointmentsController.cs, FR-APT-02 đến FR-APT-04), cần đăng nhập:
//   GET  /api/users/me/appointments?status=   → Appointment[]  chỉ Người thuê; giờ hẹn muộn nhất đứng trước.
//                                               status (không bắt buộc): Pending, Confirmed, Rejected, Cancelled, Expired, Completed
//   GET  /api/landlord/appointments?status=&from=&to= → Appointment[]  chỉ Chủ trọ; giờ hẹn sớm nhất đứng trước.
//                                               from/to (UTC, không bắt buộc): from <= giờ hẹn < to; có cả hai thì to phải sau from
//                                               và cách from tối đa 31 ngày (lỗi VALIDATION_FAILED, trường "to")
//   GET  /api/appointments/{id}               → Appointment  người thuê hoặc chủ trọ của lịch; người khác: APPOINTMENT_NOT_FOUND
//   POST /api/appointments/{id}/confirm       → Appointment  chỉ chủ trọ của lịch, lịch Chờ xác nhận. Lỗi: APPOINTMENT_STATUS_INVALID,
//                                               APPOINTMENT_EXPIRED (đã tới giờ hẹn: backend đổi luôn lịch thành Hết hạn)
//   POST /api/appointments/{id}/reject        { reason } → Appointment  chỉ chủ trọ của lịch, lịch Chờ xác nhận (BR-33).
//                                               Lý do bắt buộc, tối đa 500 ký tự. Lỗi: APPOINTMENT_STATUS_INVALID
//   POST /api/appointments/{id}/cancel        { reason } → Appointment  người thuê hoặc chủ trọ của lịch, trước giờ hẹn (BR-33).
//                                               Lý do bắt buộc, tối đa 500 ký tự. Lỗi: APPOINTMENT_STARTED (đã tới giờ),
//                                               APPOINTMENT_STATUS_INVALID (lịch không còn chờ hoặc đã xác nhận)
// Lịch của chủ trọ khác, hoặc không có: APPOINTMENT_NOT_FOUND (404). Sai vai trò: 403.
// Đặt lịch: createAppointment trong src/api/rooms.ts (gọi từ trang chi tiết phòng).
// Backend tự đổi Chờ xác nhận quá giờ → Hết hạn, Đã xác nhận quá giờ 2 giờ → Đã diễn ra (AppointmentStatusJob, 5 phút một lần).

export async function getMyAppointments(status?: AppointmentStatus, signal?: AbortSignal): Promise<Appointment[]> {
  if (USE_MOCK) return mock.mockMyAppointments(await currentAccessToken(), status)
  return request<Appointment[]>('/users/me/appointments', { query: { status }, signal })
}

export type LandlordAppointmentsQuery = {
  status?: AppointmentStatus
  /** Thời điểm UTC dạng ISO; lấy lịch có giờ hẹn từ mốc này */
  from?: string
  /** Thời điểm UTC dạng ISO; lấy lịch có giờ hẹn trước mốc này */
  to?: string
}

export async function getLandlordAppointments(query: LandlordAppointmentsQuery = {}, signal?: AbortSignal): Promise<Appointment[]> {
  if (USE_MOCK) return mock.mockLandlordAppointments(await currentAccessToken(), query)
  return request<Appointment[]>('/landlord/appointments', { query, signal })
}

export async function getAppointment(id: string, signal?: AbortSignal): Promise<Appointment> {
  if (USE_MOCK) return mock.mockAppointment(id, await currentAccessToken())
  return request<Appointment>(`/appointments/${id}`, { signal })
}

export async function confirmAppointment(id: string): Promise<Appointment> {
  if (USE_MOCK) return mock.mockConfirmAppointment(id, await currentAccessToken())
  return request<Appointment>(`/appointments/${id}/confirm`, { method: 'POST' })
}

export async function rejectAppointment(id: string, reason: string): Promise<Appointment> {
  if (USE_MOCK) return mock.mockRejectAppointment(id, await currentAccessToken(), reason)
  return request<Appointment>(`/appointments/${id}/reject`, { method: 'POST', json: { reason } })
}

export async function cancelAppointment(id: string, reason: string): Promise<Appointment> {
  if (USE_MOCK) return mock.mockCancelAppointment(id, await currentAccessToken(), reason)
  return request<Appointment>(`/appointments/${id}/cancel`, { method: 'POST', json: { reason } })
}
