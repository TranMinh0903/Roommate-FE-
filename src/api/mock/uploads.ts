import type { UploadedImage, UploadPurpose, UploadSignature } from '@/types/upload'
import { blobToDataUrl, compressImage, type CompressedImage } from '@/lib/image'
import { UPLOAD } from '@/lib/rules'
import { ApiError } from '../client'
import { userOf } from './db'
import { invalid, simulate } from './delay'

// Bản giả của UploadsController (UploadService.cs): cùng quy tắc vai trò, cùng mã lỗi.
// Không gọi Cloudinary: ảnh nén thêm (cạnh dài 720 px) rồi lưu dạng data URL ngay trong dữ liệu giả,
// nên các bản giả khác nhận cả link https lẫn data URL do hàm này tạo (isUploadedImageUrl).

const ROLES: Record<UploadPurpose, string[]> = {
  Avatar: ['Tenant', 'Landlord', 'Staff', 'Admin'],
  Room: ['Landlord'],
  Chat: ['Tenant', 'Landlord'],
  Meter: ['Tenant', 'Landlord'],
  PaymentProof: ['Tenant'],
}

/** Ảnh trong dữ liệu giả nhỏ hơn ảnh thật để không đầy bộ nhớ trình duyệt (localStorage khoảng 5 MB) */
const MOCK_MAX_DIMENSION = 720

export function mockUploadSignature(token: string | null, purpose: UploadPurpose): Promise<UploadSignature> {
  return simulate(() => {
    const user = userOf(token)
    if (!(purpose in ROLES)) throw invalid({ purpose: [`Purpose must be one of: ${Object.keys(ROLES).join(', ')}.`] })
    if (!ROLES[purpose].includes(user.role)) throw new ApiError(403, 'FORBIDDEN')
    const maxDimension = purpose === 'Avatar' ? UPLOAD.avatarMaxDimension : UPLOAD.maxDimension
    const timestamp = Math.floor(Date.now() / 1000)
    return {
      purpose,
      uploadUrl: 'https://api.cloudinary.com/v1_1/roommate-demo/image/upload',
      cloudName: 'roommate-demo',
      apiKey: 'demo',
      timestamp,
      signature: 'demo',
      folder: `roommate/${purpose.toLowerCase()}/${user.id.replace(/-/g, '')}`,
      allowedFormats: 'jpg,png,webp',
      transformation: `c_limit,h_${maxDimension},w_${maxDimension}`,
      maxBytes: UPLOAD.maxBytes,
      maxDimension,
      expiresAt: new Date((timestamp + 3600) * 1000).toISOString(),
    }
  }, 150)
}

export async function mockUpload(image: CompressedImage, purpose: UploadPurpose, onProgress?: (fraction: number) => void): Promise<UploadedImage> {
  // Giả lập thời gian tải để thấy thanh tiến độ
  for (const f of [0.25, 0.6, 0.9]) {
    await new Promise((r) => setTimeout(r, 120))
    onProgress?.(f)
  }
  const small = await compressImage(new File([image.blob], 'photo', { type: image.blob.type }), MOCK_MAX_DIMENSION, UPLOAD.maxBytes)
  const url = await blobToDataUrl(small.blob)
  onProgress?.(1)
  return { url, publicId: `roommate/${purpose.toLowerCase()}/${crypto.randomUUID()}`, width: small.width, height: small.height }
}

/** Link ảnh hợp lệ trong dữ liệu giả: https (như backend) hoặc data URL ảnh do mockUpload tạo */
export function isUploadedImageUrl(url: string) {
  return url.startsWith('https://') || /^data:image\/(jpeg|png|webp);base64,/.test(url)
}
