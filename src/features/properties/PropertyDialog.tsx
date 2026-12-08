import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { LandlordProperty } from '@/types/listing'
import { ApiError } from '@/api/client'
import { createProperty, deleteProperty, updateProperty } from '@/api/listings'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { PropertyForm } from './PropertyForm'
import { addressChanged, draftToInput, emptyPropertyDraft, propertyToDraft, serverPropertyErrors, validatePropertyDraft, type PropertyDraft, type PropertyErrors } from './propertyDraft'
import styles from './PropertiesPage.module.css'

type PropertyDialogProps = {
  /** null: đóng; 'new': thêm dãy; còn lại: sửa dãy đó */
  target: LandlordProperty | 'new' | null
  /** Số phòng Đã duyệt của dãy đang sửa (cảnh báo BR-11 khi đổi địa chỉ) */
  approvedCount: number
  onClose: () => void
  onSaved: (property: LandlordProperty, created: boolean) => void
  onDeleted: (property: LandlordProperty) => void
}

// Hộp thoại thêm, sửa, xóa dãy trọ (FR-LIST-01). Mở bằng `key` khác nhau cho mỗi dãy để form bắt đầu lại từ dữ liệu của dãy đó.
export function PropertyDialog({ target, approvedCount, onClose, onSaved, onDeleted }: PropertyDialogProps) {
  const { t } = useTranslation()
  const editing = target && target !== 'new' ? target : null
  const [draft, setDraft] = useState<PropertyDraft>(() => (editing ? propertyToDraft(editing) : emptyPropertyDraft()))
  const [errors, setErrors] = useState<PropertyErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  function change(next: PropertyDraft) {
    setDraft(next)
    // Sửa ô nào thì bỏ lỗi của ô đó
    if (Object.keys(errors).length) {
      const left = validatePropertyDraft(next, t)
      setErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => k in left)) as PropertyErrors)
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const found = validatePropertyDraft(draft, t)
    setErrors(found)
    setFormError(null)
    if (Object.keys(found).length) {
      setFormError(t('properties.form.fixErrors'))
      return
    }
    setBusy(true)
    try {
      const saved = editing ? await updateProperty(editing.id, draftToInput(draft)) : await createProperty(draftToInput(draft))
      onSaved(saved, !editing)
    } catch (error) {
      if (error instanceof ApiError && error.code === 'VALIDATION_FAILED' && Object.keys(error.fieldErrors).length) {
        setErrors(serverPropertyErrors(error.fieldErrors, t))
        setFormError(t('properties.form.fixErrors'))
      } else setFormError(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!editing) return
    setBusy(true)
    setFormError(null)
    try {
      await deleteProperty(editing.id)
      onDeleted(editing)
    } catch (error) {
      setFormError(
        error instanceof ApiError && error.code === 'ACTIVE_TENANCY' ? t('properties.delete.blocked') : error instanceof Error ? error.message : String(error),
      )
    } finally {
      setBusy(false)
    }
  }

  function leaveConfirm() {
    setConfirmDelete(false)
    setFormError(null)
  }

  const resubmit = editing && approvedCount > 0 && addressChanged(draft, editing)

  if (confirmDelete && editing)
    return (
      <Dialog
        open
        onClose={() => !busy && leaveConfirm()}
        title={t('properties.delete.title', { name: editing.name })}
        footer={
          <>
            <Button variant="outline" onClick={leaveConfirm} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" iconLeft="trash" loading={busy} onClick={remove}>
              {t('properties.delete.confirm')}
            </Button>
          </>
        }
      >
        <p className={styles.dialogText}>{t('properties.delete.text', { count: editing.roomCount })}</p>
        {formError && (
          <p className={styles.formError} role="alert">
            {formError}
          </p>
        )}
      </Dialog>
    )

  return (
    <Dialog
      open={target !== null}
      onClose={() => !busy && onClose()}
      size="lg"
      title={editing ? t('properties.form.editTitle', { name: editing.name }) : t('properties.form.newTitle')}
      sub={t('properties.form.sub')}
      footer={
        <div className={styles.dialogFoot}>
          {editing && (
            <Button variant="ghost" iconLeft="trash" className={styles.deleteBtn} onClick={() => setConfirmDelete(true)} disabled={busy}>
              {t('properties.delete.open')}
            </Button>
          )}
          <span className={styles.spacer} />
          <Button variant="outline" onClick={onClose} disabled={busy}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="property-form" loading={busy}>
            {editing ? t('properties.form.save') : t('properties.form.create')}
          </Button>
        </div>
      }
    >
      <form id="property-form" noValidate onSubmit={submit} className={styles.dialogForm}>
        <PropertyForm
          value={draft}
          onChange={change}
          errors={errors}
          retiredWard={editing?.wardIsRetired ? { id: editing.wardId, name: editing.wardName } : null}
        />
        {resubmit && (
          <p className={styles.warnBox} role="status">
            {t('properties.form.resubmitWarning', { count: approvedCount })}
          </p>
        )}
        {formError && (
          <p className={styles.formError} role="alert">
            {formError}
          </p>
        )}
      </form>
    </Dialog>
  )
}
