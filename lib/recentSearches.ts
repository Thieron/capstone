import AsyncStorage from '@react-native-async-storage/async-storage'

// The last few things someone searched for, on this device only.
//
// AI Citation
// AI Use: Written with Claude on 2026-11-30.
//
// Not on the account. What you looked for is a device habit rather than
// something worth syncing, and keeping it local means it needs no table, no
// policy and no decision about who else can read it.

const KEY = 'pinit.recentSearches'
const LIMIT = 5

export async function loadRecentSearches(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY)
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
export async function rememberSearch(query: string): Promise<string[]> {
  const trimmed = query.trim()
  if (!trimmed) return loadRecentSearches()
  try {
    const existing = await loadRecentSearches()
    const next = [
      trimmed,
      ...existing.filter((entry) => entry.toLowerCase() !== trimmed.toLowerCase()),
    ].slice(0, LIMIT)
    await AsyncStorage.setItem(KEY, JSON.stringify(next))
    return next
  } catch {
    return loadRecentSearches()
  }
}

export async function clearRecentSearches(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEY)
  } catch {
    // Nothing to tell the person. The list is a convenience.
  }
}
