import googleSignin from './googleSignin'
import { supabase } from './supabase'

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
