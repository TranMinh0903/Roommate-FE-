// Cột "Trước khi gửi duyệt" (thiết kế DangTin): 7 điều kiện của BR-12, BR-13 tính ngay trên bản đang soạn.

import type { TFunction } from 'i18next'
import { collapseSpaces } from '@/lib/listing'
import { LISTING } from '@/lib/rules'
import { validatePropertyDraft, type PropertyDraft } from '@/features/properties/propertyDraft'
import { descriptionProblem, type RoomDraft } from './roomDraft'

export type CheckKey = 'property' | 'title' | 'rent' | 'deposit' | 'size' | 'photos' | 'description'

/** Bước sửa được từng điều kiện */
export const CHECK_STEP: Record<CheckKey, 1 | 2 | 3> = { property: 1, title: 2, rent: 2, deposit: 2, size: 2, photos: 3, description: 3 }

const num = (text: string) => (text.trim() === '' ? null : Number(text))

export function checklist(
  d: { propertyId: string | null; newProperty: PropertyDraft | null; room: RoomDraft },
  t: TFunction,
): { key: CheckKey; ok: boolean }[] {
  const r = d.room
  const title = collapseSpaces(r.title).length
  const rent = num(r.monthlyRent)
  const deposit = num(r.deposit)
  const area = num(r.areaM2)
  const property = d.propertyId !== null || (d.newProperty !== null && Object.keys(validatePropertyDraft(d.newProperty, t)).length === 0)
  return [
    { key: 'property', ok: property },
    { key: 'title', ok: title >= LISTING.titleMin && title <= LISTING.titleMax },
    { key: 'rent', ok: rent !== null && rent >= LISTING.priceMin && rent <= LISTING.priceMax },
    { key: 'deposit', ok: deposit !== null && deposit >= 0 && (rent === null || deposit <= rent * LISTING.depositMaxMonths) },
    {
      key: 'size',
      ok: area !== null && area >= LISTING.areaMin && area <= LISTING.areaMax && r.maxOccupants >= LISTING.peopleMin && r.maxOccupants <= LISTING.peopleMax,
    },
    { key: 'photos', ok: r.images.length >= LISTING.photosMin && r.images.length <= LISTING.photosMax },
    { key: 'description', ok: descriptionProblem(r.description) === null },
  ]
}
