// Kiểm tra ô nhập ngay trên trình duyệt, cùng quy tắc với AuthValidator.cs của backend (BR-02, BR-05).
// Backend vẫn kiểm tra lại; FE kiểm tra trước để báo lỗi ngay dưới ô, đỡ phải gửi đi rồi mới biết.

const EMAIL = /^(?!\.)(?!.*\.\.)[A-Za-z0-9._%+-]+(?<!\.)@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$/

export function isEmail(value: string): boolean {
  const v = value.trim()
  return v.length <= 254 && EMAIL.test(v) && v.split('@')[0].length <= 64
}

/**
 * Di động Việt Nam 10 số đầu 03, 05, 07, 08, 09. Nhận 0xxxxxxxxx, 84xxxxxxxxx, +84xxxxxxxxx (cho phép khoảng trắng, chấm, gạch).
 * Trả về dạng +84xxxxxxxxx giống backend, sai thì null.
 */
export function normalizePhone(input: string): string | null {
  let digits = input.trim().replace(/[\s.\-()]/g, '')
  if (digits.startsWith('+84')) digits = digits.slice(3)
  else if (digits.startsWith('84') && digits.length === 11) digits = digits.slice(2)
  else if (digits.startsWith('0')) digits = digits.slice(1)
  else return null
  return /^[35789]\d{8}$/.test(digits) ? `+84${digits}` : null
}

/** +84901234567 → "0901 234 567" */
export function formatPhone(phone: string): string {
  const local = phone.startsWith('+84') ? `0${phone.slice(3)}` : phone
  return local.length === 10 ? `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}` : local
}

/** "  Trần   Minh  Anh " → "Trần Minh Anh", giống AuthValidator.CollapseSpaces của backend */
export function collapseSpaces(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}

/** Ô "Tài khoản": có @ thì là email, còn lại phải là số điện thoại */
export function isAccount(value: string): boolean {
  return value.includes('@') ? isEmail(value) : normalizePhone(value) !== null
}

export const PASSWORD_RULES = ['length', 'letter', 'digit', 'special'] as const
export type PasswordRule = (typeof PASSWORD_RULES)[number]

/** BR-05: 8 đến 64 ký tự, có chữ cái, chữ số và ký tự đặc biệt. Trả về các quy tắc đã đạt */
export function passwordChecks(password: string): Record<PasswordRule, boolean> {
  return {
    length: password.length >= 8 && password.length <= 64,
    letter: /\p{L}/u.test(password),
    digit: /\p{Nd}/u.test(password),
    special: /[^\p{L}\p{Nd}\s]/u.test(password),
  }
}

export function isStrongPassword(password: string): boolean {
  return Object.values(passwordChecks(password)).every(Boolean)
}

/** "minhanh@gmail.com" → "mi•••@gmail.com" (email backend trả về đã che sẵn thì giữ nguyên) */
export function maskEmail(email: string): string {
  const [name, domain] = email.split('@')
  if (!domain || name.includes('*') || name.includes('•')) return email
  return `${name.slice(0, 2)}•••@${domain}`
}

/** Số tài khoản ngân hàng: bỏ khoảng trắng, dấu chấm, gạch như UserValidator.ValidatePayoutAccount */
export function normalizeAccountNumber(input: string): string {
  return input.replace(/[\s.-]/g, '')
}

/** "Nguyễn Văn   Đức" → "NGUYEN VAN DUC": tên chủ tài khoản như ngân hàng in trên thẻ (UserValidator.ToBankName) */
export function toBankName(input: string): string {
  return input
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .toUpperCase()
    .split(/\s+/)
    .filter(Boolean)
    .join(' ')
}
