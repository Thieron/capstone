import AsyncStorage from '@react-native-async-storage/async-storage'
import { supabase } from './supabase'

// Where a saved report lives depends on whether there is an account to hang
// it on. Signed in, it is a row in public.report_favorites and it follows the
// person to any device. Signed out, there is no auth.uid() to write, so it
// falls back to this device's storage and stays here.
//
// Every caller goes through the three functions below, so the split lives in
// one place and the context above it never has to know which it got.

const GUEST_KEY = 'pinit.favorites.guest'

// ----------------------------------------------------------------- guest

async function readLocal(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(GUEST_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    // Anything could be sitting under that key after an app update, so only
    // an array of strings is trusted.
    if (!Array.isArray(parsed)) return []
    return parsed.filter((id): id is string => typeof id === 'string')
  } catch {
    return []
  }
}

async function writeLocal(ids: string[]): Promise<void> {
  try {
    await AsyncStorage.setItem(GUEST_KEY, JSON.stringify(ids))
  } catch {
    // A full disk should not take the screen down with it.
  }
}

// ------------------------------------------------------------- the seam

export async function loadFavorites(userId: string | null): Promise<string[]> {
  if (!userId) return readLocal()

  // No where clause on purpose. The select policy adds
  // `user_id = auth.uid()` server-side, so asking for everything returns
  // only this account's rows.
  const { data, error } = await supabase
    .from('report_favorites')
    .select('report_id')
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []).map((row) => row.report_id as string)
}

export async function addFavorite(userId: string | null, reportId: string): Promise<void> {
  if (!userId) {
    const ids = await readLocal()
    if (!ids.includes(reportId)) await writeLocal([reportId, ...ids])
    return
  }

  const { error } = await supabase
    .from('report_favorites')
    .insert({ user_id: userId, report_id: reportId })

  // 23505 is Postgres for a unique violation, which here means the pair was
  // already saved. Two taps racing is not an error worth showing.
  if (error && error.code !== '23505') throw error
}

export async function removeFavorite(userId: string | null, reportId: string): Promise<void> {
  if (!userId) {
    const ids = await readLocal()
    await writeLocal(ids.filter((id) => id !== reportId))
    return
  }

  // The delete policy would scope this on its own. Naming both columns means
  // the statement is still correct read on its own, away from the policy.
  const { error } = await supabase
    .from('report_favorites')
    .delete()
    .eq('user_id', userId)
    .eq('report_id', reportId)

  if (error) throw error
}

// Anything hearted while browsing as a guest is carried into the account on
// the next sign in, then cleared from the device. Without this, logging in
// would look like the saves had been thrown away.
export async function mergeGuestFavorites(userId: string): Promise<void> {
  const local = await readLocal()
  if (local.length === 0) return

  const { error } = await supabase
    .from('report_favorites')
    .insert(local.map((reportId) => ({ user_id: userId, report_id: reportId })))

  // A duplicate means some of them were already saved on the account, which
  // is a success for our purposes. Anything else leaves the local list alone
  // so the next sign in can try again.
  if (error && error.code !== '23505') return
  await writeLocal([])
}
