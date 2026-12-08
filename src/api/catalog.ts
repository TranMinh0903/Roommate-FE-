import type { Amenity, Campus, Province, Ward } from '@/types/room'
import { request, USE_MOCK } from './client'
import { amenities, campuses, provinces, wards } from './mock/data'
import { delay } from './mock/delay'

// Danh mục công khai (CatalogController.cs), không cần đăng nhập:
//   GET /api/campuses?q=   → Campus[]  cơ sở trường chưa ẩn; q gõ không dấu vẫn tìm được
//   GET /api/amenities     → Amenity[] tiện ích chưa ẩn, theo thứ tự hiển thị
//   GET /api/locations/provinces                → Province[] theo tên
//   GET /api/locations/provinces/{code}/wards   → Ward[] xã/phường còn dùng của tỉnh, theo tên

// Danh sách trường và tiện ích ít khi đổi: tải một lần rồi dùng lại cho cả trang (lỗi thì lần sau tải lại)
const cache = new Map<string, Promise<unknown>>()
function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  if (!cache.has(key)) cache.set(key, load().catch((error: unknown) => { cache.delete(key); throw error }))
  return cache.get(key) as Promise<T>
}

export function getCampuses(q?: string): Promise<Campus[]> {
  const needle = q?.trim()
  if (USE_MOCK) {
    const lower = needle?.toLowerCase()
    return delay(lower ? campuses.filter((c) => `${c.schoolName} ${c.schoolShortName} ${c.name}`.toLowerCase().includes(lower)) : campuses, 120)
  }
  if (needle) return request<Campus[]>('/campuses', { query: { q: needle } })
  return cached('campuses', () => request<Campus[]>('/campuses'))
}

/**
 * Trường hiện thành chip ở trang chủ.
 * Backend chưa có cờ "trường nổi bật" nên tạm lấy 6 cơ sở đầu danh sách (đã báo nhóm BE trong BAN_GIAO.md).
 */
export async function getFeaturedCampuses(): Promise<Campus[]> {
  return (await getCampuses()).slice(0, 6)
}

export function getAmenities(): Promise<Amenity[]> {
  if (USE_MOCK) return delay(amenities, 120)
  return cached('amenities', () => request<Amenity[]>('/amenities'))
}

export function getProvinces(): Promise<Province[]> {
  if (USE_MOCK) return delay(provinces, 120)
  return cached('provinces', () => request<Province[]>('/locations/provinces'))
}

export function getWards(provinceCode: string): Promise<Ward[]> {
  if (USE_MOCK)
    return delay(
      wards
        .filter((w) => w.provinceCode === provinceCode)
        .map(({ id, code, name, kind }) => ({ id, code, name, kind }))
        .sort((a, b) => a.name.localeCompare(b.name, 'vi')),
      150,
    )
  return cached(`wards:${provinceCode}`, () => request<Ward[]>(`/locations/provinces/${encodeURIComponent(provinceCode)}/wards`))
}
