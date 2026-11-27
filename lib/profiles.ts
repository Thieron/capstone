import { supabase } from './supabase'

// Who someone is, for screens that show a person other than you.
//
// auth.users is not readable from the client, so this goes through
// public.user_profiles, a view that exposes a display name and a photo URL
// and nothing else. It is the same view the leaderboard is built on, which
// is what keeps a row and the profile it opens from disagreeing.

export type Profile = {
  id: string
  displayName: string
  avatarUrl: string | null
}

type ProfileDb = { id: string; display_name: string; avatar_url: string | null }

const toProfile = (row: ProfileDb): Profile => ({
  id: row.id,
  displayName: row.display_name,
  avatarUrl: row.avatar_url,
})

export async function fetchProfile(id: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('id, display_name, avatar_url')
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  return data ? toProfile(data as ProfileDb) : null
}

export async function fetchProfiles(ids: string[]): Promise<Map<string, Profile>> {
  const unique = [...new Set(ids)].filter(Boolean)
  if (!unique.length) return new Map()
  const { data, error } = await supabase
    .from('user_profiles')
    .select('id, display_name, avatar_url')
    .in('id', unique)
  if (error) throw error
  return new Map((data ?? []).map((row) => [row.id, toProfile(row as ProfileDb)]))
}
