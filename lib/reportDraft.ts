import AsyncStorage from '@react-native-async-storage/async-storage'

// A half-finished report survives leaving the screen. Three steps means three
// chances to tab away, take a call or lose the app to the background, and
// losing nine fields of typing to any of those is the worst thing this form
// can do to someone.
//
// The photo is deliberately left out. Uploading needs the base64, which is
// megabytes, and storing only the file URI would restore a photo that cannot
// actually be posted. Better to restore the words and let the photo be
// retaken than to restore something broken.

const KEY = 'pinit.reportDraft'

export type ReportDraft = {
  step: number
  title: string
  description: string
  location: string
  building: string
  floor: string
  room: string
  locationMode: string
  kind: string
  heldAt: string
  reward: string
  venmo: string
  latitude: number | null
  longitude: number | null
  radius: number
  visibility: string
  savedAt: number
}

// A draft older than this is more likely to be forgotten than wanted.
const MAX_AGE_MS = 24 * 60 * 60 * 1000

export async function loadDraft(): Promise<ReportDraft | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY)
    if (!raw) return null
    const draft = JSON.parse(raw) as ReportDraft
    if (typeof draft?.savedAt !== 'number') return null
    if (Date.now() - draft.savedAt > MAX_AGE_MS) {
      await clearDraft()
      return null
    }
    return draft
  } catch {
    return null
  }
}

export async function saveDraft(draft: Omit<ReportDraft, 'savedAt'>): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify({ ...draft, savedAt: Date.now() }))
  } catch {
    // Best effort. A draft that fails to save should never block typing.
  }
}

export async function clearDraft(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEY)
  } catch {
    // Nothing useful to do, and the age check above will retire it anyway.
  }
}

// Worth keeping only if the person actually put something in. An untouched
// form that happens to have a default radius is not a draft.
export function worthSaving(d: Omit<ReportDraft, 'savedAt'>): boolean {
  return !!(
    d.title.trim() ||
    d.description.trim() ||
    d.location.trim() ||
    d.heldAt.trim() ||
    d.building.trim() ||
    d.floor.trim() ||
    d.room.trim() ||
    d.latitude != null
  )
}
