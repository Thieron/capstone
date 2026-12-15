import AsyncStorage from '@react-native-async-storage/async-storage'

// The last few things someone searched for, on this device only.
//
// AI Citation
// AI Use: Written with Claude on 2026-11-30.
//
// Not on the account. What you looked for is a device habit rather than
// something worth syncing, and keeping it local means it needs no table, no
// policy and no decision about who else can read it.
//
// Local does not mean shared, though. These used to sit under one key for
// the whole device, so two people signing into the same phone saw each
// other's searches. The key now carries the user id, and a signed-out
// visitor gets a guest list of their own.

const LIMIT = 5

const keyFor = (userId: string | null) =>
  userId ? `pinit.recentSearches.${userId}` : 'pinit.recentSearches.guest'

export async function loadRecentSearches(userId: string | null): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(keyFor(userId))
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((entry): entry is string => typeof entry === 'string').slice(0, LIMIT)
  } catch {
    // A corrupt or unreadable list is not worth surfacing. No history is a
    // perfectly good state for this feature to be in.
    return []
  }
}

// Most recent first, no duplicates, case-insensitively. Searching for the
// same thing twice should move it to the top rather than list it twice.
export async function rememberSearch(userId: string | null, query: string): Promise<string[]> {
  const trimmed = query.trim()
  if (!trimmed) return loadRecentSearches(userId)
  try {
    const existing = await loadRecentSearches(userId)
    const next = [
      trimmed,
      ...existing.filter((entry) => entry.toLowerCase() !== trimmed.toLowerCase()),
    ].slice(0, LIMIT)
    await AsyncStorage.setItem(keyFor(userId), JSON.stringify(next))
    return next
  } catch {
    return loadRecentSearches(userId)
  }
}

export async function clearRecentSearches(userId: string | null): Promise<void> {
  try {
    await AsyncStorage.removeItem(keyFor(userId))
  } catch {
    // Nothing to tell the person. The list is a convenience.
  }
}
