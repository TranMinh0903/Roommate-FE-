import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { paths } from '@/routes'
import { ApiError } from '@/api/client'
import { deleteAccount } from '@/api/users'
import { endDeletedSession, useUser } from '@/auth/session'
import { DELETED_ACCOUNT_REUSE_HOURS } from '@/lib/rules'
import { PasswordField } from '@/components/form/Field'
import { Link } from '@/components/nav/AppLink'
import { useAppNavigate } from '@/components/nav/useAppNavigate'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Icon } from '@/components/ui/Icon'
import { toast } from '@/components/ui/toast'
import auth from '@/features/auth/Auth.module.css'
import styles from './Account.module.css'

// Xóa tài khoản (FR-AUTH-09, BR-08, NFR-08): nhập lại mật khẩu để xác nhận. Backend xóa mềm (hồ sơ ẩn, tên thành
// "Deleted user", hóa đơn và chi tiêu giữ lại), thu hồi mọi phiên và chặn đăng ký lại email, số điện thoại trong 24 giờ.
// Không xóa được khi đang thuộc lượt thuê còn hoạt động (ACTIVE_TENANCY) hoặc còn số dư chia tiền (OUTSTANDING_BALANCE).
// Tài khoản tạo bằng Google/Facebook chưa có mật khẩu: đặt mật khẩu qua Quên mật khẩu trước.

const BLOCKED = new Set(['ACTIVE_TENANCY', 'OUTSTANDING_BALANCE'])

export function DeleteAccountSection() {
  const { t } = useTranslation()
  const user = useUser()!
  const navigate = useAppNavigate()
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const hours = { hours: DELETED_ACCOUNT_REUSE_HOURS }
  // Đã xóa xong: phiên chỉ được xóa khi trang này đã rời khỏi màn hình. Xóa ngay thì RequireAuth của trang Tài khoản
  // thấy chưa đăng nhập và chuyển sang /dang-nhap trước khi kịp về trang chủ.
  const deleted = useRef(false)
  useEffect(
    () => () => {
      if (deleted.current) endDeletedSession()
    },
    [],
  )

  function close() {
    if (busy) return
    setOpen(false)
    setTimeout(() => {
      setPassword('')
      setPasswordError(null)
      setFormError(null)
    }, 200)
  }

  async function submit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault()
    setFormError(null)
    if (!password) {
      setPasswordError(t('auth.errors.passwordRequired'))
      return
    }
    setPasswordError(null)
    setBusy(true)
    try {
      await deleteAccount(password)
      // Backend đã thu hồi mọi phiên: về trang chủ, phiên trên trình duyệt được xóa khi trang này đóng (effect ở trên)
      deleted.current = true
      setOpen(false)
      toast(t('account.delete.done'), { tone: 'success', ms: 6000 })
      navigate(paths.home, { replace: true })
    } catch (error) {
      setBusy(false)
      if (!(error instanceof ApiError)) setFormError(String(error))
      else if (error.code === 'PASSWORD_INCORRECT' || error.fieldErrors.password) setPasswordError(error.fieldErrors.password?.[0] ?? error.message)
      else if (BLOCKED.has(error.code)) setFormError(t(`account.delete.blocked.${error.code as 'ACTIVE_TENANCY' | 'OUTSTANDING_BALANCE'}`))
      else setFormError(error.message)
    }
  }

  const effects = [
    'hidden',
    'kept',
    user.role === 'Landlord' ? 'listings' : user.role === 'Tenant' ? 'roommate' : null,
    'signedOut',
    'reuse',
  ] as const

  return (
    <section className={`glass ${styles.card} ${styles.dangerZone}`} aria-labelledby="delete-title">
      <div className={styles.dangerRow}>
        <div className={auth.head}>
          <h2 id="delete-title" className={`${styles.h2} ${styles.dangerTitle}`}>
            {t('account.delete.title')}
          </h2>
          <p className={auth.sub}>{t('account.delete.sub', hours)}</p>
        </div>
        <Button variant="outline" iconLeft="trash" className={styles.dangerBtn} onClick={() => setOpen(true)}>
          {t('account.delete.open')}
        </Button>
      </div>

      <Dialog
        open={open}
        onClose={close}
        title={t('account.delete.dialogTitle')}
        sub={t('account.delete.dialogSub')}
        footer={
          <>
            <Button variant="ghost" onClick={close} disabled={busy}>
              {t('account.delete.keep')}
            </Button>
            <Button type="submit" form="delete-account-form" variant="danger" loading={busy}>
              {busy ? t('account.delete.deleting') : t('account.delete.confirm')}
            </Button>
          </>
        }
      >
        <form id="delete-account-form" className={auth.form} onSubmit={submit} noValidate>
          <div>
            <p className={styles.dialogText}>{t('account.delete.whatHappens')}</p>
            <ul className={styles.effects}>
              {effects.filter(Boolean).map((key) => (
                <li key={key}>{t(`account.delete.effects.${key!}`, hours)}</li>
              ))}
            </ul>
          </div>
          <div className={`${auth.note} ${auth.info}`}>
            <Icon name="info" size={16} strokeWidth={2.2} />
            {t('account.delete.blockedNote')}
          </div>
          {formError && (
            <div className={`${auth.note} ${auth.bad}`} role="alert">
              <Icon name="info" size={16} strokeWidth={2.2} />
              {formError}
            </div>
          )}
          <PasswordField
            label={t('account.delete.password')}
            autoComplete="current-password"
            value={password}
            error={passwordError}
            onChange={(e) => {
              setPassword(e.target.value)
              setPasswordError(null)
            }}
            hint={
              <>
                {t('account.delete.noPassword')}{' '}
                <Link to={paths.forgotPassword} className={auth.link}>
                  {t('account.delete.setPassword')}
                </Link>
              </>
            }
            autoFocus
          />
        </form>
      </Dialog>
    </section>
  )
}
