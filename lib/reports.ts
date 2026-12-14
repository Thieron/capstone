import { supabase } from './supabase'
import { toByteArray } from 'base64-js'
import { SEARCH_RADIUS, clampRadius } from '../lib/searchRadius'


// Mirrors the check constraints on public.lost_reports. Kept here so the
// form stops someone at the limit instead of letting Postgres reject the
// insert and showing them a constraint violation.
export const TITLE_MAX = 200
export const DESCRIPTION_MAX = 10000
/** Not a database limit. A name longer than this breaks every row it lands in. */
export const DISPLAY_NAME_MAX = 60

export type ReportRow = {
  id: string
  return_location?: string | null
  dropped_off_by?: string | null
  owner_id: string
  owner_name?: string | null
  title: string
  description: string
  location: string
  latitude: number | null
  longitude: number | null
  building: string | null
  floor: string | null
  room: string | null
  image_path: string | null
  created_at: string
  expires_at: string
  extended_at?: string | null
  status: 'active' | 'ready_for_pickup' | 'resolved'
  // Per-report search radius in meters. Added with Claude on 2026-11-20.
  search_radius_m?: number | null
  // "Who can see this?" Added with Claude on 2026-11-20.
  visibility?: 'public' | 'friends' | null
  requires_approval?: boolean | null
  // 'lost' is someone missing an item, 'found' is someone holding one.
  // Added with Claude on 2026-11-27.
  kind?: 'lost' | 'found' | null
  // An optional reward the poster promises, in cents. Added 2026-12-14.
  reward_cents?: number | null
}

export function toReport(row: ReportRow) {
  return {
    id: row.id,
    ownerId: row.owner_id,
    returnLocation: row.return_location ?? null,
    droppedOffBy: row.dropped_off_by ?? null,
    ownerName: row.owner_name?.trim() || 'Unknown user',
    title: row.title,
    description: row.description,
    location: row.location,
    latitude: row.latitude ?? null,
    longitude: row.longitude ?? null,
    building: row.building ?? null,
    floor: row.floor ?? null,
    room: row.room ?? null,
    imageUri: row.image_path
      ? supabase.storage.from('report-photos').getPublicUrl(row.image_path).data.publicUrl
      : null,
    createdAt: new Date(row.created_at),
    expiresAt: new Date(row.expires_at),
    // When the owner used their one extension, or null if they have not.
    extendedAt: row.extended_at ? new Date(row.extended_at) : null,
    // Cents, so there is no float money anywhere. Null means none offered.
    rewardCents: row.reward_cents ?? null,
    status: row.status,
    // The radius the report was saved with. Older reports keep theirs, even
    // above today's 200 m limit; 150 m covers rows without the column.
    searchRadius: row.search_radius_m ?? SEARCH_RADIUS.default,
    visibility: row.visibility ?? 'public',
    // Reports from before this option existed keep needing approval, which
    // is how joining worked for every search until now.
    requiresApproval: row.requires_approval ?? true,
    // Every report that existed before this column was a lost report.
    kind: row.kind ?? 'lost',
  }
}

export function reportError(error: unknown): string {
  return error && typeof error === 'object' && 'message' in error
    ? String(error.message)
    : 'Unable to save changes. Please try again.'
}

export async function uploadReportPhoto(userId: string, base64: string) {
  const bytes = toByteArray(base64)
  if (bytes.length > 10485760) throw new Error('Choose a photo smaller than 10 MB.')
  // Detect the encoded format rather than trusting the original file extension.
  const format = bytes[0] === 0xff && bytes[1] === 0xd8 ? 'jpeg'
    : bytes[0] === 0x89 && bytes[1] === 0x50 ? 'png'
      : String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP' ? 'webp' : null
  if (!format) throw new Error('Choose a JPEG, PNG, or WebP photo.')
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${format}`
  const { error } = await supabase.storage.from('report-photos').upload(path, new Uint8Array(bytes).buffer, {
    contentType: `image/${format}`,
    upsert: false,
  })
  if (error) throw error
  return path
}