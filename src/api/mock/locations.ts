import type { Province, Ward } from '@/types/room'
import { provinces, wards } from './data'
import { delay } from './delay'

// Bản giả của danh mục địa chỉ (CatalogController: GET /api/locations/provinces, /provinces/{code}/wards).
// Backend lấy từ bảng wards (đơn vị hành chính sau sáp nhập 2025). Danh sách tỉnh, xã/phường mẫu nằm ở data.ts, dùng chung với
// Tìm bạn ở ghép; xã/phường id 1 đến 6 là nơi có cơ sở trường (campus.wardId) nên dãy trọ mẫu và trường khớp nhau.

export { provinces, wards }

/** Xã/phường kèm tên tỉnh (dùng khi dựng PropertyResponse) */
export function wardInfo(id: number) {
  const w = wards.find((x) => x.id === id)
  const p = w && provinces.find((x) => x.code === w.provinceCode)
  return w && p ? { wardName: w.name, provinceCode: p.code, provinceName: p.name } : null
}

export function mockProvinces(): Promise<Province[]> {
  return delay([...provinces].sort((a, b) => a.name.localeCompare(b.name, 'vi')), 150)
}

/** Mã tỉnh không có thì trả danh sách rỗng như backend */
export function mockWards(provinceCode: string): Promise<Ward[]> {
  const list = wards
    .filter((w) => w.provinceCode === provinceCode)
    .map(({ id, code, name, kind }) => ({ id, code, name, kind }))
    .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
  return delay(list, 150)
}
