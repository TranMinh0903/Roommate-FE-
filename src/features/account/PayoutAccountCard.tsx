import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { PayoutAccount } from '@/types/auth'
import { ApiError } from '@/api/client'
import { deletePayoutAccount, getPayoutAccount, savePayoutAccount } from '@/api/users'
import { useUser } from '@/auth/session'
import { useAsync } from '@/hooks/useAsync'
import { BANKS, bankByBin } from '@/lib/banks'
import { PAYOUT } from '@/lib/rules'
import { normalizeAccountNumber, toBankName } from '@/lib/validate'
import { SelectField, TextField } from '@/components/form/Field'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Icon } from '@/components/ui/Icon'
import { toast } from '@/components/ui/toast'
import auth from '@/features/auth/Auth.module.css'
import styles from './Account.module.css'

// Tài khoản nhận tiền (FR-AUTH-07): ngân hàng, số tài khoản, tên chủ tài khoản để sinh mã VietQR.
// Chủ trọ cần có trước khi gửi hóa đơn (BR-58, PAYOUT_ACCOUNT_REQUIRED); Người thuê khai báo nếu muốn nhận tiền chia chung.
// Backend chuẩn hóa số tài khoản (bỏ khoảng trắng, chấm, gạch) và tên (in hoa không dấu); FE hiện trước tên sẽ được lưu.

type Draft = { bankBin: string; accountNumber: string; accountName: string }
type Errors = Partial<Record<keyof Draft, string>>

const NAME_PATTERN = /^[A-Z ]+$/
const NUMBER_PATTERN = new RegExp(`^[0-9]{${PAYOUT.accountNumberMin},${PAYOUT.accountNumberMax}}$`)

export function PayoutAccountCard() {
  const { t } = useTranslation()
  const user = useUser()!
  const landlord = user.role === 'Landlord'
  const loaded = useAsync(() => getPayoutAccount(), [user.id])
  // Kết quả sau khi lưu hoặc gỡ (bọc trong object để phân biệt "đã gỡ" với "chưa thay đổi")
  const [changed, setChanged] = useState<{ account: PayoutAccount | null } | null>(null)
  const account = changed ? changed.account : loaded.data
  const [draft, setDraft] = useState<Draft | null>(null)
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [removeError, setRemoveError] = useState<string | null>(null)

  const sub = landlord ? t('account.payout.subLandlord') : t('account.payout.subTenant')
  const numberRange = { min: PAYOUT.accountNumberMin, max: PAYOUT.accountNumberMax }

  function startEditing() {
    // Thêm mới: điền sẵn tên theo hồ sơ (đa số dùng tài khoản đứng tên mình)
    setDraft(account ? { bankBin: account.bankBin, accountNumber: account.accountNumber, accountName: account.accountName } : { bankBin: '', accountNumber: '', accountName: toBankName(user.fullName) })
    setErrors({})
    setFormError(null)
  }

  function set<K extends keyof Draft>(key: K, v: string) {
    setDraft((d) => (d ? { ...d, [key]: v } : d))
    if (errors[key]) setErrors(({ [key]: _removed, ...rest }) => rest)
  }

  function validate(d: Draft): Errors {
    const found: Errors = {}
    if (!d.bankBin) found.bankBin = t('account.payout.errors.bankRequired')
    if (!NUMBER_PATTERN.test(normalizeAccountNumber(d.accountNumber))) found.accountNumber = t('account.payout.errors.accountNumberInvalid', numberRange)
    const name = toBankName(d.accountName)
    if (!name) found.accountName = t('account.payout.errors.accountNameRequired')
    else if (name.length > PAYOUT.accountNameMax || !NAME_PATTERN.test(name)) found.accountName = t('account.payout.errors.accountNameInvalid', { max: PAYOUT.accountNameMax })
    return found
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft) return
    const found = validate(draft)
    setErrors(found)
    setFormError(null)
    if (Object.keys(found).length) return
    // Ngân hàng không có trong danh sách (tài khoản lưu từ app): giữ nguyên tên ngân hàng đã lưu
    const bankName = bankByBin(draft.bankBin)?.name ?? (account?.bankBin === draft.bankBin ? account.bankName : '')
    setBusy(true)
    try {
      const saved = await savePayoutAccount({
        bankBin: draft.bankBin,
        bankName,
        accountNumber: normalizeAccountNumber(draft.accountNumber),
        accountName: toBankName(draft.accountName),
      })
      setChanged({ account: saved })
      setDraft(null)
      toast(t('account.payout.saved'), { tone: 'success' })
    } catch (error) {
      if (error instanceof ApiError && error.code === 'VALIDATION_FAILED' && Object.keys(error.fieldErrors).length) {
        // Câu theo từng trường của backend là tiếng Anh: hiện dưới đúng ô
        const f = error.fieldErrors
        const server: Errors = {}
        if (f.bankBin || f.bankName) server.bankBin = (f.bankBin ?? f.bankName)[0]
        if (f.accountNumber) server.accountNumber = f.accountNumber[0]
        if (f.accountName) server.accountName = f.accountName[0]
        setErrors(server)
        if (!Object.keys(server).length) setFormError(error.message)
      } else setFormError(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    setBusy(true)
    setRemoveError(null)
    try {
      await deletePayoutAccount()
      setChanged({ account: null })
      setRemoving(false)
      toast(t('account.payout.removed'), { tone: 'success' })
    } catch (error) {
      setRemoveError(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  function closeRemove() {
    setRemoving(false)
    setTimeout(() => setRemoveError(null), 200)
  }

  let body
  if (loaded.error && account === undefined)
    body = (
      <div className={`${auth.note} ${auth.bad}`} role="alert">
        <Icon name="info" size={16} strokeWidth={2.2} />
        {loaded.error.message}{' '}
        <button type="button" className={auth.link} onClick={loaded.reload}>
          {t('common.retry')}
        </button>
      </div>
    )
  else if (account === undefined) body = <p className={styles.muted}>{t('common.loading')}</p>
  else if (draft) {
    const preview = toBankName(draft.accountName)
    const unknownBank = account && !bankByBin(account.bankBin) ? account : null
    body = (
      <form className={auth.form} onSubmit={submit} noValidate>
        {formError && (
          <div className={`${auth.note} ${auth.bad}`} role="alert">
            <Icon name="info" size={16} strokeWidth={2.2} />
            {formError}
          </div>
        )}
        <SelectField label={t('account.payout.bank')} icon="bank" value={draft.bankBin} error={errors.bankBin} onChange={(e) => set('bankBin', e.target.value)} autoFocus>
          <option value="">{t('account.payout.bankPick')}</option>
          {unknownBank && <option value={unknownBank.bankBin}>{unknownBank.bankName}</option>}
          {BANKS.map((b) => (
            <option key={b.bin} value={b.bin}>
              {b.name}
            </option>
          ))}
        </SelectField>
        <TextField
          label={t('account.payout.accountNumber')}
          icon="card"
          inputMode="numeric"
          autoComplete="off"
          placeholder="0123456789"
          maxLength={40}
          value={draft.accountNumber}
          error={errors.accountNumber}
          hint={t('account.payout.accountNumberHint', numberRange)}
          onChange={(e) => set('accountNumber', e.target.value)}
        />
        <TextField
          label={t('account.payout.accountName')}
          icon="user"
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="NGUYEN VAN A"
          maxLength={120}
          value={draft.accountName}
          error={errors.accountName}
          hint={preview && preview !== draft.accountName.trim() ? t('account.payout.accountNameAs', { name: preview }) : t('account.payout.accountNameHint')}
          onChange={(e) => set('accountName', e.target.value)}
        />
        <div className={styles.actions}>
          <Button variant="ghost" onClick={() => setDraft(null)} disabled={busy}>
            {t('account.payout.cancel')}
          </Button>
          <Button type="submit" loading={busy}>
            {busy ? t('common.saving') : t('account.payout.save')}
          </Button>
        </div>
      </form>
    )
  } else if (!account)
    body = (
      <>
        <div className={`${auth.note} ${auth.info}`}>
          <Icon name="info" size={16} strokeWidth={2.2} />
          {landlord ? t('account.payout.emptyLandlord') : t('account.payout.empty')}
        </div>
        <Button variant="outline" iconLeft="plus" className={styles.addBtn} onClick={startEditing}>
          {t('account.payout.add')}
        </Button>
      </>
    )
  else
    body = (
      <>
        <dl className={`${styles.facts} ${styles.payoutBox}`}>
          <div>
            <dt>{t('account.payout.bank')}</dt>
            <dd>{account.bankName}</dd>
          </div>
          <div>
            <dt>{t('account.payout.accountNumber')}</dt>
            <dd className={styles.accountNumber}>{account.accountNumber}</dd>
          </div>
          <div>
            <dt>{t('account.payout.accountName')}</dt>
            <dd>{account.accountName}</dd>
          </div>
        </dl>
        <div className={styles.actions}>
          <Button size="sm" variant="ghost" iconLeft="trash" onClick={() => setRemoving(true)}>
            {t('account.payout.remove')}
          </Button>
          <Button size="sm" variant="outline" onClick={startEditing}>
            {t('account.payout.edit')}
          </Button>
        </div>
      </>
    )

  return (
    <>
      <div className={auth.head}>
        <h2 id="payout-title" className={styles.h2}>
          {t('account.payout.title')}
        </h2>
        <p className={auth.sub}>{sub}</p>
      </div>
      {body}

      <Dialog
        open={removing}
        onClose={closeRemove}
        title={t('account.payout.removeTitle')}
        footer={
          <>
            <Button variant="ghost" onClick={closeRemove}>
              {t('account.payout.keep')}
            </Button>
            <Button variant="danger" onClick={remove} loading={busy}>
              {t('account.payout.removeConfirm')}
            </Button>
          </>
        }
      >
        <p className={styles.dialogText}>{landlord ? t('account.payout.removeLandlord') : t('account.payout.removeTenant')}</p>
        {account && (
          <p className={styles.dialogText}>
            <b>{account.bankName}</b> · {account.accountNumber} · {account.accountName}
          </p>
        )}
        {removeError && (
          <div className={`${auth.note} ${auth.bad}`} role="alert">
            <Icon name="info" size={16} strokeWidth={2.2} />
            {removeError}
          </div>
        )}
      </Dialog>
    </>
  )
}
