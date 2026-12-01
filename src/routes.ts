// Đường dẫn các trang. Dùng paths.xxx thay vì gõ tay chuỗi URL ở nhiều nơi.
export const paths = {
  home: '/',
  search: '/tim-phong',
  room: (id: number | string) => `/phong/${id}`,
  login: '/dang-nhap',
  saved: '/da-luu',
  appointments: '/lich-hen',
  messages: '/tin-nhan',
  host: {
    buildings: '/chu-tro/day-tro',
    newListing: '/chu-tro/dang-phong',
    viewings: '/chu-tro/lich-xem',
  },
} as const
