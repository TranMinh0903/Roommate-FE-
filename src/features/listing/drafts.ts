// Bản nháp tin đăng (FR-LIST-03): backend không lưu bản nháp (tin chỉ có trên server từ lúc gửi duyệt), nên bản nháp nằm ở
// localStorage của trình duyệt, riêng cho từng chủ trọ (key roommate.listingDrafts.<mã chủ trọ>). Đăng phòng tự lưu mỗi lần sửa;
// Dãy trọ của tôi hiện bản nháp như một phòng "Nháp" trong dãy đã chọn (Tiếp tục soạn, Xóa bản nháp); Nhân bản phòng tạo bản nháp mới.
// Ảnh đã tải lên Cloudinary được giữ trong bản nháp (chỉ lưu link), nên mở lại vẫn còn.

import { useSyncExternalStore } from 'react'
import { USE_MOCK } from '@/api/client'
import { SAMPLE_DRAFT } from '@/api/mock/landlord'
import type { PropertyDraft } from '@/features/properties/propertyDraft'
import { emptyRoomDraft, type RoomDraft } from './roomDraft'

export type WizardStep = 1 | 2 | 3 | 4

export type ListingDraft = {
  id: string
  /** Dãy đã chọn; null khi đang khai báo dãy mới (newProperty) */
  propertyId: string | null
  newProperty: PropertyDraft | null
  room: RoomDraft
  step: WizardStep
  /** Bước xa nhất đã tới */
  seen: WizardStep
  /** Mã phòng của tin được nhân bản (FR-LIST-07) */
  copiedFrom: string | null
  createdAt: string
  savedAt: string
}

const PREFIX = 'roommate.listingDrafts.'
const listeners = new Set<() => void>()
const cache = new Map<string, { raw: string | null; list: ListingDraft[] }>()

function key(userId: string) {
  return PREFIX + userId
}

/** Bản nháp mẫu của chủ trọ mẫu (chỉ ở chế độ dữ liệu giả) */
function sampleDraft(): ListingDraft {
  const at = new Date(Date.now() - 26 * 3_600_000).toISOString()
  const { propertyId, room } = SAMPLE_DRAFT
  return {
    id: crypto.randomUUID(),
    propertyId,
    newProperty: null,
    room: { ...emptyRoomDraft(), ...room, amenityIds: [...room.amenityIds] },
    step: 3,
    seen: 3,
    copiedFrom: null,
    createdAt: at,
    savedAt: at,
  }
}

function emit() {
  for (const l of listeners) l()
}

if (typeof window !== 'undefined')
  window.addEventListener('storage', (e) => {
    if (e.key?.startsWith(PREFIX)) emit()
  })

/** Các bản nháp của chủ trọ, mới lưu đứng trước. Chế độ dữ liệu giả: lần đầu có sẵn bản nháp mẫu (src/api/mock/landlord.ts) */
export function listDrafts(userId: string): ListingDraft[] {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(key(userId))
    if (raw === null && USE_MOCK && userId === SAMPLE_DRAFT.landlordId) {
      raw = JSON.stringify([sampleDraft()])
      localStorage.setItem(key(userId), raw)
    }
  } catch {
    raw = null
  }
  const hit = cache.get(userId)
  if (hit && hit.raw === raw) return hit.list
  let list: ListingDraft[] = []
  try {
    list = raw ? (JSON.parse(raw) as ListingDraft[]) : []
  } catch {
    list = []
  }
  list.sort((a, b) => b.savedAt.localeCompare(a.savedAt))
  cache.set(userId, { raw, list })
  return list
}

export function getDraft(userId: string, id: string): ListingDraft | null {
  return listDrafts(userId).find((d) => d.id === id) ?? null
}

/** Lưu (thêm hoặc thay) một bản nháp. false khi trình duyệt không cho lưu (hết chỗ, chế độ riêng tư) */
export function saveDraft(userId: string, draft: ListingDraft): boolean {
  const others = listDrafts(userId).filter((d) => d.id !== draft.id)
  try {
    localStorage.setItem(key(userId), JSON.stringify([draft, ...others]))
  } catch {
    return false
  }
  emit()
  return true
}

export function removeDraft(userId: string, id: string) {
  const left = listDrafts(userId).filter((d) => d.id !== id)
  try {
    localStorage.setItem(key(userId), JSON.stringify(left))
  } catch {
    // Không ghi được thì thôi
  }
  emit()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Bản nháp của chủ trọ đang đăng nhập, tự cập nhật khi lưu hay xóa (kể cả ở tab khác) */
export function useDrafts(userId: string): ListingDraft[] {
  return useSyncExternalStore(subscribe, () => listDrafts(userId))
}
