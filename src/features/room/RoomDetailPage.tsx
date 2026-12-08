import { useEffect, useMemo, useState } from 'react'
import { useLocation, useParams, useSearchParams } from 'react-router-dom'
import { Link } from '@/components/nav/AppLink'
import { useAppNavigate } from '@/components/nav/useAppNavigate'
import { useTranslation } from 'react-i18next'
import { BOOKING_PARAM, paths } from '@/routes'
import { getCampuses } from '@/api/catalog'
import { ApiError } from '@/api/client'
import { getRoomDetail, startConversation } from '@/api/rooms'
import { loginPath } from '@/auth/redirect'
import { useUser } from '@/auth/session'
import { useAsync } from '@/hooks/useAsync'
import { formatRating, formatVnd, timeAgo } from '@/lib/format'
import { roomTypeLabel } from '@/lib/labels'
import type { RoomSummary } from '@/types/room'
import { PageShell } from '@/components/layout/PageShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { toast } from '@/components/ui/toast'
import { markSaved, useSavedRooms } from '@/features/saved/useSavedRooms'
import NotFoundPage from '@/pages/NotFoundPage'
import { BookingDialog } from './BookingDialog'
import { ContactCard, MobileBar } from './ContactCard'
import { Gallery } from './Gallery'
import { ReportDialog } from './ReportDialog'
import { statusBadge } from './roomText'
import {
  AmenitiesSection,
  CostSection,
  DescriptionSection,
  InfoSection,
  LandlordSection,
  LocationSection,
  PriceSection,
  ReviewsSection,
  SimilarRooms,
  TravelSection,
} from './Sections'
import styles from './RoomDetail.module.css'

// Trang chi tiết phòng (FR-SRCH-07, thiết kế ChiTietPhong). Khách xem được hết, trừ số điện thoại chủ trọ (BR-25).
// Đăng nhập rồi thì lượt xem được ghi vào "Phòng đã xem" (backend tự ghi khi gọi GET /api/rooms/{id} kèm token).
export default function RoomDetailPage() {
  const { id = '' } = useParams()
  const { t } = useTranslation()
  const navigate = useAppNavigate()
  const location = useLocation()
  const user = useUser()
  const saved = useSavedRooms()
  // Tải lại khi đổi tài khoản để có isSaved và được ghi lịch sử xem đúng người
  const detail = useAsync(() => getRoomDetail(id), [id, user?.id], 'roomDetail')
  const campuses = useAsync(() => getCampuses(), [], 'campuses')
  const [booking, setBooking] = useState(false)
  const [reporting, setReporting] = useState(false)
  const [params, setParams] = useSearchParams()
  const room = detail.data
  const ownListing = Boolean(user && room && user.id === room.landlord.id)
  // Mở từ thẻ phòng: có sẵn ảnh bìa, tên, giá để hiện ngay trong lúc tải chi tiết (và để ảnh bay vào đúng chỗ)
  const preview = (location.state as { preview?: RoomSummary } | null)?.preview

  useEffect(() => {
    if (room) document.title = `${room.title} · RoomMate`
  }, [room])

  // Mở từ nút "Đặt lịch khác" ở trang Lịch hẹn (paths.roomBooking): người thuê thấy hộp đặt lịch mở sẵn, đóng thì bỏ tham số
  // khỏi URL. Khách thì đăng nhập trước rồi quay lại đúng link này. Chủ trọ, Admin không đặt lịch được nên không mở gì.
  const bookingLink = params.get(BOOKING_PARAM) === '1'
  const bookingOpen = booking || (bookingLink && user?.role === 'Tenant')
  useEffect(() => {
    if (bookingLink && room && !user) navigate(loginPath(location.pathname + location.search), { replace: true })
  }, [bookingLink, room, user, navigate, location.pathname, location.search])

  function closeBooking() {
    setBooking(false)
    if (!bookingLink) return
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete(BOOKING_PARAM)
        return next
      },
      { replace: true },
    )
  }

  // Backend biết chắc tin này đã lưu hay chưa (có thể vừa lưu ở máy khác)
  useEffect(() => {
    if (room && user && saved.ready) markSaved(room.id, room.isSaved)
  }, [room, user, saved.ready])

  const travel = useMemo(() => [...(room?.travelTimes ?? [])].sort((a, b) => a.straightLineMeters - b.straightLineMeters), [room])
  const roomSorted = useMemo(() => (room ? { ...room, travelTimes: travel } : undefined), [room, travel])

  if (detail.error instanceof ApiError && detail.error.status === 404) return <NotFoundPage kind="room" />

  // Quay lại đúng trang kết quả (giữ bộ lọc) nếu vừa đi từ đó; mở thẳng link thì về trang tìm phòng
  const canGoBack = (window.history.state as { idx?: number } | null)?.idx ? true : false
  const back = () => (canGoBack ? navigate(-1) : navigate(paths.search))

  function requireLogin(action: () => void) {
    if (!user) navigate(loginPath(location.pathname))
    else action()
  }

  async function chat() {
    requireLogin(async () => {
      try {
        const conversation = await startConversation(id)
        navigate(`${paths.messages}?hoi-thoai=${conversation.id}`)
      } catch (e) {
        toast(e instanceof Error ? e.message : String(e), { tone: 'error' })
      }
    })
  }

  async function share() {
    const url = window.location.href
    try {
      if (navigator.share) await navigator.share({ title: room?.title, url })
      else {
        await navigator.clipboard.writeText(url)
        toast(t('room.shareCopied'), { tone: 'success' })
      }
    } catch {
      // Người dùng bấm hủy ở bảng chia sẻ: không cần báo
    }
  }

  return (
    <PageShell>
      <div className={`container ${styles.page}`}>
        <div className={styles.topRow}>
          <nav className={styles.crumbs} aria-label={t('room.breadcrumb')}>
            <button type="button" className={styles.backPill} onClick={back}>
              <Icon name="back" size={15} strokeWidth={2.2} /> {canGoBack ? t('room.backResults') : t('room.backSearch')}
            </button>
            <Link to={paths.search}>{t('header.nav.search')}</Link>
            {room && (
              <>
                <span aria-hidden="true">/</span>
                <span>{room.property.wardName}</span>
              </>
            )}
          </nav>
          {room && (
            <div className={styles.topActions}>
              <Button variant="glass" size="sm" iconLeft="send" onClick={share}>
                {t('room.share')}
              </Button>
              <Button variant="glass" size="sm" iconLeft="heart" aria-pressed={saved.isSaved(room.id)} className={saved.isSaved(room.id) ? styles.savedBtn : undefined} onClick={() => saved.toggle(room.id)}>
                {saved.isSaved(room.id) ? t('room.saved') : t('room.save')}
              </Button>
            </div>
          )}
        </div>

        {detail.error ? (
          <div className={`glass ${styles.section} ${styles.errorBox}`} role="alert">
            <strong>{detail.error.message}</strong>
            <Button variant="outline" size="sm" onClick={detail.reload}>
              {t('common.retry')}
            </Button>
          </div>
        ) : !roomSorted ? (
          <DetailSkeleton preview={preview?.id === id ? preview : undefined} />
        ) : (
          <>
            <header className={styles.titleRow}>
              <div className={styles.badges}>
                <Badge tone="success">
                  <Icon name="check" size={12} strokeWidth={3} /> {t('room.approved')}
                </Badge>
                <Badge tone={roomSorted.status === 'Available' ? 'info' : 'warning'}>{statusBadge(roomSorted)}</Badge>
                <Badge tone="neutral">{roomTypeLabel(roomSorted.roomType)}</Badge>
                {roomSorted.isFeatured && <Badge tone="boost">{t('card.featured')}</Badge>}
              </div>
              <div className={styles.titleLine}>
                <h1 className={styles.h1}>{roomSorted.title}</h1>
                <p className={styles.meta}>
                  <span>
                    <Icon name="pin" size={15} /> {roomSorted.property.addressLine}, {roomSorted.property.wardName}
                  </span>
                  {roomSorted.ratingCount > 0 && (
                    <a href="#danh-gia">
                      ★ {formatRating(roomSorted.ratingAverage)} · {t('room.reviews.count', { count: roomSorted.ratingCount })}
                    </a>
                  )}
                  <span>{t('card.updated', { time: timeAgo(roomSorted.updatedAt) })}</span>
                </p>
              </div>
            </header>

            <div className={styles.hero}>
              <Gallery roomId={roomSorted.id} images={roomSorted.images} title={roomSorted.title} />
              <ContactCard room={roomSorted} onBook={() => setBooking(true)} />
            </div>

            <div className={styles.columns}>
              <InfoSection room={roomSorted} />
              <DescriptionSection room={roomSorted} />
              <TravelSection travel={travel} />
              <LocationSection room={roomSorted} campuses={campuses.data} />
              <PriceSection room={roomSorted} />
              <CostSection room={roomSorted} />
              <AmenitiesSection room={roomSorted} />
              <LandlordSection
                room={roomSorted}
                onChat={!user || user.role === 'Tenant' ? chat : undefined}
                // Backend không cho chủ trọ báo cáo tin của chính mình (ChatService: REPORT_TARGET_NOT_FOUND)
                onReport={ownListing ? undefined : () => requireLogin(() => setReporting(true))}
              />
            </div>

            <ReviewsSection roomId={roomSorted.id} />
            <SimilarRooms room={roomSorted} />

            <MobileBar room={roomSorted} onBook={() => setBooking(true)} />
            {user?.role === 'Tenant' && <BookingDialog room={roomSorted} open={bookingOpen} onClose={closeBooking} />}
            {user && !ownListing && <ReportDialog roomId={roomSorted.id} open={reporting} onClose={() => setReporting(false)} />}
          </>
        )}
      </div>
    </PageShell>
  )
}

function DetailSkeleton({ preview }: { preview?: RoomSummary }) {
  const { t } = useTranslation()
  if (!preview)
    return (
      <div className={styles.skeleton} aria-busy="true">
        <span className={styles.skLine} style={{ width: '40%', height: 36 }} />
        <div className={styles.hero}>
          <span className={styles.skBlock} />
          <span className={styles.skBlock} />
        </div>
      </div>
    )
  return (
    <div className={styles.skeleton} aria-busy="true">
      <header className={styles.titleRow}>
        <div className={styles.badges}>
          <Badge tone="neutral">{roomTypeLabel(preview.roomType)}</Badge>
        </div>
        <div className={styles.titleLine}>
          <h1 className={styles.h1}>{preview.title}</h1>
          <p className={styles.meta}>
            <span>
              <Icon name="pin" size={15} /> {preview.addressLine}, {preview.wardName}
            </span>
          </p>
        </div>
      </header>
      <div className={styles.hero}>
        <Gallery roomId={preview.id} images={preview.coverImageUrl ? [{ publicId: 'cover', url: preview.coverImageUrl }] : []} title={preview.title} pending />
        <div className={`glass ${styles.contact}`}>
          <span className={styles.bigPrice}>
            {formatVnd(preview.monthlyRent)}
            <span>{t('common.perMonth')}</span>
          </span>
          <span className={styles.skLine} style={{ width: '70%', height: 14 }} />
          <span className={styles.skLine} style={{ height: 96 }} />
          <span className={styles.skLine} style={{ height: 56 }} />
          <span className={styles.skLine} style={{ height: 52, borderRadius: 999 }} />
        </div>
      </div>
    </div>
  )
}
