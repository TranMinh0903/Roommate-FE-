import type { OtpSent, PayoutAccount, PayoutAccountInput, Profile, UpdateProfileInput, User } from '@/types/auth'
import { PAYOUT } from '@/lib/rules'
import { isEmail, normalizeAccountNumber, normalizePhone, toBankName } from '@/lib/validate'
import { ApiError } from '../client'
import { checkOtp, sendOtp } from './auth'
import { campuses } from './data'
import { invalid, simulate } from './delay'
import { isUploadedImageUrl } from './uploads'
import { isRecentlyDeleted, mutate, read, userOf, type Db, type MockUser } from './db'

// Bản giả của UsersController (hồ sơ, tài khoản nhận tiền, xóa tài khoản) và AuthService.RequestEmailChangeAsync / VerifyEmailChangeAsync
// (đổi email), cùng quy tắc với UserValidator.ValidateProfile, ValidatePayoutAccount và cùng mã lỗi.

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
    hasPayoutAccount: Boolean(data.payoutAccounts[user.id]),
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

    if (phone && phone !== user.phone) {
      if (read((data) => data.users.some((u) => u.id !== user.id && u.phone === phone))) throw new ApiError(409, 'PHONE_ALREADY_REGISTERED')
      if (read((data) => isRecentlyDeleted(data, '', phone))) throw new ApiError(409, 'ACCOUNT_RECENTLY_DELETED')
    }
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
      if (isRecentlyDeleted(data, email, null)) throw new ApiError(409, 'ACCOUNT_RECENTLY_DELETED')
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
      if (isRecentlyDeleted(data, email, null)) throw new ApiError(409, 'ACCOUNT_RECENTLY_DELETED')
      const stored = data.users.find((u) => u.id === user.id)!
      stored.email = email
      const { id, role, fullName, phone, isVerified } = stored
      return { id, role, email, fullName, phone, isVerified }
    })
  }, 450)
}

export function mockGetPayoutAccount(token: string | null): Promise<PayoutAccount> {
  return simulate(() => {
    const user = userOf(token)
    const account = read((data) => data.payoutAccounts[user.id])
    if (!account) throw new ApiError(404, 'PAYOUT_ACCOUNT_NOT_FOUND')
    return account
  }, 250)
}

export function mockSavePayoutAccount(token: string | null, input: PayoutAccountInput): Promise<PayoutAccount> {
  return simulate(() => {
    const user = userOf(token)
    // Cùng thứ tự và câu báo lỗi với UserValidator.ValidatePayoutAccount
    const errors: Record<string, string[]> = {}
    const bankBin = (input.bankBin ?? '').trim()
    if (!/^[0-9]{6}$/.test(bankBin)) errors.bankBin = ['Bank BIN must be exactly 6 digits.']
    const bankName = (input.bankName ?? '').trim()
    if (!bankName) errors.bankName = ['Bank name is required.']
    else if (bankName.length > PAYOUT.bankNameMax) errors.bankName = ['Bank name must not exceed 100 characters.']
    const accountNumber = normalizeAccountNumber(input.accountNumber ?? '')
    if (!new RegExp(`^[0-9]{${PAYOUT.accountNumberMin},${PAYOUT.accountNumberMax}}$`).test(accountNumber))
      errors.accountNumber = ['Account number must contain 6 to 19 digits.']
    const accountName = toBankName(input.accountName ?? '')
    if (!accountName) errors.accountName = ['Account holder name is required.']
    else if (accountName.length > PAYOUT.accountNameMax || !/^[A-Z ]+$/.test(accountName))
      errors.accountName = ['Account holder name may only contain letters and spaces (at most 100 characters).']
    if (Object.keys(errors).length) throw invalid(errors)

    const account: PayoutAccount = { bankBin, bankName, accountNumber, accountName }
    return mutate((data) => {
      data.payoutAccounts[user.id] = account
      return account
    })
  }, 450)
}

export function mockDeletePayoutAccount(token: string | null): Promise<null> {
  return simulate(() => {
    const user = userOf(token)
    return mutate((data) => {
      delete data.payoutAccounts[user.id]
      return null
    })
  }, 350)
}

/**
 * Xóa tài khoản như UserService.DeleteAccountAsync (FR-AUTH-09, BR-08), cùng thứ tự kiểm tra và mã lỗi.
 * Lượt thuê đang hoạt động trong dữ liệu giả chỉ có ở phòng của chủ trọ (listingRooms[].activeTenancy), nên chủ trọ mẫu đang cho
 * thuê thì gặp ACTIVE_TENANCY; dữ liệu giả chưa có chia tiền nên không gặp OUTSTANDING_BALANCE.
 */
export function mockDeleteAccount(token: string | null, password: string): Promise<null> {
  return simulate(() => {
    if (!password) throw invalid({ password: ['Password is required.'] })
    const user = userOf(token)
    if (user.role === 'Admin') throw new ApiError(403, 'ADMIN_CANNOT_BE_DELETED')
    if (user.password !== password) throw new ApiError(400, 'PASSWORD_INCORRECT')
    // UserRepository.HasActiveTenancyAsync: là chủ trọ của một lượt thuê đang hoạt động (hoặc thành viên, dữ liệu giả chưa có)
    const renting = read((data) => {
      const mine = new Set(data.listingProperties.filter((p) => p.landlordId === user.id).map((p) => p.id))
      return data.listingRooms.some((r) => mine.has(r.propertyId) && !r.deletedAt && r.activeTenancy)
    })
    if (renting) throw new ApiError(409, 'ACTIVE_TENANCY')
    return mutate((data) => {
      data.users = data.users.filter((u) => u.id !== user.id)
      data.deletedUsers.push({ id: user.id, email: user.email, phone: user.phone, deletedAt: new Date().toISOString() })
      delete data.profiles[user.id]
      delete data.payoutAccounts[user.id]
      // UserRepository.DeactivateRoommateProfileAsync: hồ sơ ở ghép đang bật thì tắt, không còn hiện trong gợi ý
      const roommate = data.roommateProfiles[user.id]
      if (roommate?.isActive) Object.assign(roommate, { isActive: false, deactivatedAt: new Date().toISOString() })
      // Thu hồi mọi phiên: dùng lại refresh token cũ thì nhận SESSION_REVOKED như backend
      for (const v of Object.values(data.refreshTokens)) if (v.userId === user.id) v.revoked = true
      for (const [t, v] of Object.entries(data.accessTokens)) if (v.userId === user.id) delete data.accessTokens[t]
      return null
    })
  }, 600)
}
