// Quy tắc tin đăng dùng chung cho Dãy trọ của tôi, Đăng phòng và dữ liệu giả, cùng quy tắc với backend
// (ListingValidator.cs, ListingService.cs, ListingMaintenanceJob.cs).

import type { LandlordRoom } from '@/types/listing'
import { LISTING_LIFECYCLE } from './rules'

const DAY = 86_400_000

/** BR-12: số điện thoại Việt Nam viết liền hoặc cách bằng dấu cách, chấm, gạch (ListingValidator.PhoneInTextRegex) */
export const PHONE_IN_TEXT = /(?<!\d)(?:\+?84|0)(?:[\s.-]?\d){9}(?!\d)/
/** BR-12: đường link (ListingValidator.LinkRegex) */
export const LINK_IN_TEXT = /https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|net|org|vn|info|biz|me|io|xyz|link|site|online)\b|zalo\.me|fb\.com/i

/**
 * Văn bản có cách liên lạc riêng: số điện thoại, email (bắt theo tên miền) hoặc link (ListingValidator.ContainsContactInfo).
 * Dùng cho mô tả tin đăng (BR-12) và cho giới thiệu, lời nhắn ở ghép (BR-41, BR-44) vốn hiện cho người khác trước khi lời mời
 * được chấp nhận.
 */
export function containsContactInfo(text: string): boolean {
  return PHONE_IN_TEXT.test(text) || LINK_IN_TEXT.test(text)
}

/** "  Phòng   có gác " → "Phòng có gác" (ListingValidator.Collapse) */
export function collapseSpaces(text: string): string {
  return text.trim().split(/\s+/).filter(Boolean).join(' ')
}

/** Ngày hôm nay theo giờ Việt Nam cộng `days` ngày, dạng yyyy-MM-dd (mốc 60 ngày của BR-14 tính theo giờ Việt Nam) */
export function vnToday(days = 0, now = Date.now()): string {
  return new Date(now + 7 * 3_600_000 + days * DAY).toISOString().slice(0, 10)
}

/** BR-14: ngày trống của phòng Sắp trống phải sau hôm nay và không quá 60 ngày tới */
export function availableFromRange(now = Date.now()): { min: string; max: string } {
  return { min: vnToday(1, now), max: vnToday(LISTING_LIFECYCLE.availableSoonMaxDays, now) }
}

export function isValidAvailableFrom(date: string | null | undefined, now = Date.now()): boolean {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false
  const { min, max } = availableFromRange(now)
  return date >= min && date <= max
}

/** Tin đang hiển thị với người tìm phòng: Đã duyệt và Còn trống hoặc Sắp trống (BR-20) */
export function isShown(room: Pick<LandlordRoom, 'approvalStatus' | 'status'>): boolean {
  return room.approvalStatus === 'Approved' && (room.status === 'Available' || room.status === 'AvailableSoon')
}

/** Số ngày từ lần sửa hoặc xác nhận còn trống gần nhất */
export function daysSinceConfirmed(room: Pick<LandlordRoom, 'lastConfirmedAt'>, now = Date.now()): number {
  return Math.max(0, Math.floor((now - Date.parse(room.lastConfirmedAt)) / DAY))
}

/**
 * Tin bị hệ thống tự ẩn (BR-15): Đã duyệt, Ẩn, và đã quá 45 ngày chưa xác nhận. Backend không ghi riêng lý do ẩn; chủ trọ tự ẩn
 * thì lastConfirmedAt là lúc đổi trạng thái, nên tin Ẩn mà quá 45 ngày chưa xác nhận chỉ có thể là do job tự ẩn.
 */
export function isAutoHidden(room: Pick<LandlordRoom, 'approvalStatus' | 'status' | 'lastConfirmedAt'>, now = Date.now()): boolean {
  return room.approvalStatus === 'Approved' && room.status === 'Hidden' && daysSinceConfirmed(room, now) >= LISTING_LIFECYCLE.autoHideAfterDays
}

/** Tin đang hiển thị quá 30 ngày chưa xác nhận còn trống: hệ thống nhắc (BR-15) */
export function needsConfirmation(room: Pick<LandlordRoom, 'approvalStatus' | 'status' | 'lastConfirmedAt'>, now = Date.now()): boolean {
  return isShown(room) && daysSinceConfirmed(room, now) >= LISTING_LIFECYCLE.remindAfterDays
}

/** Số ngày còn được đẩy tin (làm tròn lên), 0 khi không đẩy */
export function boostDaysLeft(room: Pick<LandlordRoom, 'boostEndsAt'>, now = Date.now()): number {
  if (!room.boostEndsAt) return 0
  const left = Date.parse(room.boostEndsAt) - now
  return left > 0 ? Math.ceil(left / DAY) : 0
}
