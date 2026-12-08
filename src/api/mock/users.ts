import type { OtpSent, Profile, UpdateProfileInput, User } from '@/types/auth'
import { isEmail, normalizePhone } from '@/lib/validate'
import { ApiError } from '../client'
import { checkOtp, sendOtp } from './auth'
import { campuses } from './data'
import { invalid, simulate } from './delay'
import { isUploadedImageUrl } from './uploads'
import { mutate, read, userOf, type Db, type MockUser } from './db'

// Bản giả của UsersController (hồ sơ) và AuthService.RequestEmailChangeAsync / VerifyEmailChangeAsync (đổi email),
// cùng quy tắc với UserValidator.ValidateProfile và cùng mã lỗi.

const GENDERS = ['Male', 'Female', 'Other'] as const

function toProfile(data: Db, user: MockUser): Profile {
  const extra = data.profiles[user.id] ?? { gender: null, dateOfBirth: null, campusId: null, avatarUrl: null }
  const campus = campuses.find((c) => c.id === extra.campusId)
  return {
    id: user.id,
    role: user.role,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    avatarUrl: extra.avatarUrl,
    gender: extra.gender,
    dateOfBirth: extra.dateOfBirth,
    campus: campus ? { id: campus.id, name: campus.name, schoolName: campus.schoolName, schoolShortName: campus.schoolShortName } : null,
    hasPayoutAccount: false,
    createdAt: user.createdAt,
  }
}

export function mockGetProfile(token: string | null): Promise<Profile> {
  return simulate(() => {
    const user = userOf(token)
    return read((data) => toProfile(data, user))
  }, 250)
}

export function mockUpdateProfile(token: string | null, input: UpdateProfileInput): Promise<Profile> {
  return simulate(() => {
    const user = userOf(token)
    const errors: Record<string, string[]> = {}
    // Gộp khoảng trắng liền nhau như UserValidator
    const fullName = (input.fullName ?? '').trim().replace(/\s+/g, ' ')
    if (!fullName) errors.fullName = ['Full name is required.']
    else if (fullName.length > 100) errors.fullName = ['Full name must not exceed 100 characters.']
    let phone: string | null = null
    if (!input.phone?.trim()) {
      if (user.role === 'Landlord') errors.phone = ['Phone number is required for landlords.']
    } else {
      phone = normalizePhone(input.phone)
      if (!phone) errors.phone = ['Phone number must be a valid Vietnamese mobile number (10 digits starting with 03, 05, 07, 08 or 09).']
    }
    const avatarUrl = input.avatarUrl?.trim() || null
    // Dữ liệu giả: ảnh tải lên là data URL (mockUpload), không giới hạn 500 ký tự như link Cloudinary
    if (avatarUrl && (!isUploadedImageUrl(avatarUrl) || (avatarUrl.startsWith('https://') && avatarUrl.length > 500))) errors.avatarUrl = ['Avatar URL must be a valid https URL of at most 500 characters.']
    if (input.gender && !GENDERS.includes(input.gender)) errors.gender = ["Gender must be 'Male', 'Female' or 'Other'."]
    const today = new Date().toISOString().slice(0, 10)
    if (input.dateOfBirth && (input.dateOfBirth > today || input.dateOfBirth < '1900-01-01')) errors.dateOfBirth = ['Date of birth must be a past date after 1900-01-01.']
    if (input.campusId && user.role !== 'Tenant') errors.campusId = ['Only tenants can set a school campus.']
    if (Object.keys(errors).length) throw invalid(errors)
    if (input.campusId && !campuses.some((c) => c.id === input.campusId)) throw invalid({ campusId: ['The selected campus does not exist.'] })

    const taken = phone && read((data) => data.users.some((u) => u.id !== user.id && u.phone === phone))
    if (taken) throw new ApiError(409, 'PHONE_ALREADY_REGISTERED')
    return mutate((data) => {
      const stored = data.users.find((u) => u.id === user.id)!
      stored.fullName = fullName
      stored.phone = phone
      data.profiles[user.id] = { gender: input.gender, dateOfBirth: input.dateOfBirth, campusId: input.campusId, avatarUrl }
      return toProfile(data, stored)
    })
  }, 450)
}

export function mockRequestEmailChange(token: string | null, newEmail: string, currentPassword: string): Promise<OtpSent> {
  return simulate(() => {
    const user = userOf(token)
    const email = newEmail.trim().toLowerCase()
    if (!isEmail(email)) throw invalid({ newEmail: ['Enter a valid email address.'] })
    if (!currentPassword) throw invalid({ currentPassword: ['Current password is required.'] })
    if (user.password !== currentPassword) throw new ApiError(400, 'CURRENT_PASSWORD_INCORRECT')
    if (email === user.email) throw new ApiError(400, 'EMAIL_UNCHANGED')
    return mutate((data) => {
      if (data.users.some((u) => u.email === email)) throw new ApiError(409, 'EMAIL_ALREADY_REGISTERED')
      return sendOtp(data.emailChangeOtps, email)
    })
  }, 450)
}

export function mockVerifyEmailChange(token: string | null, newEmail: string, code: string): Promise<User> {
  return simulate(() => {
    const user = userOf(token)
    const email = newEmail.trim().toLowerCase()
    return mutate((data) => {
      checkOtp(data.emailChangeOtps, email, code.trim())
      if (data.users.some((u) => u.id !== user.id && u.email === email)) throw new ApiError(409, 'EMAIL_ALREADY_REGISTERED')
      const stored = data.users.find((u) => u.id === user.id)!
      stored.email = email
      const { id, role, fullName, phone, isVerified } = stored
      return { id, role, email, fullName, phone, isVerified }
    })
  }, 450)
}
