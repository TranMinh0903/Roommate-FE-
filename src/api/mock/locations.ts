import type { Province, Ward } from '@/types/listing'
import { delay } from './delay'

// Bản giả của danh mục địa chỉ (CatalogController: GET /api/locations/provinces, /provinces/{code}/wards).
// Backend lấy từ bảng wards (đơn vị hành chính sau sáp nhập 2025); ở đây chỉ có vài tỉnh, thành và xã, phường mẫu.
// Mã xã/phường 1 đến 6 trùng wardId của các cơ sở trường trong data.ts để dãy trọ mẫu và trường khớp nhau.

export const provinces: Province[] = [
  { code: '01', name: 'Thành phố Hà Nội', kind: 'City' },
  { code: '48', name: 'Thành phố Đà Nẵng', kind: 'City' },
  { code: '79', name: 'Thành phố Hồ Chí Minh', kind: 'City' },
  { code: '75', name: 'Tỉnh Đồng Nai', kind: 'Province' },
]

type MockWard = Ward & { provinceCode: string }

const ward = (id: number, provinceCode: string, name: string, kind: Ward['kind'] = 'Ward'): MockWard => ({
  id,
  code: String(26000 + id).padStart(5, '0'),
  name,
  kind,
  provinceCode,
})

export const wards: MockWard[] = [
  ward(1, '79', 'Phường Tăng Nhơn Phú'),
  ward(2, '79', 'Phường Diên Hồng'),
  ward(3, '79', 'Phường Chợ Quán'),
  ward(4, '79', 'Phường Xuân Hòa'),
  ward(5, '79', 'Phường Tân Hưng'),
  ward(6, '79', 'Phường Bình Lợi Trung'),
  ward(7, '79', 'Phường Vườn Lài'),
  ward(8, '79', 'Phường Hòa Hưng'),
  ward(9, '79', 'Phường Bàn Cờ'),
  ward(10, '79', 'Phường An Đông'),
  ward(11, '79', 'Phường Sài Gòn'),
  ward(12, '79', 'Phường Bến Thành'),
  ward(13, '79', 'Phường Phú Thọ Hòa'),
  ward(14, '79', 'Xã Bình Chánh', 'Commune'),
  ward(15, '79', 'Đặc khu Côn Đảo', 'SpecialZone'),
  ward(101, '01', 'Phường Bạch Mai'),
  ward(102, '01', 'Phường Đống Đa'),
  ward(103, '01', 'Phường Cầu Giấy'),
  ward(104, '01', 'Phường Hoàn Kiếm'),
  ward(105, '01', 'Xã Gia Lâm', 'Commune'),
  ward(201, '48', 'Phường Hải Châu'),
  ward(202, '48', 'Phường Hòa Cường'),
  ward(203, '48', 'Phường Ngũ Hành Sơn'),
  ward(301, '75', 'Phường Biên Hòa'),
  ward(302, '75', 'Phường Trấn Biên'),
]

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
    .map(({ provinceCode: _p, ...w }) => w)
    .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
  return delay(list, 150)
}
