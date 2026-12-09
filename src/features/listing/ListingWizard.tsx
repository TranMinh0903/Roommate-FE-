import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { LandlordProperty, LandlordRoom } from '@/types/listing'
import type { Amenity } from '@/types/room'
import { ApiError } from '@/api/client'
import { createProperty, createRoom, updateRoom } from '@/api/listings'
import { useUser } from '@/auth/session'
import { paths } from '@/routes'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { toast } from '@/components/ui/toast'
import { useAppNavigate } from '@/components/nav/useAppNavigate'
import { currentLocale } from '@/i18n'
import { dayMonth } from '@/lib/format'
import { approvalLabel } from '@/lib/labels'
import { draftToInput, emptyPropertyDraft, serverPropertyErrors, validatePropertyDraft, type PropertyErrors } from '@/features/properties/propertyDraft'
import { APPROVAL_TONE, fullAddress } from '@/features/properties/roomInfo'
import { CHECK_STEP, checklist, type CheckKey } from './checklist'
import { removeDraft, saveDraft, type ListingDraft, type WizardStep } from './drafts'
import { ListingPreview } from './ListingPreview'
import {
  draftToRoomInput,
  FIELD_STEP,
  nextRoomDraft,
  photoErrors,
  roomInfoErrors,
  serverRoomErrors,
  takenRoomCodes,
  type RoomDraft,
  type RoomErrors,
  type RoomField,
} from './roomDraft'
import { StepPhotos } from './StepPhotos'
import { StepProperty } from './StepProperty'
import { StepReview } from './StepReview'
import { StepRoom } from './StepRoom'
import styles from './ListingPage.module.css'

export type WizardState = Pick<ListingDraft, 'propertyId' | 'newProperty' | 'room' | 'step' | 'seen' | 'copiedFrom'>

const STEPS: WizardStep[] = [1, 2, 3, 4]
/** Tự lưu bản nháp sau khi ngừng gõ chừng này mili giây */
const AUTOSAVE_MS = 600

type Done = { room: LandlordRoom; kind: 'created' | 'resubmitted' | 'review' | 'saved' }

type ListingWizardProps = {
  /** Mã bản nháp (đăng mới); null khi sửa tin đã gửi */
  draftId: string | null
  initial: WizardState
  /** Lúc tạo và lúc tự lưu gần nhất của bản nháp đang mở (null: bản nháp mới, chưa lưu) */
  createdAt: string | null
  savedAt: string | null
  /** Tin đang sửa */
  original: LandlordRoom | null
  properties: LandlordProperty[]
  /** Phòng của chủ trọ (để báo trùng mã phòng trong dãy ngay ở bước 2, BR-12); chưa tải xong thì là [] và backend vẫn chặn */
  rooms: LandlordRoom[]
  amenities: Amenity[] | undefined
  onPropertyCreated: (property: LandlordProperty) => void
  /** Vừa tạo hoặc sửa xong một phòng: tải lại danh sách phòng để lần đăng tiếp theo biết mã mới */
  onRoomSaved: () => void
}

const time = (iso: string) => new Date(iso).toLocaleTimeString(currentLocale(), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
/** Lưu trong hôm nay (theo giờ máy): chỉ ghi giờ; ngày khác thì ghi cả ngày */
const isToday = (iso: string) => new Date(iso).toDateString() === new Date().toDateString()

// Bốn bước Đăng phòng (thiết kế DangTin): Dãy trọ, Thông tin phòng, Ảnh và mô tả, Xem lại gửi duyệt; cột phải xem trước và
// danh sách điều kiện. Đăng mới thì tự lưu bản nháp vào trình duyệt (drafts.ts); sửa tin đã gửi thì không lưu nháp, Lưu là gửi PUT.
export function ListingWizard({
  draftId,
  initial,
  createdAt,
  savedAt: initialSavedAt,
  original,
  properties,
  rooms,
  amenities,
  onPropertyCreated,
  onRoomSaved,
}: ListingWizardProps) {
  const { t } = useTranslation()
  const user = useUser()!
  const navigate = useAppNavigate()
  const [, setParams] = useSearchParams()
  const [state, setState] = useState<WizardState>(initial)
  const [touched, setTouched] = useState(false)
  const [savedAt, setSavedAt] = useState<string | null>(initialSavedAt)
  const [saveFailed, setSaveFailed] = useState(false)
  const [attempted, setAttempted] = useState<Record<number, boolean>>(original ? { 1: true, 2: true, 3: true } : {})
  const [serverRoom, setServerRoom] = useState<RoomErrors>({})
  const [serverProperty, setServerProperty] = useState<PropertyErrors>({})
  const [uploading, setUploading] = useState(0)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [done, setDone] = useState<Done | null>(null)
  const top = useRef<HTMLElement>(null)
  const [created] = useState(() => createdAt ?? new Date().toISOString())

  const editing = original !== null
  const property = properties.find((p) => p.id === state.propertyId) ?? null
  const { room, step, seen } = state

  // ---- Tự lưu bản nháp (chỉ đăng mới, sau khi chủ trọ đã sửa gì đó) ----
  const persist = useCallback(
    (s: WizardState): boolean => {
      if (!draftId) return false
      const at = new Date().toISOString()
      const ok = saveDraft(user.id, { id: draftId, ...s, createdAt: created, savedAt: at })
      setSaveFailed(!ok)
      if (ok) {
        setSavedAt(at)
        // Lần lưu đầu: ghi mã bản nháp lên URL để tải lại trang vẫn mở đúng bản nháp
        setParams(
          (prev) => {
            if (prev.get('nhap') === draftId) return prev
            const p = new URLSearchParams()
            p.set('nhap', draftId)
            return p
          },
          { replace: true },
        )
      }
      return ok
    },
    [draftId, user.id, setParams, created],
  )

  useEffect(() => {
    if (!draftId || !touched || done) return
    const timer = window.setTimeout(() => persist(state), AUTOSAVE_MS)
    return () => window.clearTimeout(timer)
  }, [state, touched, draftId, done, persist])

  function update(next: Partial<WizardState>) {
    setState((s) => ({ ...s, ...next }))
    setTouched(true)
    setFormError(null)
  }

  const changeRoom = useCallback((change: (r: RoomDraft) => RoomDraft) => {
    setState((s) => ({ ...s, room: change(s.room) }))
    setTouched(true)
    setFormError(null)
  }, [])

  function setRoom(next: RoomDraft) {
    // Sửa ô nào thì bỏ lỗi backend của ô đó
    const cleared = Object.fromEntries(Object.entries(serverRoom).filter(([k]) => next[k as keyof RoomDraft] === room[k as keyof RoomDraft])) as RoomErrors
    if (Object.keys(cleared).length !== Object.keys(serverRoom).length) setServerRoom(cleared)
    changeRoom(() => next)
  }

  // ---- Lỗi theo bước ----
  const propertyErrors: PropertyErrors = state.newProperty ? { ...(attempted[1] ? validatePropertyDraft(state.newProperty, t) : {}), ...serverProperty } : {}
  const infoErrors = roomInfoErrors(room, !editing, t, takenRoomCodes(rooms, state.propertyId, original?.id ?? null))
  const mediaErrors = photoErrors(room, t)
  const roomErrors: RoomErrors = { ...(attempted[2] ? infoErrors : {}), ...(attempted[3] ? mediaErrors : {}), ...serverRoom }
  const stepOk = (k: WizardStep) =>
    k === 1
      ? state.propertyId !== null || (state.newProperty !== null && !Object.keys(validatePropertyDraft(state.newProperty, t)).length)
      : k === 2
        ? !Object.keys(infoErrors).length
        : k === 3
          ? !Object.keys(mediaErrors).length
          : true
  const checks = checklist(state, t)
  const failed = checks.filter((c) => !c.ok).length

  function go(k: WizardStep) {
    setState((s) => ({ ...s, step: k, seen: Math.max(s.seen, k) as WizardStep }))
    setFormError(null)
    top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function next() {
    setFormError(null)
    if (!stepOk(step)) {
      setAttempted((a) => ({ ...a, [step]: true }))
      setFormError(t('listing.fixStep'))
      return
    }
    if (step === 3 && uploading) {
      setFormError(t('listing.waitUploads'))
      return
    }
    // Bước 1 với dãy mới: tạo dãy trên server trước (phòng cần mã dãy; AI viết mô tả cũng cần)
    if (step === 1 && state.newProperty && !editing) {
      setBusy(true)
      try {
        const made = await createProperty(draftToInput(state.newProperty))
        onPropertyCreated(made)
        setServerProperty({})
        setState((s) => ({ ...s, propertyId: made.id, newProperty: null, step: 2, seen: Math.max(s.seen, 2) as WizardStep }))
        setTouched(true)
        toast(t('listing.propertyCreated', { name: made.name }), { tone: 'success' })
      } catch (error) {
        if (error instanceof ApiError && error.code === 'VALIDATION_FAILED' && Object.keys(error.fieldErrors).length) {
          setServerProperty(serverPropertyErrors(error.fieldErrors, t))
          setFormError(t('listing.fixStep'))
        } else setFormError(error instanceof Error ? error.message : String(error))
      } finally {
        setBusy(false)
      }
      return
    }
    go((step + 1) as WizardStep)
  }

  function saveNow() {
    if (persist(state)) toast(t('listing.draftSaved', { code: room.roomCode.trim() || t('listing.thisRoom') }), { tone: 'success' })
    else toast(t('listing.draftFailed'), { tone: 'error' })
  }

  async function submit() {
    setFormError(null)
    if (uploading) {
      setFormError(t('listing.waitUploads'))
      return
    }
    if (failed || !state.propertyId) {
      setAttempted({ 1: true, 2: true, 3: true })
      return
    }
    setBusy(true)
    try {
      if (original) {
        const saved = await updateRoom(original.id, draftToRoomInput(room, false))
        const kind: Done['kind'] =
          original.approvalStatus === 'Rejected' ? 'resubmitted' : original.approvalStatus === 'Approved' && saved.approvalStatus === 'PendingReview' ? 'review' : 'saved'
        setDone({ room: saved, kind })
      } else {
        const saved = await createRoom(state.propertyId, draftToRoomInput(room, true))
        if (draftId) removeDraft(user.id, draftId)
        setDone({ room: saved, kind: 'created' })
      }
      onRoomSaved()
      top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } catch (error) {
      // ROOM_CODE_TAKEN (409): dãy đã có phòng khác dùng mã này, lỗi nằm ở ô Mã phòng như các lỗi theo trường khác
      if (error instanceof ApiError && (error.code === 'VALIDATION_FAILED' || error.code === 'ROOM_CODE_TAKEN') && Object.keys(error.fieldErrors).length) {
        const mapped = serverRoomErrors(error.fieldErrors, room, t)
        setServerRoom(mapped)
        const first = (Object.keys(mapped) as RoomField[]).map((f) => FIELD_STEP[f]).sort()[0]
        if (first) go(first)
        setFormError(t('listing.fixStep'))
      } else if (error instanceof ApiError && error.code === 'PROPERTY_NOT_FOUND') {
        setState((s) => ({ ...s, propertyId: null, newProperty: emptyPropertyDraft(), step: 1 }))
        setFormError(error.message)
      } else setFormError(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  /** Đăng thêm phòng giống phòng vừa gửi: bản nháp mới cùng dãy, giữ giá, diện tích, tiện ích */
  function again() {
    const id = crypto.randomUUID()
    const at = new Date().toISOString()
    const draft: ListingDraft = { id, propertyId: state.propertyId, newProperty: null, room: nextRoomDraft(room), step: 2, seen: 4, copiedFrom: null, createdAt: at, savedAt: at }
    saveDraft(user.id, draft)
    toast(t('listing.done.againToast'))
    navigate(`${paths.host.newListing}?nhap=${id}`, { replace: true })
  }

  function openCheck(key: CheckKey) {
    const target = CHECK_STEP[key]
    if (target <= seen) go(target)
  }

  const code = room.roomCode.trim()
  const heading = editing
    ? t('listing.headingEdit', { name: code || original.title })
    : code
      ? t('listing.heading', { code })
      : t('listing.headingNew')
  const address = property ? fullAddress(property) : state.newProperty?.addressLine || null

  if (done) {
    const doneCode = done.room.roomCode || done.room.title
    return (
      <section ref={top} className={`glass ${styles.form} ${styles.doneCard}`} aria-labelledby="listing-done">
          <div className={styles.done}>
            <span className={styles.doneIcon}>
              <Icon name="check" size={30} strokeWidth={2.6} />
            </span>
            <h1 id="listing-done">{t(`listing.done.${done.kind}.title`, { code: doneCode })}</h1>
            <p>{t(`listing.done.${done.kind}.text`)}</p>
            <div className={styles.doneActions}>
              <Button to={paths.host.building(done.room.propertyId)}>{t('listing.done.back')}</Button>
              {done.kind === 'created' && (
                <Button variant="outline" onClick={again}>
                  {t('listing.done.again')}
                </Button>
              )}
            </div>
            {done.kind === 'created' && <p className={styles.help}>{t('listing.done.againHelp')}</p>}
          </div>
      </section>
    )
  }

  return (
    <div className={styles.grid}>
      <section ref={top} className={`glass ${styles.form}`} aria-labelledby="listing-title">
        <header className={styles.head}>
          <div className={styles.headRow}>
            <h1 id="listing-title" className={styles.title}>
              {heading}
            </h1>
            {editing ? (
              <Badge tone={APPROVAL_TONE[original.approvalStatus]}>{approvalLabel(original.approvalStatus)}</Badge>
            ) : (
              <span className={saveFailed ? styles.savedFail : styles.saved} role="status">
                {saveFailed
                  ? t('listing.saveFailed')
                  : savedAt
                    ? isToday(savedAt)
                      ? t('listing.savedAt', { time: time(savedAt) })
                      : t('listing.savedAtDay', { time: time(savedAt), date: dayMonth(new Date(savedAt)) })
                    : t('listing.savedLocal')}
              </span>
            )}
          </div>
          <ol className={styles.steps} aria-label={t('listing.steps.label')}>
            {STEPS.map((k) => {
              const now = k === step
              const complete = !now && k < seen && stepOk(k)
              return (
                <li key={k}>
                  <button
                    type="button"
                    className={[styles.step, now && styles.stepNow, complete && styles.stepDone].filter(Boolean).join(' ')}
                    aria-current={now ? 'step' : undefined}
                    disabled={k > seen || busy}
                    onClick={() => go(k)}
                  >
                    <span className={styles.stepNo}>{complete ? <Icon name="check" size={13} strokeWidth={3} /> : k}</span>
                    <span className={styles.stepLabel}>{t(`listing.steps.s${k}`)}</span>
                  </button>
                </li>
              )
            })}
          </ol>
        </header>

        <div className={styles.body}>
          {state.copiedFrom && step === 2 && <p className={styles.infoBox}>{t('listing.copied', { code: state.copiedFrom })}</p>}
          {step === 1 && (
            <StepProperty
              properties={properties}
              propertyId={state.propertyId}
              newProperty={state.newProperty}
              errors={propertyErrors}
              locked={editing}
              onPick={(id) => {
                setServerProperty({})
                update(id ? { propertyId: id, newProperty: null } : { propertyId: null, newProperty: state.newProperty ?? emptyPropertyDraft() })
              }}
              onNewProperty={(p) => update({ newProperty: p })}
            />
          )}
          {step === 2 && (
            <StepRoom
              room={room}
              errors={roomErrors}
              amenities={amenities}
              editing={editing}
              currentStatus={original ? t(`labels.roomStatus.${original.status}`) : undefined}
              onChange={setRoom}
            />
          )}
          {step === 3 && <StepPhotos room={room} errors={roomErrors} propertyId={state.propertyId} onChange={changeRoom} onUploading={setUploading} />}
          {step === 4 && (
            <StepReview
              room={room}
              property={property}
              newProperty={state.newProperty}
              amenities={amenities}
              original={original}
              failed={failed}
              onEdit={go}
            />
          )}
        </div>

        <footer className={styles.footer}>
          {formError && (
            <p className={styles.formError} role="alert">
              {formError}
            </p>
          )}
          <div className={styles.footerRow}>
            {step > 1 && (
              <Button variant="outline" iconLeft="back" onClick={() => go((step - 1) as WizardStep)} disabled={busy}>
                {t('listing.back')}
              </Button>
            )}
            <span className={styles.spacer} />
            {!editing && (
              <Button variant="outline" onClick={saveNow} disabled={busy}>
                {t('listing.saveDraft')}
              </Button>
            )}
            {step < 4 ? (
              <Button iconRight="arrow" loading={busy} onClick={next}>
                {t('listing.next')}
              </Button>
            ) : (
              <Button loading={busy} disabled={failed > 0 || uploading > 0} onClick={submit}>
                {editing ? (original.approvalStatus === 'Approved' || original.approvalStatus === 'PendingReview' ? t('listing.saveChanges') : t('listing.resubmit')) : t('listing.submit')}
              </Button>
            )}
          </div>
        </footer>
      </section>

      <ListingPreview room={room} address={address} amenities={amenities} checks={checks} onCheck={openCheck} />
    </div>
  )
}
