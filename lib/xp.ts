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

export type LeaderboardRow = Score & { ownerId: string; ownerName: string; rank: number }

// Ranks everyone who has posted at least one report. Join requests are not
// counted here because the app only knows about the signed-in user's requests.
export function buildLeaderboard(reports: Report[]): LeaderboardRow[] {
  const tally = new Map<string, { posted: number; recovered: number; ownerName: string }>()

  for (const report of reports) {
    const entry = tally.get(report.ownerId)
      ?? { posted: 0, recovered: 0, ownerName: report.ownerName }
    entry.posted += 1
    if (report.status === 'resolved') entry.recovered += 1
    tally.set(report.ownerId, entry)
  }

  const sorted = [...tally.entries()]
    .map(([ownerId, t]) => ({
      ownerId,
      ownerName: t.ownerName,
      ...scoreFrom(t.posted, t.recovered, 0),
    }))
    .sort((a, b) => b.xp - a.xp || b.recovered - a.recovered)

  // Equal XP shares a rank and the next rank skips, so three people tied on
  // 50 XP are all 1st and the next is 4th. Same behaviour as SQL RANK().
  const ranked: LeaderboardRow[] = []
  sorted.forEach((row, index) => {
    const previous = ranked[index - 1]
    ranked.push({ ...row, rank: previous && previous.xp === row.xp ? previous.rank : index + 1 })
  })
  return ranked
}

// Names come from the owner_name snapshot already stored on every report.
export function displayNameFor(
  row: { ownerId: string; ownerName: string },
  currentUserId: string | null
) {
  if (row.ownerId === currentUserId) return 'You'
  return row.ownerName.trim() || 'Unknown user'
}