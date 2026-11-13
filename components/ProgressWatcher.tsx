import { useEffect, useRef } from 'react'
import { useReports } from '../context/ReportsContext'
import { useToast } from '../context/ToastContext'
import { buildLeaderboard } from '../lib/xp'
import { TIER_ORDER, TRUST_LABEL, trustForUser } from '../lib/trust'
import { tapSuccess } from '../lib/haptics'

// Renders nothing. Watches the signed-in user's level and trust tier so a rise
// is announced rather than silently recorded. Without this, XP is a number that
// changes while nobody is looking.
const ProgressWatcher = () => {
  const { reports, userId } = useReports()
  const { showToast } = useToast()
  // null until the first reading, so signing in or a cold load never fires a
  // false promotion for progress the user already had.
  const seenLevel = useRef<number | null>(null)
  const seenTier = useRef<number | null>(null)

  const row = userId ? buildLeaderboard(reports).find((r) => r.ownerId === userId) : undefined
  const level = row?.level ?? 1
  const tier = userId ? TIER_ORDER.indexOf(trustForUser(reports, userId).tier) : -1

  useEffect(() => {
    if (!userId) {
      seenLevel.current = null
      return
    }
    const previous = seenLevel.current
    seenLevel.current = level
    if (previous !== null && level > previous) {
      tapSuccess()
      showToast(`Level ${level} reached`)
    }
  }, [level, userId, showToast])

  useEffect(() => {
    if (!userId || tier < 0) {
      seenTier.current = null
      return
    }
    const previous = seenTier.current
    seenTier.current = tier
    if (previous !== null && tier > previous) {
      tapSuccess()
      showToast(`You are now ${TRUST_LABEL[TIER_ORDER[tier]]}`)
    }
  }, [tier, userId, showToast])

  return null
}

export default ProgressWatcher
