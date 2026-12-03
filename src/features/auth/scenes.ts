// Hai cảnh của khu tài khoản: Người thuê và Chủ trọ (đổi theo vai trò đang chọn ở trang Đăng ký)
export type AuthScene = 'tenant' | 'landlord'

// Ảnh khổ lớn (cạnh dài 1400 px) để khung ảnh bên trái không bị vỡ trên màn to.
// Thẻ chọn vai trò dùng lại đúng ảnh này: chọn thẻ nào thì ảnh của thẻ đó hiện lớn bên trái.
export const SCENE_PHOTOS: Record<AuthScene, string> = {
  tenant: '/images/auth/nguoi-thue.jpg',
  landlord: '/images/auth/chu-tro.jpg',
}
