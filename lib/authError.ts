import { supabase } from './supabase'

// A signed, unexpired access token is not the same thing as a live session.
//
// PostgREST and Storage only verify the token's signature and expiry, so they
// keep accepting it. The auth server does one more check, matching the
// session_id claim against auth.sessions, and that row can be gone while the
// token still looks fine. Signing in to the same account elsewhere is the
// usual way it happens.
//
// The result is a client that reads normally and fails only when it tries to
// write to the account, with "Auth session missing", which tells the person
// nothing they can act on. These two helpers turn that into an honest ending.

const GONE_CODES = ['session_not_found', 'refresh_token_not_found', 'session missing']

export const SESSION_GONE_MESSAGE = 'Your session ended. Sign in again to save changes.'

export function isSessionGone(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const { code, name, message } = error as Record<string, unknown>
  if (name === 'AuthSessionMissingError') return true
  const haystack = [code, name, message]
    .filter((value): value is string => typeof value === 'string')
    .join(' ')
    .toLowerCase()
  return GONE_CODES.some((needle) => haystack.includes(needle))
}

// Local scope on purpose. The server session is already gone, so asking the
// server to end it just fails again; this clears what the client is holding
// and lets onAuthStateChange route back to sign-in.
export async function endDeadSession(): Promise<void> {
  try {
    await supabase.auth.signOut({ scope: 'local' })
  } catch {
    // Nothing useful to do. The session was already unusable.
  }
}
