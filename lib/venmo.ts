// Venmo handles and the charge link that uses them.
//
// The link is https://venmo.com/<handle>?txn=charge&..., not venmo://.
// An https link is a universal link: it opens the Venmo app when the app
// is installed and falls back to venmo.com in a browser when it is not.
// The custom scheme does neither, and on iOS it would need the scheme
// declared in the native build before it could even be probed.
//
// txn=charge means the finder is asking, not taking. Venmo shows the
// poster the request and waits for them to approve it. PinIt is a link,
// and nothing more than a link.

/** Venmo usernames are 5 to 30 of letters, digits, hyphen and underscore. */
const HANDLE = /^[A-Za-z0-9_-]{5,30}$/

/** Strips a leading @ and the venmo.com prefix people paste by habit. */
export function normaliseHandle(text: string): string {
  return text
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?venmo\.com\/(u\/)?/i, '')
    .replace(/^@/, '')
    .replace(/[/?#].*$/, '')
}

export function parseHandle(text: string): { handle: string | null; error: string | null } {
  const handle = normaliseHandle(text)
  if (!handle) return { handle: null, error: null }
  if (!HANDLE.test(handle)) {
    return { handle: null, error: 'Venmo usernames are 5 to 30 letters, numbers, - or _.' }
  }
  return { handle, error: null }
}

/**
 * A pre-filled request for the reward. We cannot verify the handle exists,
 * so the person tapping this sees the Venmo screen before anything is sent.
 */
export function venmoChargeUrl(handle: string, cents: number, itemTitle: string): string {
  const amount = (cents / 100).toFixed(2)
  const note = `PinIt reward for ${itemTitle}`.slice(0, 200)
  return (
    `https://venmo.com/${encodeURIComponent(handle)}` +
    `?txn=charge&amount=${amount}&note=${encodeURIComponent(note)}`
  )
}

/**
 * A pre-filled payment. The owner sending the reward they promised, which
 * is the way round this normally goes: the person who owes initiates.
 */
export function venmoPayUrl(handle: string, cents: number, itemTitle: string): string {
  const amount = (cents / 100).toFixed(2)
  const note = `PinIt reward for ${itemTitle}`.slice(0, 200)
  return (
    `https://venmo.com/${encodeURIComponent(handle)}` +
    `?txn=pay&amount=${amount}&note=${encodeURIComponent(note)}`
  )
}
