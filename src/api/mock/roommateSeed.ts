import type { ProfileGender } from '@/types/auth'
import type { GuestFrequency, PreferredGender, SleepSchedule } from '@/types/roommate'

// Người thuê mẫu có hồ sơ ở ghép, để màn Tìm bạn ở ghép có gợi ý khi chạy bằng dữ liệu giả (src/api/mock/roommates.ts).
// Mỗi người có tài khoản Người thuê (mật khẩu Matkhau@123, không ghi trong README), ảnh đại diện vẽ sẵn ở /public/images/avatars.
// Rải đều quanh 6 cơ sở trường mẫu (src/api/mock/data.ts, phường id 1 - 6) và các phường lân cận; một người ở Hà Nội để thấy
// lọc cứng "cùng tỉnh" (BR-42c), một người giới tính Khác chỉ hợp người chọn "Không quan trọng" (BR-42a).

export type SampleRoommate = {
  n: number
  fullName: string
  email: string
  gender: ProfileGender
  dateOfBirth: string
  /** Số cuối của id cơ sở trường mẫu ('01' - '06'), null: chỉ chọn xã/phường */
  campus: string | null
  provinceCode: string
  wards: number[]
  budget: [number, number]
  /** Dọn vào sau hôm nay bao nhiêu ngày */
  moveInDays: number
  preferredGender: PreferredGender
  sleep: SleepSchedule
  cleanliness: number
  noise: number
  smokes: boolean
  hasPet: boolean
  acceptsPet: boolean
  guests: GuestFrequency
  bio: string
  /** Gắn tin phòng đang hiển thị thứ mấy trong danh sách phòng mẫu (FR-RM-06) */
  roomIndex?: number
  /** Hồ sơ cập nhật cách đây bao nhiêu ngày */
  updatedDaysAgo: number
  /** Lời nhắn khi người này mời bạn (lời mời mẫu) */
  invite: string
}

const M = 1_000_000

export const SAMPLE_ROOMMATES: SampleRoommate[] = [
  { n: 1, fullName: 'Nguyễn Thảo Vy', email: 'thaovy.ghep@roommate.vn', gender: 'Female', dateOfBirth: '2005-03-14', campus: '01', provinceCode: '79', wards: [1, 8], budget: [1.5 * M, 3 * M], moveInDays: 10, preferredGender: 'Female', sleep: 'Early', cleanliness: 5, noise: 2, smokes: false, hasPet: false, acceptsPet: false, guests: 'Rarely', bio: 'Năm 3 Kỹ thuật phần mềm ĐH FPT. Mình ngủ sớm, thích phòng gọn gàng, cuối tuần hay về quê.', updatedDaysAgo: 2, invite: 'Chào bạn, mình cũng học ĐH FPT nè. Mình đang tìm bạn nữ ở ghép gần trường, bạn xem hồ sơ mình nhé!' },
  { n: 2, fullName: 'Lê Hoàng Nam', email: 'hoangnam.ghep@roommate.vn', gender: 'Male', dateOfBirth: '2004-11-02', campus: '01', provinceCode: '79', wards: [1, 7, 10], budget: [1.2 * M, 2.5 * M], moveInDays: 20, preferredGender: 'Male', sleep: 'Late', cleanliness: 3, noise: 4, smokes: false, hasPet: false, acceptsPet: true, guests: 'Sometimes', bio: 'Thích chơi game và đá bóng. Hay thức khuya làm đồ án nhưng đeo tai nghe, không làm ồn.', updatedDaysAgo: 5, invite: 'Hello bạn, mình đang tìm người share phòng quanh Lê Văn Việt, giá mềm. Ghép với mình không?' },
  { n: 3, fullName: 'Phạm Minh Thư', email: 'minhthu.ghep@roommate.vn', gender: 'Female', dateOfBirth: '2003-07-21', campus: '01', provinceCode: '79', wards: [8, 11], budget: [2 * M, 3.5 * M], moveInDays: 5, preferredGender: 'Any', sleep: 'Normal', cleanliness: 4, noise: 3, smokes: false, hasPet: false, acceptsPet: true, guests: 'Rarely', bio: 'Mình đã thuê được phòng 2 giường gần trường, đang tìm thêm một bạn ở cùng để chia tiền phòng.', roomIndex: 2, updatedDaysAgo: 1, invite: 'Mình có sẵn phòng rồi, còn trống một giường. Bạn qua xem phòng với mình nhé!' },
  { n: 4, fullName: 'Trần Gia Huy', email: 'giahuy.ghep@roommate.vn', gender: 'Male', dateOfBirth: '2005-01-09', campus: '02', provinceCode: '79', wards: [2, 13, 14], budget: [2 * M, 4 * M], moveInDays: 15, preferredGender: 'Any', sleep: 'Normal', cleanliness: 3, noise: 3, smokes: false, hasPet: false, acceptsPet: true, guests: 'Sometimes', bio: 'Sinh viên năm 2 Bách Khoa, ngành Cơ khí. Dễ tính, biết nấu ăn đơn giản.', updatedDaysAgo: 3, invite: 'Chào bạn, mình học Bách Khoa cơ sở Lý Thường Kiệt, tìm bạn ở ghép khu Tô Hiến Thành.' },
  { n: 5, fullName: 'Võ Ngọc Hân', email: 'ngochan.ghep@roommate.vn', gender: 'Female', dateOfBirth: '2004-05-30', campus: '02', provinceCode: '79', wards: [2, 15], budget: [2.5 * M, 4 * M], moveInDays: 7, preferredGender: 'Female', sleep: 'Early', cleanliness: 4, noise: 2, smokes: false, hasPet: true, acceptsPet: true, guests: 'Rarely', bio: 'Mình nuôi một bé mèo rất ngoan, đã tiêm phòng đầy đủ. Tìm bạn nữ thích yên tĩnh.', updatedDaysAgo: 8, invite: 'Hi bạn, mình có nuôi một bé mèo, bạn có ngại không? Mình rất sạch sẽ nha.' },
  { n: 6, fullName: 'Đặng Quốc Bảo', email: 'quocbao.ghep@roommate.vn', gender: 'Male', dateOfBirth: '2003-09-17', campus: '03', provinceCode: '79', wards: [3, 20, 21], budget: [1.5 * M, 3 * M], moveInDays: 30, preferredGender: 'Male', sleep: 'Late', cleanliness: 2, noise: 5, smokes: true, hasPet: false, acceptsPet: true, guests: 'Often', bio: 'Làm thêm buổi tối nên về khuya. Hay rủ bạn về nấu lẩu cuối tuần.', updatedDaysAgo: 12, invite: 'Chào bạn, mình tìm người ở ghép quanh Nguyễn Văn Cừ, thoải mái giờ giấc.' },
  { n: 7, fullName: 'Huỳnh Mai Anh', email: 'maianh.ghep@roommate.vn', gender: 'Female', dateOfBirth: '2005-12-03', campus: '03', provinceCode: '79', wards: [3, 17], budget: [2 * M, 3.5 * M], moveInDays: 12, preferredGender: 'Female', sleep: 'Normal', cleanliness: 4, noise: 3, smokes: false, hasPet: false, acceptsPet: false, guests: 'Sometimes', bio: 'Năm nhất KHTN, ngành Sinh học. Thích nấu ăn, đọc sách và trồng cây.', updatedDaysAgo: 4, invite: 'Mình mới lên Sài Gòn học năm nhất, muốn tìm chị hoặc bạn nữ ở ghép cho vui.' },
  { n: 8, fullName: 'Bùi Khánh Linh', email: 'khanhlinh.ghep@roommate.vn', gender: 'Female', dateOfBirth: '2002-08-25', campus: '04', provinceCode: '79', wards: [4, 16, 19], budget: [3 * M, 5 * M], moveInDays: 3, preferredGender: 'Any', sleep: 'Normal', cleanliness: 5, noise: 2, smokes: false, hasPet: false, acceptsPet: true, guests: 'Rarely', bio: 'Năm cuối UEH, đi thực tập ban ngày. Căn hộ mini có bếp, mình tìm thêm một người ở cùng.', roomIndex: 20, updatedDaysAgo: 0, invite: 'Căn hộ mini của mình còn một phòng ngủ, gần UEH cơ sở A. Bạn quan tâm thì nhắn mình nhé.' },
  { n: 9, fullName: 'Ngô Đức Thịnh', email: 'ducthinh.ghep@roommate.vn', gender: 'Male', dateOfBirth: '2004-02-11', campus: '04', provinceCode: '79', wards: [4, 15], budget: [2.5 * M, 4.5 * M], moveInDays: 25, preferredGender: 'Any', sleep: 'Late', cleanliness: 3, noise: 4, smokes: false, hasPet: false, acceptsPet: true, guests: 'Sometimes', bio: 'Thích chụp ảnh, hay đi cà phê làm bài. Ở đâu cũng được miễn gần trường.', updatedDaysAgo: 6, invite: 'Chào bạn, mình học UEH, tìm bạn ở ghép quanh quận 3 cũ.' },
  { n: 10, fullName: 'Lý Thanh Trúc', email: 'thanhtruc.ghep@roommate.vn', gender: 'Female', dateOfBirth: '2005-06-06', campus: '05', provinceCode: '79', wards: [5, 22, 23], budget: [1.8 * M, 3 * M], moveInDays: 14, preferredGender: 'Female', sleep: 'Early', cleanliness: 4, noise: 3, smokes: false, hasPet: false, acceptsPet: true, guests: 'Rarely', bio: 'Năm 2 Tôn Đức Thắng, sáng nào cũng chạy bộ. Tìm bạn nữ ngủ sớm, gọn gàng.', updatedDaysAgo: 2, invite: 'Mình tìm bạn nữ ở ghép gần TĐT, giờ giấc điều độ. Bạn xem thử nha!' },
  { n: 11, fullName: 'Châu Tấn Phát', email: 'tanphat.ghep@roommate.vn', gender: 'Male', dateOfBirth: '2003-04-19', campus: '05', provinceCode: '79', wards: [5, 35], budget: [1.5 * M, 2.5 * M], moveInDays: 40, preferredGender: 'Male', sleep: 'Normal', cleanliness: 3, noise: 4, smokes: false, hasPet: true, acceptsPet: true, guests: 'Often', bio: 'Có nuôi một bé chó nhỏ. Thích nhà có sân, hay mời bạn bè qua chơi.', updatedDaysAgo: 15, invite: 'Chào bạn, mình có bé cún nhỏ, tìm người thương động vật ở ghép cùng.' },
  { n: 12, fullName: 'Đỗ Phương Uyên', email: 'phuonguyen.ghep@roommate.vn', gender: 'Female', dateOfBirth: '2004-10-28', campus: '06', provinceCode: '79', wards: [6, 24, 25], budget: [2 * M, 3.5 * M], moveInDays: 9, preferredGender: 'Any', sleep: 'Normal', cleanliness: 4, noise: 3, smokes: false, hasPet: false, acceptsPet: true, guests: 'Sometimes', bio: 'Học Thiết kế đồ họa ở Văn Lang. Hay vẽ tới khuya nhưng rất giữ yên lặng.', updatedDaysAgo: 1, invite: 'Hi, mình học Văn Lang, tìm bạn ở ghép khu Bình Thạnh. Hợp nhau thì mình đi xem phòng chung nhé.' },
  { n: 13, fullName: 'Mai Hữu Lộc', email: 'huuloc.ghep@roommate.vn', gender: 'Male', dateOfBirth: '2005-08-08', campus: '06', provinceCode: '79', wards: [6, 27, 28], budget: [2 * M, 3 * M], moveInDays: 18, preferredGender: 'Any', sleep: 'Late', cleanliness: 3, noise: 5, smokes: false, hasPet: false, acceptsPet: true, guests: 'Often', bio: 'Chơi guitar trong CLB âm nhạc. Thân thiện, dễ chia sẻ việc nhà.', updatedDaysAgo: 9, invite: 'Chào bạn, mình tìm bạn ở ghép quanh Gò Vấp - Bình Thạnh, ở vui vẻ là chính.' },
  { n: 14, fullName: 'Trịnh Bảo Ngọc', email: 'baongoc.ghep@roommate.vn', gender: 'Other', dateOfBirth: '2004-01-15', campus: null, provinceCode: '79', wards: [1, 2, 13, 8, 24], budget: [1.5 * M, 4 * M], moveInDays: 21, preferredGender: 'Any', sleep: 'Normal', cleanliness: 4, noise: 3, smokes: false, hasPet: false, acceptsPet: true, guests: 'Sometimes', bio: 'Làm việc tự do, ở đâu cũng được. Tôn trọng không gian riêng của nhau.', updatedDaysAgo: 3, invite: 'Chào bạn, mình thấy hai đứa hợp nhau khá nhiều. Mình nói chuyện thử nhé?' },
  { n: 15, fullName: 'Nguyễn Hải Đăng', email: 'haidang.ghep@roommate.vn', gender: 'Male', dateOfBirth: '2004-12-12', campus: null, provinceCode: '01', wards: [101, 102], budget: [2 * M, 4 * M], moveInDays: 16, preferredGender: 'Any', sleep: 'Normal', cleanliness: 3, noise: 3, smokes: false, hasPet: false, acceptsPet: true, guests: 'Sometimes', bio: 'Sinh viên ở Hà Nội, tìm bạn ở ghép quanh Cầu Giấy.', updatedDaysAgo: 4, invite: 'Chào bạn, mình ở Cầu Giấy.' },
]

export const sampleRoommateId = (n: number) => `0193c0de-4000-7000-8000-${String(n).padStart(12, '0')}`

const SAMPLE_IDS = new Set(SAMPLE_ROOMMATES.map((p) => sampleRoommateId(p.n)))

export function isSampleRoommate(userId: string): boolean {
  return SAMPLE_IDS.has(userId)
}

/** Câu bạn ở ghép mẫu tự trả lời trong cuộc chat sau khi kết nối */
export const SAMPLE_ROOMMATE_REPLY = 'Hihi chào bạn! Vui quá vì hai đứa hợp nhau. Cuối tuần này bạn rảnh không, mình đi xem phòng chung nhé?'
