// Ước tính tiền mỗi tháng cho khối "Mỗi tháng thật sự hết bao nhiêu tiền?" ở trang chủ.
// Hàm thuần (không đụng giao diện) nên dễ kiểm tra riêng.

export type CostInput = {
  rentVnd: number
  people: number
  kwhPerMonth: number
  pricePerKwh: number
  waterPerPersonVnd: number
  /** Wifi, rác... tính theo phòng, chia đều cho mọi người */
  sharedFeesPerRoomVnd: number
}

export type CostEstimate = {
  perPerson: number
  total: number
  lines: { rent: number; electricity: number; water: number; sharedFees: number }
}

const roundThousand = (n: number) => Math.round(n / 1000) * 1000
/** Giống ước tính chi phí của backend (RoomSearchService.EstimateCostAsync): tiền mỗi người làm tròn LÊN tới 1.000 đ */
const ceilThousand = (n: number) => Math.ceil(n / 1000) * 1000

export function estimateMonthlyCost(input: CostInput): CostEstimate {
  const people = Math.max(1, input.people)
  const electricity = input.kwhPerMonth * input.pricePerKwh
  const total = input.rentVnd + electricity + input.waterPerPersonVnd * people + input.sharedFeesPerRoomVnd
  const lines = {
    rent: roundThousand(input.rentVnd / people),
    electricity: roundThousand(electricity / people),
    water: roundThousand(input.waterPerPersonVnd),
    sharedFees: roundThousand(input.sharedFeesPerRoomVnd / people),
  }
  return { perPerson: ceilThousand(total / people), total, lines }
}
