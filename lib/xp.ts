import { fetchProfiles } from './profiles'
import { supabase } from './supabase'

// XP rules. Posting is the baseline action, recovering an item is worth the
// most, and joining someone else's search sits in between.
export const XP_PER_POST = 10
export const XP_PER_RECOVERY = 25
// Handing back something that was never yours is the act the app exists to
// encourage, and the only one that costs the person anything, so it is worth
// more than getting your own item back.
export const XP_PER_RETURN = 40
export const XP_PER_SEARCH_JOINED = 15
export const XP_PER_LEVEL = 100

export type Score = {
  posted: number
  recovered: number
  returned: number
  joined: number
  xp: number
  level: number
  xpIntoLevel: number
  xpToNextLevel: number
}

export function scoreFrom(
  posted: number,
  recovered: number,
  joined: number,
  returned = 0,
): Score {
  const xp =
    posted * XP_PER_POST +
    recovered * XP_PER_RECOVERY +
    returned * XP_PER_RETURN +
    joined * XP_PER_SEARCH_JOINED

  const level = Math.floor(xp / XP_PER_LEVEL) + 1
  const xpIntoLevel = xp % XP_PER_LEVEL

  return {
    posted,
    recovered,
    returned,
    joined,
    xp,
    level,
    xpIntoLevel,
    xpToNextLevel: XP_PER_LEVEL - xpIntoLevel,
  }
}

export type LeaderboardRow = Score & {
  ownerId: string
  ownerName: string
  avatarUrl: string | null
  rank: number
}

type LeaderboardRowDb = {
  user_id: string
  user_name: string
  avatar_url: string | null
  xp: number
  posted: number
  recovered: number
  returned: number
  joined: number
  rank: number
}

// Reads the ledger instead of counting over the reports the client happens
// to be able to see. Two things that fixes: friends-only reports are hidden
// by row-level security, so the old totals differed depending on who was
// looking; and deleting a report used to erase the points it earned.
export async function fetchLeaderboard(sinceMs?: number): Promise<LeaderboardRow[]> {
  // A window cannot come from the view, which has already grouped everything.
  // The events are readable by every signed-in user, so aggregating a slice
  // of them here is still the same answer for everyone, which is the whole
  // point of moving off the client-side count.
  if (sinceMs != null) return windowed(sinceMs)

  const { data, error } = await supabase
    .from('xp_leaderboard')
    .select('user_id, user_name, avatar_url, xp, posted, recovered, returned, joined, rank')
    .order('rank', { ascending: true })
  if (error) throw error

  return (data ?? []).map((row: LeaderboardRowDb) => ({
    ownerId: row.user_id,
    ownerName: row.user_name,
    avatarUrl: row.avatar_url,
    rank: row.rank,
    // The view already holds the totals, so the level maths is the only
    // thing left to work out here.
    ...scoreFrom(row.posted, row.recovered, row.joined, row.returned),
    // Trust the ledger's own sum over a recomputation, in case the award
    // rules in SQL and the constants here ever drift apart.
    xp: row.xp,
    level: Math.floor(row.xp / XP_PER_LEVEL) + 1,
    xpIntoLevel: row.xp % XP_PER_LEVEL,
    xpToNextLevel: XP_PER_LEVEL - (row.xp % XP_PER_LEVEL),
  }))
}

const POINTS: Record<string, number> = {
  post: XP_PER_POST,
  recovery: XP_PER_RECOVERY,
  return: XP_PER_RETURN,
  join: XP_PER_SEARCH_JOINED,
}

// Same totals as the view, over events since a moment in time.
async function windowed(sinceMs: number): Promise<LeaderboardRow[]> {
  const { data, error } = await supabase
    .from('xp_events')
    .select('user_id, kind, points, created_at')
    .gte('created_at', new Date(sinceMs).toISOString())
  if (error) throw error

  // The ledger stores the name that was current when the points were earned,
  // which goes stale the moment someone renames. The all-time view already
  // resolves names live, so this window does the same rather than being the
  // one screen still showing an old name.
  const profiles = await fetchProfiles((data ?? []).map((row) => row.user_id))

  const tally = new Map<string, {
    xp: number; posted: number; recovered: number; returned: number; joined: number
  }>()
  for (const row of data ?? []) {
    const entry = tally.get(row.user_id)
      ?? { xp: 0, posted: 0, recovered: 0, returned: 0, joined: 0 }
    entry.xp += row.points ?? POINTS[row.kind] ?? 0
    if (row.kind === 'post') entry.posted += 1
    if (row.kind === 'recovery') entry.recovered += 1
    if (row.kind === 'return') entry.returned += 1
    if (row.kind === 'join') entry.joined += 1
    tally.set(row.user_id, entry)
  }

  const sorted = [...tally.entries()]
    .map(([ownerId, t]) => ({
      ownerId,
      ownerName: profiles.get(ownerId)?.displayName ?? 'PinIt user',
      avatarUrl: profiles.get(ownerId)?.avatarUrl ?? null,
      ...scoreFrom(t.posted, t.recovered, t.joined, t.returned),
      xp: t.xp,
      level: Math.floor(t.xp / XP_PER_LEVEL) + 1,
      xpIntoLevel: t.xp % XP_PER_LEVEL,
      xpToNextLevel: XP_PER_LEVEL - (t.xp % XP_PER_LEVEL),
    }))
    .sort((a, b) => b.xp - a.xp || b.returned - a.returned)

  // Ties share a rank and the next one skips, matching SQL RANK().
  const ranked: LeaderboardRow[] = []
  sorted.forEach((row, index) => {
    const previous = ranked[index - 1]
    ranked.push({ ...row, rank: previous && previous.xp === row.xp ? previous.rank : index + 1 })
  })
  return ranked
}

// Everyone appears by name, your own row included. The row is already
// outlined and coloured orange, so "You" was spending the one line where a
// name belongs on something the highlight already said.
export function displayNameFor(row: { ownerName: string }) {
  return row.ownerName.trim() || 'PinIt user'
}