import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router-dom'
import { useAppNavigate } from '@/components/nav/useAppNavigate'
import { useTranslation } from 'react-i18next'
import { paths } from '@/routes'
import { getSavedRooms, saveRoom, unsaveRoom } from '@/api/saved'
import { loginPath } from '@/auth/redirect'
import { useUser } from '@/auth/session'
import { toast } from '@/components/ui/toast'

// Danh sách mã phòng đã lưu của người đang đăng nhập, dùng chung cho mọi nút tim (thẻ phòng, trang chi tiết, trang Đã lưu).
// Tải một lần sau khi đăng nhập. Bấm tim thì đổi ngay trên giao diện rồi mới gọi API; API lỗi thì trả lại như cũ và báo lỗi.
// Khách chưa đăng nhập bấm tim: chuyển tới trang đăng nhập, xong quay lại trang đang xem (SRS mục 2.1).

type State = { userId: string | null; ids: ReadonlySet<string>; ready: boolean }

let state: State = { userId: null, ids: new Set(), ready: false }
const pending = new Set<string>()
const listeners = new Set<() => void>()

function set(next: State) {
  state = next
  for (const l of listeners) l()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

async function load(userId: string) {
  set({ userId, ids: new Set(), ready: false })
  try {
    const list = await getSavedRooms()
    if (state.userId === userId) set({ userId, ids: new Set(list.map((s) => s.room.id)), ready: true })
  } catch {
    // Không tải được: nút tim hiện như chưa lưu; lưu thử sẽ báo lỗi nếu mạng vẫn hỏng
    if (state.userId === userId) set({ ...state, ready: true })
  }
}

/** Đổi trạng thái một phòng (trang Đã lưu tự bỏ lưu, trang chi tiết biết isSaved từ backend) */
export function markSaved(roomId: string, saved: boolean) {
  if (state.ids.has(roomId) === saved) return
  const ids = new Set(state.ids)
  if (saved) ids.add(roomId)
  else ids.delete(roomId)
  set({ ...state, ids })
}

export function useSavedRooms() {
  const user = useUser()
  const navigate = useAppNavigate()
  const location = useLocation()
  const { t } = useTranslation()
  const snapshot = useSyncExternalStore(subscribe, () => state)
  const userId = user?.id ?? null

  useEffect(() => {
    if (state.userId === userId) return
    if (userId) void load(userId)
    else set({ userId: null, ids: new Set(), ready: false })
  }, [userId])

  const toggle = useCallback(
    async (roomId: string) => {
      if (!userId) {
        navigate(loginPath(location.pathname + location.search))
        return
      }
      if (pending.has(roomId)) return
      const wasSaved = state.ids.has(roomId)
      pending.add(roomId)
      markSaved(roomId, !wasSaved)
      try {
        if (wasSaved) await unsaveRoom(roomId)
        else await saveRoom(roomId)
        toast(wasSaved ? t('saved.toast.removed') : t('saved.toast.added'), {
          tone: 'success',
          action: wasSaved || location.pathname === paths.saved ? undefined : { label: t('saved.toast.view'), to: paths.saved },
        })
      } catch (error) {
        markSaved(roomId, wasSaved)
        toast(error instanceof Error ? error.message : t('errors.code.INTERNAL_ERROR'), { tone: 'error' })
      } finally {
        pending.delete(roomId)
      }
    },
    [userId, navigate, location.pathname, location.search, t],
  )

  return {
    isSaved: (roomId: string) => snapshot.ids.has(roomId),
    toggle,
    count: snapshot.ids.size,
    ready: snapshot.ready,
  }
}
