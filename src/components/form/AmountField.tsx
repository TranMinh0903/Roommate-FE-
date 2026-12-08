import { useId, type ReactNode } from 'react'
import { currentLocale } from '@/i18n'
import styles from './Field.module.css'
import own from './AmountField.module.css'

type AmountFieldProps = {
  label: ReactNode
  /** Chỉ chữ số (ví dụ "3200000"); chuỗi rỗng là chưa nhập */
  value: string
  onChange: (digits: string) => void
  /** Đơn vị hiện cuối ô: "đ", "đ/kWh", "m²" */
  unit?: ReactNode
  /** Phần thêm sau đơn vị (nút chọn tính theo phòng hay theo người) */
  end?: ReactNode
  error?: string | null
  hint?: ReactNode
  placeholder?: string
  /** Cho nhập một chữ số thập phân (diện tích); mặc định chỉ số nguyên */
  decimal?: boolean
  maxLength?: number
  id?: string
  disabled?: boolean
}

/** "3200000" → "3.200.000" (vi) hoặc "3,200,000" (en); số thập phân giữ dấu phẩy (vi) hoặc chấm (en) */
function display(value: string, decimal: boolean): string {
  if (!value) return ''
  const [whole, fraction] = value.split('.')
  const grouped = whole ? Number(whole).toLocaleString(currentLocale()) : '0'
  if (!decimal || fraction === undefined) return grouped
  return `${grouped}${currentLocale() === 'vi-VN' ? ',' : '.'}${fraction}`
}

/** Bỏ mọi ký tự không phải số; decimal thì nhận một dấu thập phân (phẩy hoặc chấm cuối cùng) và một chữ số sau dấu */
function parse(text: string, decimal: boolean): string {
  if (!decimal) return text.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
  const sep = currentLocale() === 'vi-VN' ? ',' : '.'
  const at = text.lastIndexOf(sep)
  const whole = (at >= 0 ? text.slice(0, at) : text).replace(/\D/g, '').replace(/^0+(?=\d)/, '')
  if (at < 0) return whole
  return `${whole || '0'}.${text.slice(at + 1).replace(/\D/g, '').slice(0, 1)}`
}

// Ô nhập số tiền, diện tích: hiện dấu phân cách hàng nghìn theo ngôn ngữ, giữ giá trị là chuỗi chữ số để form tự kiểm tra.
export function AmountField({ label, value, onChange, unit, end, error, hint, placeholder, decimal = false, maxLength = 14, id, disabled }: AmountFieldProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const describedBy = [error && `${inputId}-error`, hint && `${inputId}-hint`].filter(Boolean).join(' ') || undefined
  return (
    <div className={error ? `${styles.field} ${styles.invalid}` : styles.field}>
      <label htmlFor={inputId} className={styles.label}>
        {label}
      </label>
      <div className={styles.box}>
        <input
          id={inputId}
          inputMode={decimal ? 'decimal' : 'numeric'}
          autoComplete="off"
          value={display(value, decimal)}
          placeholder={placeholder}
          maxLength={maxLength}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(e) => onChange(parse(e.target.value, decimal))}
        />
        {unit && <span className={own.unit}>{unit}</span>}
        {end}
      </div>
      {hint && !error && (
        <span id={`${inputId}-hint`} className={styles.hint}>
          {hint}
        </span>
      )}
      {error && (
        <span id={`${inputId}-error`} className={styles.error}>
          {error}
        </span>
      )}
    </div>
  )
}
