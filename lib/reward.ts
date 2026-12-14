// An optional reward a poster promises on a lost report.
//
// AI Citation
// AI Use: Written with Claude on 2026-12-14.
//
// Money is held in whole cents everywhere, because a float cannot represent
// most amounts exactly and the error shows up the moment anything is summed
// or compared. Dollars exist only in what a person types and reads.

export const REWARD_MIN_CENTS = 100
export const REWARD_MAX_CENTS = 20000

export const REWARD_MIN_LABEL = '$1'
export const REWARD_MAX_LABEL = '$200'

/** "$25" or "$7.50". Null when no reward is offered. */
export function formatReward(cents: number | null | undefined): string | null {
  if (cents == null || !Number.isFinite(cents) || cents <= 0) return null
  const whole = Math.trunc(cents / 100)
  const part = Math.abs(cents % 100)
  return part === 0 ? `$${whole}` : `$${whole}.${String(part).padStart(2, '0')}`
}

export type RewardInput = { cents: number | null; error: string | null }

/**
 * Reads what someone typed into the reward field. Empty is a valid answer and
 * means no reward, so it is not an error.
 */
export function parseReward(text: string): RewardInput {
  const trimmed = text.trim().replace(/^\$/, '').trim()
  if (!trimmed) return { cents: null, error: null }
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(trimmed)) {
    return { cents: null, error: 'Enter an amount like 25 or 7.50.' }
  }
  // Rounded rather than truncated, so 7.999 cannot silently become 7.99.
  const cents = Math.round(Number(trimmed) * 100)
  if (cents < REWARD_MIN_CENTS) {
    return { cents: null, error: `The smallest reward is ${REWARD_MIN_LABEL}.` }
  }
  if (cents > REWARD_MAX_CENTS) {
    return { cents: null, error: `The largest reward is ${REWARD_MAX_LABEL}.` }
  }
  return { cents, error: null }
}
