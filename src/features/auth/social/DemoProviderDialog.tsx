import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { SocialProvider } from '@/types/auth'
import type { SocialCredential } from '@/auth/socialProviders'
import { customDemoIdentity, DEMO_PROVIDER_ACCOUNTS, mockProviderToken, type MockExternalIdentity } from '@/api/mock/social'
import { collapseSpaces, isEmail } from '@/lib/validate'
import { TextField } from '@/components/form/Field'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Icon } from '@/components/ui/Icon'
import { initial } from './initial'
import { ProviderMark } from './ProviderMark'
import styles from './Social.module.css'

type DemoProviderDialogProps = {
  /** Đang mở cho nhà cung cấp nào; null là đóng */
  provider: SocialProvider | null
  onClose: () => void
  onChoose: (credential: SocialCredential) => void
}

// Chế độ dữ liệu giả: thay cửa sổ chọn tài khoản của Google/Facebook, không gọi mạng. Có sẵn tài khoản cho từng nhánh của backend
// (trùng email tài khoản mẫu → gắn và đăng nhập, tài khoản mới → hỏi vai trò, email chưa xác minh → bị từ chối), Facebook có ô
// bỏ chia sẻ email (→ EXTERNAL_EMAIL_REQUIRED), và ô tự nhập tài khoản khác.
export function DemoProviderDialog({ provider, onClose, onChoose }: DemoProviderDialogProps) {
  const { t } = useTranslation()
  return (
    <Dialog
      open={provider !== null}
      onClose={onClose}
      title={
        provider && (
          <span className={styles.demoTitle}>
            <ProviderMark provider={provider} size={22} />
            {t('auth.social.continueWith', { provider })}
          </span>
        )
      }
      sub={
        provider && (
          <span className={styles.demoSub}>
            <Badge tone="warning">{t('auth.social.demo.badge')}</Badge>
            {t('auth.social.demo.sub', { provider })}
          </span>
        )
      }
    >
      {/* key: mở lại thì về trạng thái ban đầu */}
      {provider && <DemoChooser key={provider} provider={provider} onChoose={onChoose} />}
    </Dialog>
  )
}

function DemoChooser({ provider, onChoose }: { provider: SocialProvider; onChoose: (credential: SocialCredential) => void }) {
  const { t } = useTranslation()
  const [shareEmail, setShareEmail] = useState(true)
  const [other, setOther] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({})

  function choose(identity: MockExternalIdentity) {
    // Facebook: người dùng bỏ quyền email thì Facebook không trả email
    const shared = provider === 'Facebook' && !shareEmail ? { ...identity, email: null, emailVerified: false } : identity
    onChoose({
      provider,
      token: mockProviderToken(shared),
      profile: { name: shared.fullName, email: shared.email, picture: null },
    })
  }

  function submitOther(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // Sự kiện React vẫn đi theo cây component (qua portal) lên form đăng nhập: chặn lại
    event.stopPropagation()
    const found: typeof errors = {}
    if (!collapseSpaces(name)) found.name = t('auth.errors.nameRequired')
    if (!email.trim()) found.email = t('auth.errors.emailRequired')
    else if (!isEmail(email)) found.email = t('auth.errors.emailInvalid')
    setErrors(found)
    if (!Object.keys(found).length) choose(customDemoIdentity(provider, collapseSpaces(name), email))
  }

  return (
    <>
      <p className={styles.consent}>{t('auth.social.demo.consent', { provider })}</p>
      <ul className={styles.accounts}>
        {DEMO_PROVIDER_ACCOUNTS[provider].map((account) => (
          <li key={account.providerUserId}>
            <button type="button" className={styles.account} onClick={() => choose(account)}>
              <span className={styles.avatar} aria-hidden="true">
                {initial(account.fullName)}
              </span>
              <span className={styles.whoText}>
                <span className={styles.whoName}>{account.fullName}</span>
                <span className={styles.whoEmail}>{account.email}</span>
                <span className={styles.accountTag}>{t(`auth.social.demo.kind.${account.kind}`)}</span>
              </span>
            </button>
          </li>
        ))}
        <li>
          {other ? (
            <form className={styles.other} onSubmit={submitOther} noValidate>
              <TextField
                label={t('auth.fields.fullName')}
                icon="user"
                value={name}
                error={errors.name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
              <TextField
                label={t('auth.fields.email')}
                icon="mail"
                type="email"
                placeholder="ten@gmail.com"
                value={email}
                error={errors.email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Button type="submit" variant="outline" iconRight="arrow">
                {t('common.continue')}
              </Button>
            </form>
          ) : (
            <button type="button" className={styles.account} onClick={() => setOther(true)}>
              <span className={styles.avatar} aria-hidden="true">
                <Icon name="user" size={18} strokeWidth={2.2} />
              </span>
              <span className={styles.whoName}>{t('auth.social.demo.other')}</span>
            </button>
          )}
        </li>
      </ul>
      {provider === 'Facebook' && (
        <label className={styles.shareEmail}>
          <input type="checkbox" checked={shareEmail} onChange={(e) => setShareEmail(e.target.checked)} />
          {t('auth.social.demo.shareEmail')}
        </label>
      )}
      <p className={styles.demoNote}>{t('auth.social.demo.note')}</p>
    </>
  )
}
