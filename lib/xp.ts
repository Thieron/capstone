import type { Report, JoinRequest } from '../context/ReportsContext'

// XP rules. Posting is the baseline action, recovering an item is worth the
// most, and joining someone else's search sits in between.
export const XP_PER_POST = 10
export const XP_PER_RECOVERY = 25
export const XP_PER_SEARCH_JOINED = 15
export const XP_PER_LEVEL = 100

export type Score = {
  posted: number
  recovered: number
  joined: number
  xp: number
  level: number
  xpIntoLevel: number
  xpToNextLevel: number
}

export function scoreFrom(posted: number, recovered: number, joined: number): Score {
  const xp =
    posted * XP_PER_POST +
    recovered * XP_PER_RECOVERY +
    joined * XP_PER_SEARCH_JOINED

  const level = Math.floor(xp / XP_PER_LEVEL) + 1
  const xpIntoLevel = xp % XP_PER_LEVEL

  return {
    posted,
    recovered,
    joined,
    xp,
    level,
    xpIntoLevel,
    xpToNextLevel: XP_PER_LEVEL - xpIntoLevel,
  }
}

export function scoreForUser(
  reports: Report[],
  requests: JoinRequest[],
  ownerId: string | null
): Score {
  if (!ownerId) return scoreFrom(0, 0, 0)
  const mine = reports.filter((r) => r.ownerId === ownerId)
  const recovered = mine.filter((r) => r.status === 'resolved').length
  const joined = requests.filter((q) => q.status === 'approved' && q.requesterId === ownerId).length
  return scoreFrom(mine.length, recovered, joined)
}

export type LeaderboardRow = Score & { ownerId: string; rank: number }

// Ranks everyone who has posted at least one report. Join requests are not
// counted here because the app only knows about the signed-in user's requests.
export function buildLeaderboard(reports: Report[]): LeaderboardRow[] {
  const tally = new Map<string, { posted: number; recovered: number }>()

  for (const report of reports) {
    const entry = tally.get(report.ownerId) ?? { posted: 0, recovered: 0 }
    entry.posted += 1
    if (report.status === 'resolved') entry.recovered += 1
    tally.set(report.ownerId, entry)
  }

  return [...tally.entries()]
    .map(([ownerId, t]) => ({ ownerId, ...scoreFrom(t.posted, t.recovered, 0) }))
    .sort((a, b) => b.xp - a.xp || b.recovered - a.recovered)
    .map((row, index) => ({ ...row, rank: index + 1 }))
}

// The app has no profiles table yet, so other users show as a short tag
// derived from their account ID.
export function displayNameFor(ownerId: string, currentUserId: string | null) {
  if (ownerId === currentUserId) return 'You'
  return `Searcher ${ownerId.slice(0, 4)}`
}