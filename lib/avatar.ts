import { toByteArray } from 'base64-js'
import { supabase } from './supabase'

// A profile photo, stored in the avatars bucket and pointed at from the
// account's own metadata.
//
// Under pinit_avatar_url, not avatar_url. avatar_url and picture belong to
// the identity provider: Google rewrites both from its own claims on every
// sign-in, so a photo written there lasts until the next login and then
// reverts with no error anywhere. Our own key is never touched.
//
// public.profile_avatar_url(jsonb) is the same rule in SQL, for the screens
// that read somebody else's photo rather than their own.

const MAX_BYTES = 5 * 1024 * 1024

// The uploaded path lives under a folder named after the user, which is what
// the storage policy checks. Detect the format from the bytes rather than
// trusting a file extension the picker handed us.
function formatOf(bytes: Uint8Array) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'jpeg'
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return 'png'
  if (String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return 'webp'
  return null
}

export async function uploadAvatar(userId: string, base64: string): Promise<string> {
  const bytes = toByteArray(base64)
  if (bytes.length > MAX_BYTES) throw new Error('Choose a photo smaller than 5 MB.')
  const format = formatOf(bytes)
  if (!format) throw new Error('Choose a JPEG, PNG, or WebP photo.')

  // A new filename every time rather than overwriting one. Overwriting keeps
  // the URL the same, which means every cached copy of the old picture stays
  // on screen until something evicts it.
  const path = `${userId}/${Date.now()}.${format}`
  const { error } = await supabase.storage
    .from('avatars')
    .upload(path, new Uint8Array(bytes).buffer, {
      contentType: `image/${format}`,
      upsert: false,
    })
  if (error) throw error

  const { data } = supabase.storage.from('avatars').getPublicUrl(path)
  const url = data.publicUrl

  const { error: metaError } = await supabase.auth.updateUser({ data: { pinit_avatar_url: url } })
  if (metaError) {
    // The row would otherwise be an orphan nothing points at.
    await supabase.storage.from('avatars').remove([path]).catch(() => { })
    throw metaError
  }

  void removeOldAvatars(userId, path)
  return url
}

// Clears our own key only. If the account came from Google, its picture
// comes back, which is the right place to land rather than a bare initial.
export async function removeAvatar(userId: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ data: { pinit_avatar_url: null } })
  if (error) throw error
  void removeOldAvatars(userId, null)
}

// Everything in the folder except the one now in use. Best effort: a leftover
// file is wasted storage, not a broken profile, so a failure here is never
// surfaced.
async function removeOldAvatars(userId: string, keepPath: string | null) {
  try {
    const { data } = await supabase.storage.from('avatars').list(userId)
    const stale = (data ?? [])
      .map((f) => `${userId}/${f.name}`)
      .filter((p) => p !== keepPath)
    if (stale.length) await supabase.storage.from('avatars').remove(stale)
  } catch {
    // Ignored on purpose.
  }
}

// The TypeScript twin of public.profile_avatar_url(jsonb). Only https is
// trusted, so a file:// path left in metadata by an older build is ignored
// rather than rendered as a broken image.
export function avatarUrlFrom(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== 'object') return null
  const meta = metadata as Record<string, unknown>
  for (const key of ['pinit_avatar_url', 'avatar_url', 'picture']) {
    const value = meta[key]
    if (typeof value === 'string' && value.trim().startsWith('https://')) return value.trim()
  }
  return null
}
