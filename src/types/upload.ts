// Tải ảnh (UploadsController.cs, NFR-09), khớp RoomMate.Domain/DTO/ResponseModel/UploadResponses.cs.

/** Room chỉ Chủ trọ; Chat, Meter cho Người thuê và Chủ trọ; PaymentProof chỉ Người thuê; Avatar mọi tài khoản */
export type UploadPurpose = 'Avatar' | 'Room' | 'Chat' | 'Meter' | 'PaymentProof'

/** Chữ ký tải ảnh thẳng lên Cloudinary; mọi trường (trừ hạn dùng, giới hạn) phải gửi nguyên giá trị */
export interface UploadSignature {
  purpose: UploadPurpose
  uploadUrl: string
  cloudName: string
  apiKey: string
  timestamp: number
  signature: string
  folder: string
  allowedFormats: string
  transformation: string
  /** BR-12: mỗi ảnh tối đa 5 MB */
  maxBytes: number
  /** Cạnh dài tối đa (ảnh đại diện 800 px, còn lại 1.600 px) */
  maxDimension: number
  /** ISO 8601 UTC; quá giờ này Cloudinary từ chối chữ ký */
  expiresAt: string
}

/** Ảnh đã tải xong: url là link https của Cloudinary (gửi cho API), publicId dùng cho ảnh phòng */
export interface UploadedImage {
  url: string
  publicId: string
  width: number
  height: number
}
