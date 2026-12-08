// Ngân hàng chọn được khi khai báo tài khoản nhận tiền (FR-AUTH-07).
// Backend không có danh sách ngân hàng: chỉ nhận mã BIN 6 số (để sinh ảnh VietQR) và tên ngân hàng, nên FE tự giữ danh sách.
// Mã BIN theo danh sách ngân hàng của VietQR (api.vietqr.io/v2/banks, trường `bin`); tên là tên ngắn quen dùng trong app ngân hàng.
// Xếp theo tên. Tài khoản đã lưu với ngân hàng không có trong danh sách (lưu từ app) vẫn hiện được.

export type Bank = { bin: string; name: string }

export const BANKS: readonly Bank[] = [
  { bin: '970425', name: 'ABBANK' },
  { bin: '970416', name: 'ACB' },
  { bin: '970405', name: 'Agribank' },
  { bin: '970409', name: 'BacABank' },
  { bin: '970438', name: 'BaoVietBank' },
  { bin: '970418', name: 'BIDV' },
  { bin: '546034', name: 'CAKE by VPBank' },
  { bin: '970446', name: 'Co-opBank' },
  { bin: '970431', name: 'Eximbank' },
  { bin: '970408', name: 'GPBank' },
  { bin: '970437', name: 'HDBank' },
  { bin: '458761', name: 'HSBC' },
  { bin: '970452', name: 'KienlongBank' },
  { bin: '970449', name: 'LPBank' },
  { bin: '970422', name: 'MB Bank' },
  { bin: '970426', name: 'MSB' },
  { bin: '970428', name: 'Nam A Bank' },
  { bin: '970419', name: 'NCB' },
  { bin: '970448', name: 'OCB' },
  { bin: '970430', name: 'PG Bank' },
  { bin: '970412', name: 'PVcomBank' },
  { bin: '970403', name: 'Sacombank' },
  { bin: '970400', name: 'Saigonbank' },
  { bin: '970429', name: 'SCB' },
  { bin: '970440', name: 'SeABank' },
  { bin: '970443', name: 'SHB' },
  { bin: '970424', name: 'Shinhan Bank' },
  { bin: '970410', name: 'Standard Chartered' },
  { bin: '970407', name: 'Techcombank' },
  { bin: '963388', name: 'Timo' },
  { bin: '970423', name: 'TPBank' },
  { bin: '546035', name: 'Ubank by VPBank' },
  { bin: '970458', name: 'UOB' },
  { bin: '970441', name: 'VIB' },
  { bin: '970427', name: 'VietABank' },
  { bin: '970433', name: 'Vietbank' },
  { bin: '970454', name: 'Viet Capital Bank' },
  { bin: '970436', name: 'Vietcombank' },
  { bin: '970415', name: 'VietinBank' },
  { bin: '970432', name: 'VPBank' },
  { bin: '970457', name: 'Woori Bank' },
]

export function bankByBin(bin: string): Bank | undefined {
  return BANKS.find((b) => b.bin === bin)
}
