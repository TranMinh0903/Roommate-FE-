import type { Appointment, AppointmentStatus } from '@/types/roomDetail'
import { currentAccessToken, request, USE_MOCK } from './client'
import { mockCancelAppointment, mockMyAppointments } from './mock/appointments'

// Lịch xem phòng của người thuê (AppointmentsController.cs, FR-APT-03, FR-APT-04), cần đăng nhập:
//   GET  /api/users/me/appointments?status=   → Appointment[]  chỉ Người thuê; giờ hẹn muộn nhất đứng trước.
//                                               status (không bắt buộc): Pending, Confirmed, Rejected, Cancelled, Expired, Completed
//   POST /api/appointments/{id}/cancel        { reason } → Appointment  người thuê hoặc chủ trọ của lịch, trước giờ hẹn (BR-33).
//                                               Lý do bắt buộc, tối đa 500 ký tự. Lỗi: APPOINTMENT_STARTED (đã tới giờ),
//                                               APPOINTMENT_STATUS_INVALID (lịch không còn chờ hoặc đã xác nhận)
// Đặt lịch: createAppointment trong src/api/rooms.ts (gọi từ trang chi tiết phòng).
// Backend tự đổi Chờ xác nhận quá giờ → Hết hạn, Đã xác nhận quá giờ 2 giờ → Đã diễn ra (AppointmentStatusJob, 5 phút một lần).

export async function getMyAppointments(status?: AppointmentStatus, signal?: AbortSignal): Promise<Appointment[]> {
  if (USE_MOCK) return mockMyAppointments(await currentAccessToken(), status)
  return request<Appointment[]>('/users/me/appointments', { query: { status }, signal })
}

export async function cancelAppointment(id: string, reason: string): Promise<Appointment> {
  if (USE_MOCK) return mockCancelAppointment(id, await currentAccessToken(), reason)
  return request<Appointment>(`/appointments/${id}/cancel`, { method: 'POST', json: { reason } })
}
