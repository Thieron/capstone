import type { Report } from '../context/ReportsContext'

// Trust is deliberately not XP. XP rewards activity, and most XP comes from
// posting, which only means you lose things often. Trust counts evidence that
// someone can be relied on with other people's property.
// Returning someone else's item is the strongest signal we store. Closing out
// your own report is weak evidence, so it is worth much less.
export const TRUST_PER_RETURN = 4
export const TRUST_PER_RECOVERY = 1

export type TrustTier = 'new' | 'known' | 'trusted' | 'proven'

export type Trust = {
  score: number
  returns: number
  recoveries: number
  tier: TrustTier
}

// Checked highest first, so the first match wins.
const TIERS: { tier: TrustTier; min: number }[] = [
  { tier: 'proven', min: 16 },
  { tier: 'trusted', min: 8 },
  { tier: 'known', min: 3 },
  { tier: 'new', min: 0 },
]

// Lowest to highest, so a rising index means a promotion.
export const TIER_ORDER: TrustTier[] = ['new', 'known', 'trusted', 'proven']

export const TRUST_LABEL: Record<TrustTier, string> = {
  new: 'New here',
  known: 'Known',
  trusted: 'Trusted',
  proven: 'Proven',
}

export function trustFrom(returns: number, recoveries: number): Trust {
  const score = returns * TRUST_PER_RETURN + recoveries * TRUST_PER_RECOVERY
  return {
    score,
    returns,
    recoveries,
    tier: TIERS.find((t) => score >= t.min)!.tier,
  }
}

// Both inputs come from the public reports feed, so this is accurate for any
// user, not just the signed-in one. Join requests are deliberately left out:
// RLS only shows you your own, so counting them would score strangers as zero.
export function trustForUser(reports: Report[], userId: string): Trust {
  const returns = reports.filter(
    (r) => r.droppedOffBy === userId && r.ownerId !== userId
  ).length
  const recoveries = reports.filter(
    (r) => r.ownerId === userId && r.status === 'resolved'
  ).length
  return trustFrom(returns, recoveries)
}
export type NextTier = { tier: TrustTier; returnsNeeded: number } | null

// What it would take to reach the next tier, expressed in returns because that
// is the thing a user can choose to do. Null once there is nothing above.
export function nextTier(trust: Trust): NextTier {
  const higher = [...TIERS].reverse().find((t) => t.min > trust.score)
  if (!higher) return null
  return {
    tier: higher.tier,
    returnsNeeded: Math.ceil((higher.min - trust.score) / TRUST_PER_RETURN),
  }
}
