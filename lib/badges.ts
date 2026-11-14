import { Ionicons } from '@expo/vector-icons'
import type { Report } from '../context/ReportsContext'
import { buildLeaderboard } from './xp'

export type Badge = {
  id: string
  label: string
  hint: string
  icon: keyof typeof Ionicons.glyphMap
  earned: boolean
}

// Every badge is derived from the public reports feed, so a badge shown on
// someone else's profile means the same thing it means on your own.
export function badgesFor(reports: Report[], userId: string | null): Badge[] {
  if (!userId) return []

  const mine = reports.filter((r) => r.ownerId === userId)
  const posted = mine.length
  const recovered = mine.filter((r) => r.status === 'resolved').length
  const returns = reports.filter(
    (r) => r.droppedOffBy === userId && r.ownerId !== userId
  ).length
  const level = buildLeaderboard(reports).find((r) => r.ownerId === userId)?.level ?? 1

  const list: Badge[] = [
    { id: 'first-post', label: 'First report', hint: 'Post a lost item', icon: 'flag', earned: posted >= 1 },
    { id: 'first-return', label: 'Good samaritan', hint: 'Return an item for someone', icon: 'hand-left', earned: returns >= 1 },
    { id: 'first-recovery', label: 'Reunited', hint: 'Get one of your items back', icon: 'heart', earned: recovered >= 1 },
    { id: 'five-returns', label: 'Finder', hint: 'Return five items', icon: 'sparkles', earned: returns >= 5 },
    { id: 'level-5', label: 'Regular', hint: 'Reach level 5', icon: 'medal', earned: level >= 5 },
  ]
  return list
}
