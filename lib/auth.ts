import { Platform } from 'react-native'
import googleSignin from './googleSignin'
import { supabase } from './supabase'

export const UVA_DOMAIN = '@virginia.edu'

// The domain rule is for signing up with an address only. Google accounts are
// deliberately exempt, so a gmail.com login still works the way it always has.
export function isUvaEmail(email: string | null | undefined) {
  return !!email && email.trim().toLowerCase().endsWith(UVA_DOMAIN)
}

// One sign-out, shared by Profile and the drawer. Clearing the native Google
// session is what makes the account picker appear next time instead of
// silently signing the same person straight back in. It is skipped on web and
// in Expo Go, and a failure there is ignored because the user may never have
// used Google in the first place.
export async function signOut() {
  await googleSignin?.GoogleSignin.signOut().catch(() => { })
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export async function signInWithEmail(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  })
  if (error) throw error
}

// The name goes into user_metadata as full_name, which is the field every
// other screen already reads and the one the owner_name trigger copies onto
// reports. Without it an email signup shows up everywhere as "Unknown user".
export async function signUpWithEmail(name: string, email: string, password: string) {
  const address = email.trim()
  if (!isUvaEmail(address)) {
    throw new Error(`Use your ${UVA_DOMAIN} address to sign up.`)
  }
  const { data, error } = await supabase.auth.signUp({
    email: address,
    password,
    options: { data: { full_name: name.trim() } },
  })
  if (error) throw error
  // No session back means Supabase is set to confirm addresses first.
  return { needsConfirmation: !data.session }
}

export async function sendPasswordReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim())
  if (error) throw error
}

export async function signInWithGoogle() {
  if (Platform.OS === 'web') {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (error) throw error
    return
  }

  if (!googleSignin) {
    throw new Error('Google sign-in needs a development build, not Expo Go.')
  }
  const { GoogleSignin, isSuccessResponse } = googleSignin
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true })
  const response = await GoogleSignin.signIn()
  // Closing the account picker is not an error.
  if (!isSuccessResponse(response)) return

  const idToken = response.data.idToken
  if (!idToken) throw new Error('Google did not return an ID token.')

  const { error } = await supabase.auth.signInWithIdToken({
    provider: 'google',
    token: idToken,
  })
  if (error) throw error
}
