import { Platform, Share } from 'react-native'

// Where a shared link points.
//
// On web the app knows its own origin, so a link shared from localhost
// points at localhost and one shared from a deployed site points at the
// deployed site, with nothing to keep in step by hand.
//
// Native has no origin of its own. It used to fall back to localhost:8081,
// which meant every link shared from a phone was dead on arrival: the only
// device it could possibly open on was the one running the dev server.
//
// So, in order: a public origin if one is configured, otherwise the app's
// own scheme. A blue-09:// link opens the item for anyone who has PinIt
// installed, which is strictly better than a localhost link that opens for
// nobody. Set EXPO_PUBLIC_WEB_ORIGIN once the web build is hosted and every
// shared link becomes an ordinary URL that works for everybody.
const PUBLIC_ORIGIN = (process.env.EXPO_PUBLIC_WEB_ORIGIN ?? '').trim().replace(/\/+$/, '')

export const APP_SCHEME = 'blue-09'

export function reportUrl(reportId: string) {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/item/${reportId}`
  }
  if (PUBLIC_ORIGIN) return `${PUBLIC_ORIGIN}/item/${reportId}`
  return `${APP_SCHEME}://item/${reportId}`
}

/** True when a shared link only opens for someone who already has the app. */
export function linkNeedsApp() {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin) return false
  return !PUBLIC_ORIGIN
}

// shared  the OS or browser sheet took it
// copied  no share sheet here, so the link went to the clipboard instead
// dismissed  the sheet opened and was closed without sharing
// failed  nothing happened and the caller should say so
export type ShareOutcome = 'shared' | 'copied' | 'dismissed' | 'failed'

export async function shareReport(reportId: string, title: string): Promise<ShareOutcome> {
  const url = reportUrl(reportId)

  if (Platform.OS !== 'web') {
    try {
      // message carries the url too, because Android ignores the url field.
      // Say so when the link only opens in the app, rather than letting
      // somebody tap a blue-09:// link they cannot use and conclude the
      // app is broken.
      const note = linkNeedsApp() ? '\n\nOpens in the PinIt app.' : ''
      const result = await Share.share({ message: `${title} on PinIt\n${url}${note}`, url, title })
      return result.action === Share.dismissedAction ? 'dismissed' : 'shared'
    } catch {
      return 'failed'
    }
  }

  // react-native-web does not implement Share, so this uses the browser's own
  // sheet where there is one and the clipboard where there is not. Both need
  // a secure context, which localhost counts as.
  const nav = typeof navigator !== 'undefined' ? navigator : undefined
  if (nav && typeof nav.share === 'function') {
    try {
      await nav.share({ title, text: `${title} on PinIt`, url })
      return 'shared'
    } catch {
      // Cancelling the sheet rejects, and so does a blocked share. Neither is
      // worth an error message.
      return 'dismissed'
    }
  }

  try {
    await nav?.clipboard?.writeText(url)
    return 'copied'
  } catch {
    // The async clipboard needs the document focused and permission granted,
    // and refuses in plenty of ordinary cases. The old selection based copy
    // has neither requirement, so it is the last thing tried before giving up.
    return copyBySelection(url) ? 'copied' : 'failed'
  }
}

function copyBySelection(text: string): boolean {
  if (typeof document === 'undefined') return false
  try {
    const field = document.createElement('textarea')
    field.value = text
    // Off screen rather than hidden: a field with no layout cannot be
    // selected, and an unselected field cannot be copied.
    field.setAttribute('readonly', '')
    field.style.position = 'fixed'
    field.style.top = '-1000px'
    field.style.opacity = '0'
    document.body.appendChild(field)
    field.select()
    field.setSelectionRange(0, text.length)
    const copied = document.execCommand('copy')
    document.body.removeChild(field)
    return copied
  } catch {
    return false
  }
}

// A blank message with the listing in it. There is deliberately no recipient:
// PinIt never exposes a poster's email address, so this is for sending the
// listing to someone you think might recognise the item.
export function emailReportUrl(reportId: string, title: string, description: string) {
  const body = `${description}\n\n${reportUrl(reportId)}`
  return `mailto:?subject=${encodeURIComponent(`Lost on Grounds: ${title}`)}&body=${encodeURIComponent(body)}`
}
