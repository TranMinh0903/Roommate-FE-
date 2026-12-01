// Nội dung chữ của trang chủ. Tách khỏi giao diện để sửa câu chữ không phải đụng JSX.
import type { AccordionItem } from '@/components/ui/Accordion'

export const STEPS = [
  { title: 'Chọn trường của bạn', text: 'Gõ tên hoặc chọn trong danh sách. Bản đồ tự khoanh vùng quanh trường.' },
  { title: 'Kéo bán kính', text: 'Từ 1 tới 10 km, hoặc chọn theo thời gian đi: 10, 15, 20, 30 phút. Phòng trong vùng hiện ngay trên bản đồ.' },
  { title: 'So sánh vài phòng', text: 'Lưu những phòng ưng ý rồi đặt cạnh nhau để so giá, diện tích, tiền điện, tiền cọc.' },
  { title: 'Chat, đặt lịch đi xem', text: 'Đăng nhập để hiện số chủ trọ, chat ngay trong app hoặc đặt lịch đi xem. Nhớ đọc cẩm nang trước khi đặt cọc.' },
]

export const AREAS = [
  { slug: 'lang-dai-hoc', name: 'Làng Đại học', near: 'Gần ĐH KHTN, ĐH CNTT, ĐH Kinh tế – Luật', photo: '/images/areas/lang-dai-hoc.jpg' },
  { slug: 'khu-cong-nghe-cao', name: 'Quanh Khu Công nghệ cao', near: 'Gần ĐH FPT TP.HCM', photo: '/images/areas/khu-cong-nghe-cao.jpg' },
  { slug: 'ly-thuong-kiet', name: 'Quanh Lý Thường Kiệt', near: 'Gần ĐH Bách Khoa', photo: '/images/areas/ly-thuong-kiet.jpg' },
  { slug: 'trung-tam', name: 'Khu trung tâm', near: 'Gần UEH và các trường trung tâm', photo: '/images/areas/trung-tam.jpg' },
]

export const TIPS = [
  { title: 'Hợp đồng ghi rõ tiền cọc', text: 'Cọc bao nhiêu, khi nào được trả lại, trường hợp nào bị giữ. Đừng chỉ ký giấy viết tay sơ sài.' },
  { title: 'Điện nước tính thế nào', text: 'Điện tính theo số hay khoán, bao nhiêu một số. Nước tính theo khối hay theo đầu người.' },
  { title: 'Giờ giấc và chỗ để xe', text: 'Có giờ đóng cổng không, xe để ở đâu, có camera và khóa cửa riêng không.' },
  { title: 'Ghé xem lúc tối hoặc trời mưa', text: 'Để biết hẻm có ngập, khu có ồn, đường về có tối quá không.' },
  { title: 'Chụp ảnh khi nhận phòng', text: 'Chụp tường, nệm, đồ đạc ngày dọn vào. Lúc trả phòng có bằng chứng để lấy lại cọc.' },
]

export const FAQS: AccordionItem[] = [
  { question: 'Tin đăng có được kiểm duyệt không?', answer: 'Có. Admin xem từng tin trước khi hiển thị. Tin bị nhiều người cùng báo cáo sẽ tạm ẩn để admin xem xét.' },
  { question: 'Sinh viên có phải trả phí không?', answer: 'Không. Tìm phòng, lưu tin và liên hệ chủ trọ đều miễn phí.' },
  { question: 'Khoảng cách tới trường được tính thế nào?', answer: 'Hệ thống tính sẵn thời gian đi ước tính bằng đi bộ, xe đạp và xe máy, từ vị trí chủ trọ ghim tới các cơ sở trường trong bán kính 10 km.' },
  { question: 'Gặp tin sai sự thật thì làm gì?', answer: 'Bấm "Báo cáo tin" ngay trên tin đăng và chọn lý do. Admin sẽ xem và ẩn tin nếu đúng là sai sự thật.' },
  { question: 'Chủ trọ đăng tin như thế nào?', answer: 'Đăng ký tài khoản chủ trọ, tạo dãy trọ và ghim vị trí, thêm phòng kèm 3 tới 15 ảnh rồi gửi duyệt. Tin hiển thị sau khi admin duyệt.' },
  { question: 'Sao mình chưa thấy số điện thoại chủ trọ?', answer: 'Số điện thoại chỉ hiện khi bạn đã đăng nhập và bấm Hiện số. Bạn cũng có thể chat với chủ trọ ngay trong app.' },
]
