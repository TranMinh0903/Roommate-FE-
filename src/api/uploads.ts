import type { UploadedImage, UploadPurpose, UploadSignature } from '@/types/upload'
import { compressImage, type CompressedImage } from '@/lib/image'
import { ApiError, currentAccessToken, request, USE_MOCK } from './client'
import * as mock from './mock/uploads'

// Tải ảnh (UploadsController.cs, NFR-09), cần đăng nhập:
//   POST /api/uploads/signature   { purpose } → UploadSignature  chữ ký dùng được cho nhiều ảnh cùng loại trong 1 giờ
//                                    Lỗi: VALIDATION_FAILED, FORBIDDEN (sai vai trò), UPLOAD_UNAVAILABLE (máy chủ chưa cấu hình Cloudinary)
// Ảnh KHÔNG đi qua API: nén trong trình duyệt (src/lib/image.ts) rồi gửi multipart thẳng tới signature.uploadUrl (Cloudinary).
// Cloudinary trả secure_url, public_id: gửi lại cho API tương ứng (hồ sơ: avatarUrl, tin nhắn: imageUrls, phòng: images).
// Chế độ dữ liệu giả: không gọi Cloudinary, ảnh nén lưu dạng data URL trong trình duyệt.

export async function getUploadSignature(purpose: UploadPurpose, signal?: AbortSignal): Promise<UploadSignature> {
  if (USE_MOCK) return mock.mockUploadSignature(await currentAccessToken(), purpose)
  return request<UploadSignature>('/uploads/signature', { method: 'POST', json: { purpose }, signal })
}

export type UploadOptions = {
  /** Đã có chữ ký còn hạn (tải nhiều ảnh) thì truyền vào để không xin lại */
  signature?: UploadSignature
  /** Tiến độ 0..1 của riêng ảnh này */
  onProgress?: (fraction: number) => void
  signal?: AbortSignal
}

/** Nén rồi tải một ảnh. Lỗi đều là ApiError (IMAGE_TYPE_NOT_ALLOWED, IMAGE_TOO_LARGE, UPLOAD_FAILED, NETWORK...) */
export async function uploadImage(file: File, purpose: UploadPurpose, options: UploadOptions = {}): Promise<UploadedImage> {
  const signature = usable(options.signature, purpose) ?? (await getUploadSignature(purpose, options.signal))
  const image = await compressImage(file, signature.maxDimension, signature.maxBytes)
  if (USE_MOCK) return mock.mockUpload(image, purpose, options.onProgress)
  return postToCloudinary(image, signature, options)
}

/** Tải lần lượt nhiều ảnh cùng loại bằng một chữ ký; onProgress(i, fraction) theo từng ảnh */
export async function uploadImages(
  files: File[],
  purpose: UploadPurpose,
  onProgress?: (index: number, fraction: number) => void,
  signal?: AbortSignal,
): Promise<UploadedImage[]> {
  if (!files.length) return []
  const signature = await getUploadSignature(purpose, signal)
  const done: UploadedImage[] = []
  for (const [i, file] of files.entries()) done.push(await uploadImage(file, purpose, { signature, signal, onProgress: (f) => onProgress?.(i, f) }))
  return done
}

/** Chữ ký còn dùng được (đúng loại, còn hơn 1 phút) */
function usable(signature: UploadSignature | undefined, purpose: UploadPurpose) {
  return signature && signature.purpose === purpose && Date.parse(signature.expiresAt) - Date.now() > 60_000 ? signature : undefined
}

type CloudinaryResult = { secure_url?: string; public_id?: string; width?: number; height?: number; error?: { message?: string } }

function postToCloudinary(image: CompressedImage, s: UploadSignature, { onProgress, signal }: UploadOptions): Promise<UploadedImage> {
  const form = new FormData()
  form.append('file', image.blob)
  form.append('api_key', s.apiKey)
  form.append('timestamp', String(s.timestamp))
  form.append('signature', s.signature)
  form.append('folder', s.folder)
  form.append('allowed_formats', s.allowedFormats)
  form.append('transformation', s.transformation)
  // XMLHttpRequest (không dùng fetch) để có tiến độ tải lên
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', s.uploadUrl)
    xhr.responseType = 'json'
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total)
    xhr.onload = () => {
      const body = xhr.response as CloudinaryResult | null
      if (xhr.status >= 200 && xhr.status < 300 && body?.secure_url && body.public_id) {
        onProgress?.(1)
        resolve({ url: body.secure_url, publicId: body.public_id, width: body.width ?? image.width, height: body.height ?? image.height })
      } else reject(new ApiError(xhr.status || 0, 'UPLOAD_FAILED'))
    }
    xhr.onerror = () => reject(new ApiError(0, 'UPLOAD_FAILED'))
    xhr.onabort = () => reject(new DOMException('Upload aborted', 'AbortError'))
    signal?.addEventListener('abort', () => xhr.abort(), { once: true })
    xhr.send(form)
  })
}
