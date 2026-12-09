import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { LandlordProperty } from '@/types/listing'
import { getAmenities } from '@/api/catalog'
import { getMyRoom, getMyRooms, getProperties } from '@/api/listings'
import { useUser } from '@/auth/session'
import { useAsync } from '@/hooks/useAsync'
import { paths } from '@/routes'
import { PageShell } from '@/components/layout/PageShell'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { AccountNav } from '@/features/account/AccountNav'
import { emptyPropertyDraft } from '@/features/properties/propertyDraft'
import { getDraft } from './drafts'
import { ListingWizard, type WizardState } from './ListingWizard'
import { emptyRoomDraft, roomToDraft } from './roomDraft'
import styles from './ListingPage.module.css'

// Đăng phòng (FR-LIST-02, FR-LIST-03; thiết kế DangTin). Ba cách mở (tham số trên URL):
//   ?day=<mã dãy>   đăng phòng mới vào dãy đã chọn (nút Thêm phòng ở Dãy trọ của tôi); không có thì chọn dãy đầu tiên
//   ?nhap=<mã nháp> tiếp tục bản nháp đang soạn (lưu ở trình duyệt, drafts.ts)
//   ?phong=<mã phòng> sửa tin đã gửi (Sửa, Sửa và gửi lại): tải GET /api/landlord/rooms/{id}, lưu bằng PUT
// Trang này chỉ tải dữ liệu và chọn bản cần mở; ListingWizard làm phần còn lại.

export default function ListingPage() {
  const { t } = useTranslation()
  const user = useUser()!
  const [params] = useSearchParams()
  const roomId = params.get('phong')
  const draftParam = params.get('nhap')
  const preferred = params.get('day')
  // Bản nháp mới có mã ngay từ đầu; lần tự lưu đầu tiên ghi mã này lên URL (?nhap=) nên trang không phải dựng lại
  const [freshId] = useState(() => crypto.randomUUID())
  const draftId = draftParam ?? freshId

  const properties = useAsync(() => getProperties(), [user.id], 'landlordProperties')
  const amenities = useAsync(() => getAmenities(), [], 'amenities')
  const room = useAsync(() => (roomId ? getMyRoom(roomId) : Promise.resolve(null)), [roomId])
  // Phòng đã có (BR-12: báo trùng mã phòng trong dãy ngay ở bước 2); không chờ tải xong mới mở trình đăng phòng
  const rooms = useAsync(() => getMyRooms(), [user.id], 'landlordRooms')
  // Dãy vừa tạo ở bước 1: thêm vào danh sách ngay, không chờ tải lại
  const [added, setAdded] = useState<LandlordProperty[]>([])
  const allProperties = [...added.filter((a) => !properties.data?.some((p) => p.id === a.id)), ...(properties.data ?? [])]

  const title = t('listing.pageTitle')
  useEffect(() => {
    document.title = `${title} · RoomMate`
  }, [title])

  // Bản nháp đọc một lần cho mỗi mã trên URL: gửi duyệt xong bản nháp bị xóa nhưng trang vẫn giữ màn "Đã gửi duyệt"
  const [opened, setOpened] = useState(() => ({ id: draftParam, draft: draftParam ? getDraft(user.id, draftParam) : null }))
  if (opened.id !== draftParam) setOpened({ id: draftParam, draft: draftParam ? getDraft(user.id, draftParam) : null })
  const stored = !roomId ? opened.draft : null
  const error = properties.error ?? room.error

  let content
  if (error)
    content = (
      <div className={`glass ${styles.state}`} role="alert">
        <strong>{error.message}</strong>
        <Button variant="outline" size="sm" to={paths.host.buildings}>
          {t('listing.backToBuildings')}
        </Button>
      </div>
    )
  else if (!properties.data || (roomId && !room.data))
    content = (
      <div className={`glass ${styles.state}`} aria-busy="true">
        {t('common.loading')}
      </div>
    )
  else if (draftParam && !roomId && !stored && draftParam !== freshId)
    content = (
      <div className={`glass ${styles.state}`}>
        <span className={styles.stateIcon}>
          <Icon name="info" size={24} />
        </span>
        <strong>{t('listing.draftMissing.title')}</strong>
        <span>{t('listing.draftMissing.text')}</span>
        <div className={styles.doneActions}>
          <Button to={paths.host.newListing}>{t('listing.draftMissing.new')}</Button>
          <Button variant="outline" to={paths.host.buildings}>
            {t('listing.backToBuildings')}
          </Button>
        </div>
      </div>
    )
  else {
    const original = room.data ?? null
    let initial: WizardState
    if (original) initial = { propertyId: original.propertyId, newProperty: null, room: roomToDraft(original), step: 2, seen: 4, copiedFrom: null }
    else if (stored && stored.propertyId && !allProperties.some((p) => p.id === stored.propertyId))
      // Dãy của bản nháp đã bị xóa: chọn lại dãy ở bước 1
      initial = { ...stored, propertyId: null, newProperty: emptyPropertyDraft(), step: 1 }
    else if (stored) initial = stored
    else {
      const first = allProperties.find((p) => p.id === preferred) ?? allProperties[0] ?? null
      initial = { propertyId: first?.id ?? null, newProperty: first ? null : emptyPropertyDraft(), room: emptyRoomDraft(), step: 1, seen: 1, copiedFrom: null }
    }
    content = (
      <ListingWizard
        key={original ? original.id : draftId}
        draftId={original ? null : draftId}
        initial={initial}
        createdAt={stored?.createdAt ?? null}
        savedAt={stored?.savedAt ?? null}
        original={original}
        properties={allProperties}
        rooms={rooms.data ?? []}
        amenities={amenities.data}
        onPropertyCreated={(p) => setAdded((prev) => [p, ...prev])}
        onRoomSaved={rooms.reload}
      />
    )
  }

  return (
    <PageShell>
      <div className={`container ${styles.page}`}>
        <AccountNav />
        {content}
      </div>
    </PageShell>
  )
}
