import { ApiError } from '@/api/client'
import { UPLOAD } from './rules'

// Nén ảnh trong trình duyệt trước khi tải (NFR-09): thu nhỏ về cạnh dài tối đa, xoay theo EXIF rồi vẽ lại lên canvas,
// nên ảnh tải lên không còn metadata (vị trí GPS, máy chụp...). Ảnh PNG đổi sang WEBP để giữ nền trong suốt mà vẫn nhẹ.

/** Lỗi do chính tệp ảnh (sai định dạng, quá nặng): ném ApiError để màn hình hiện câu như lỗi của backend */
export function checkImageFile(file: File) {
  if (!(UPLOAD.types as readonly string[]).includes(file.type)) throw new ApiError(400, 'IMAGE_TYPE_NOT_ALLOWED')
  if (file.size > UPLOAD.rawMaxBytes) throw new ApiError(400, 'IMAGE_TOO_LARGE')
}

export type CompressedImage = { blob: Blob; width: number; height: number }

export async function compressImage(file: File, maxDimension: number, maxBytes: number = UPLOAD.maxBytes): Promise<CompressedImage> {
  checkImageFile(file)
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new ApiError(400, 'IMAGE_UNREADABLE')
  }
  try {
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new ApiError(400, 'IMAGE_UNREADABLE')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, 0, 0, width, height)
    const type = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp'
    // Thử chất lượng giảm dần tới khi vừa giới hạn dung lượng
    for (const quality of [0.86, 0.75, 0.62, 0.5]) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))
      if (!blob) throw new ApiError(400, 'IMAGE_UNREADABLE')
      if (blob.size <= maxBytes) return { blob, width, height }
    }
    throw new ApiError(400, 'IMAGE_TOO_LARGE')
  } finally {
    bitmap.close()
  }
}

/** Đọc ảnh đã nén thành data URL (chế độ dữ liệu giả lưu ảnh ngay trong trình duyệt) */
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}
