import { useId, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react'
import { useTranslation } from 'react-i18next'
import { passwordChecks, PASSWORD_RULES } from '@/lib/validate'
import { Icon, type IconName } from '@/components/ui/Icon'
import styles from './Field.module.css'

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'className'> & {
  label: ReactNode
  icon?: IconName
  /** Câu báo lỗi dưới ô; có lỗi thì viền đỏ và aria-invalid */
  error?: string | null
  hint?: ReactNode
  /** Ghi "(không bắt buộc)" cạnh nhãn */
  optional?: boolean
  /** Phần thêm bên phải ô nhập (nút ẩn hiện mật khẩu) */
  end?: ReactNode
}

// Ô nhập có nhãn, icon, câu báo lỗi (thiết kế DangNhap). Lỗi được đọc cùng ô nhập nhờ aria-describedby.
export function TextField({ label, icon, error, hint, optional, end, id, ...input }: TextFieldProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const { t } = useTranslation()
  const describedBy = [error && `${inputId}-error`, hint && `${inputId}-hint`].filter(Boolean).join(' ') || undefined
  return (
    <div className={error ? `${styles.field} ${styles.invalid}` : styles.field}>
      <label htmlFor={inputId} className={styles.label}>
        {label}
        {optional && <span className={styles.optional}> {t('form.optional')}</span>}
      </label>
      <div className={styles.box}>
        {icon && <Icon name={icon} size={18} className={styles.icon} />}
        <input id={inputId} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...input} />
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

type SelectFieldProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'className'> & {
  label: ReactNode
  icon?: IconName
  error?: string | null
  hint?: ReactNode
  optional?: boolean
  children: ReactNode
}

/** Ô chọn cùng kiểu với TextField (nhãn, icon, câu báo lỗi), dùng trong form (khác FieldSelect của thanh lọc tìm kiếm) */
export function SelectField({ label, icon, error, hint, optional, id, children, ...select }: SelectFieldProps) {
  const autoId = useId()
  const selectId = id ?? autoId
  const { t } = useTranslation()
  const describedBy = [error && `${selectId}-error`, hint && `${selectId}-hint`].filter(Boolean).join(' ') || undefined
  return (
    <div className={error ? `${styles.field} ${styles.invalid}` : styles.field}>
      <label htmlFor={selectId} className={styles.label}>
        {label}
        {optional && <span className={styles.optional}> {t('form.optional')}</span>}
      </label>
      <div className={styles.box}>
        {icon && <Icon name={icon} size={18} className={styles.icon} />}
        <select id={selectId} className={styles.select} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...select}>
          {children}
        </select>
        <Icon name="chevD" size={14} strokeWidth={2.4} className={styles.chev} />
      </div>
      {hint && !error && (
        <span id={`${selectId}-hint`} className={styles.hint}>
          {hint}
        </span>
      )}
      {error && (
        <span id={`${selectId}-error`} className={styles.error}>
          {error}
        </span>
      )}
    </div>
  )
}

type PasswordFieldProps = Omit<TextFieldProps, 'type' | 'end' | 'icon'> & {
  /** Hiện 4 quy tắc mật khẩu (BR-05) bên dưới, đạt thì tick xanh */
  showRules?: boolean
}

export function PasswordField({ showRules, value, ...props }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)
  const { t } = useTranslation()
  const checks = passwordChecks(String(value ?? ''))
  return (
    <>
      <TextField
        {...props}
        value={value}
        type={visible ? 'text' : 'password'}
        icon="lock"
        end={
          <button type="button" className={styles.eye} aria-label={visible ? t('form.hidePassword') : t('form.showPassword')} aria-pressed={visible} onClick={() => setVisible(!visible)}>
            <Icon name={visible ? 'eyeOff' : 'eye'} size={18} />
          </button>
        }
      />
      {showRules && (
        <ul className={styles.rules} aria-label={t('form.passwordRules.label')}>
          {PASSWORD_RULES.map((rule) => (
            <li key={rule} className={checks[rule] ? styles.ok : undefined}>
              <span className={styles.dot} aria-hidden="true">
                <Icon name="check" size={11} strokeWidth={3} />
              </span>
              {t(`form.passwordRules.${rule}`)}
              <span className="sr-only">{checks[rule] ? t('form.passwordRules.met') : t('form.passwordRules.notMet')}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

type OtpFieldProps = {
  label: ReactNode
  value: string
  onChange: (value: string) => void
  error?: string | null
  autoFocus?: boolean
  disabled?: boolean
}

/** 6 ô hiển thị, bên dưới là một ô nhập thật (dán mã, tự điền mã từ email trên điện thoại đều được) */
export function OtpField({ label, value, onChange, error, autoFocus, disabled }: OtpFieldProps) {
  const id = useId()
  const digits = value.padEnd(6).slice(0, 6).split('')
  return (
    <div className={error ? `${styles.field} ${styles.invalid}` : styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <div className={styles.otp}>
        <input
          id={id}
          className={styles.otpInput}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={value}
          autoFocus={autoFocus}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
        />
        {digits.map((ch, i) => (
          <span key={i} className={i === Math.min(value.length, 5) ? `${styles.otpBox} ${styles.otpCurrent}` : styles.otpBox} aria-hidden="true">
            {ch.trim()}
          </span>
        ))}
      </div>
      {error && (
        <span id={`${id}-error`} className={styles.error}>
          {error}
        </span>
      )}
    </div>
  )
}
