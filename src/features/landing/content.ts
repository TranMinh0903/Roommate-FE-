// Cấu trúc nội dung trang chủ (thứ tự, ảnh, đường dẫn). Chữ nằm ở src/i18n/locales, mục `landing`,
// để sửa câu chữ hay thêm bản tiếng Anh không phải đụng JSX.

/** Các bước ở mục "Cách dùng": landing.how.steps.<key> */
export const STEP_KEYS = ['campus', 'radius', 'save', 'contact'] as const

/** Các khu ở mục "Bạn học ở khu nào?": landing.areas.items.<key>. slug khớp ZONES trong searchState.ts */
export const AREAS = [
  { slug: 'lang-dai-hoc', key: 'village', photo: '/images/areas/lang-dai-hoc.jpg' },
  { slug: 'khu-cong-nghe-cao', key: 'hitech', photo: '/images/areas/khu-cong-nghe-cao.jpg' },
  { slug: 'ly-thuong-kiet', key: 'lyThuongKiet', photo: '/images/areas/ly-thuong-kiet.jpg' },
  { slug: 'trung-tam', key: 'center', photo: '/images/areas/trung-tam.jpg' },
] as const

/** 5 điều nên hỏi trước khi cọc: landing.tips.items.<key> */
export const TIP_KEYS = ['deposit', 'utilities', 'rules', 'visit', 'photos'] as const

/** Hỏi đáp: landing.faq.items.<key> */
export const FAQ_KEYS = ['moderation', 'fees', 'distance', 'fake', 'landlord', 'phone'] as const
