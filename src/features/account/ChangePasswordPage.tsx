import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { changePassword } from '@/api/auth'
import { ApiError } from '@/api/client'
import { startSession, useUser } from '@/auth/session'
import { formatPhone, isStrongPassword } from '@/lib/validate'
import { PasswordField } from '@/components/form/Field'
import { PageShell } from '@/components/layout/PageShell'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { AccountNav } from './AccountNav'
import auth from '@/features/auth/Auth.module.css'
import styles from './Account.module.css'

// Đổi mật khẩu (FR-AUTH-04). Backend trả cặp token mới cho thiết bị này và đăng xuất các thiết bị khác.
export default function ChangePasswordPage() {
  const { t } = useTranslation()
  const user = useUser()!
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<{ current?: string; next?: string; confirm?: string }>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  const title = t('account.title')
  useEffect(() => {
    document.title = `${title} · RoomMate`
  }, [title])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const found: typeof errors = {}
    if (!current) found.current = t('auth.errors.passwordRequired')
    if (!isStrongPassword(next)) found.next = t('auth.errors.passwordWeak')
    else if (next === current) found.next = t('errors.code.PASSWORD_UNCHANGED')
    if (confirm !== next) found.confirm = t('auth.errors.confirmMismatch')
    setErrors(found)
    setFormError(null)
    setDone(false)
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      startSession(await changePassword(current, next))
      setDone(true)
      setCurrent('')
      setNext('')
      setConfirm('')
    } catch (error) {
      if (error instanceof ApiError && error.code === 'CURRENT_PASSWORD_INCORRECT') setErrors({ current: error.message })
      else if (error instanceof ApiError && error.code === 'PASSWORD_UNCHANGED') setErrors({ next: error.message })
      else setFormError(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageShell>
      <div className={`container ${styles.page}`}>
        <AccountNav />
        <h1 className={styles.title}>{title}</h1>
        <div className={styles.grid}>
          <section className={`glass ${styles.card}`} aria-labelledby="profile-title">
            <h2 id="profile-title" className={styles.h2}>
              {t('account.profile')}
            </h2>
            <dl className={styles.facts}>
              <div>
                <dt>{t('auth.fields.fullName')}</dt>
                <dd>{user.fullName}</dd>
              </div>
              <div>
                <dt>{t('auth.fields.email')}</dt>
                <dd>{user.email}</dd>
              </div>
              <div>
                <dt>{t('auth.fields.phone')}</dt>
                <dd>{user.phone ? formatPhone(user.phone) : t('account.noPhone')}</dd>
              </div>
              <div>
                <dt>{t('account.role')}</dt>
                <dd>{t(`labels.role.${user.role}`)}</dd>
              </div>
            </dl>
            <p className={styles.muted}>{t('account.profileSoon')}</p>
          </section>

          <section className={`glass ${styles.card}`} aria-labelledby="password-title">
            <form className={auth.form} onSubmit={submit} noValidate>
              <div className={auth.head}>
                <h2 id="password-title" className={styles.h2}>
                  {t('account.changePassword')}
                </h2>
                <p className={auth.sub}>{t('account.changePasswordSub')}</p>
              </div>
              {done && (
                <div className={`${auth.note} ${auth.ok}`} role="status">
                  <Icon name="check" size={16} strokeWidth={2.2} />
                  {t('account.changed')}
                </div>
              )}
              {formError && (
                <div className={`${auth.note} ${auth.bad}`} role="alert">
                  <Icon name="info" size={16} strokeWidth={2.2} />
                  {formError}
                </div>
              )}
              <PasswordField label={t('account.currentPassword')} autoComplete="current-password" value={current} error={errors.current} onChange={(e) => setCurrent(e.target.value)} />
              <PasswordField label={t('auth.fields.newPassword')} autoComplete="new-password" value={next} error={errors.next} onChange={(e) => setNext(e.target.value)} showRules />
              <PasswordField label={t('account.confirmPassword')} autoComplete="new-password" value={confirm} error={errors.confirm} onChange={(e) => setConfirm(e.target.value)} />
              <Button type="submit" size="lg" className={auth.big} loading={busy}>
                {busy ? t('common.saving') : t('account.save')}
              </Button>
            </form>
          </section>
        </div>
      </div>
    </PageShell>
  )
}
