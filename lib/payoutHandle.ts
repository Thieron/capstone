// Reading and writing the Venmo handle on an account.
//
// The row is only readable by its owner and by somebody on the other side
// of a rewarded report from them, which the user_payouts policy enforces.
// So a miss here is the normal answer for most pairs of people, not an
// error, and nothing in the UI should treat it as one.

import { supabase } from './supabase'

export async function fetchPayoutHandle(userId: string): Promise<string | null> {
  const { data } = await supabase
    .from('user_payouts')
    .select('venmo_handle')
    .eq('user_id', userId)
    .maybeSingle()
  return data?.venmo_handle ?? null
}

/** An empty handle removes the row rather than storing a blank. */
export async function savePayoutHandle(userId: string, handle: string | null): Promise<void> {
  if (!handle) {
    const { error } = await supabase.from('user_payouts').delete().eq('user_id', userId)
    if (error) throw error
    return
  }
  const { error } = await supabase
    .from('user_payouts')
    .upsert({ user_id: userId, venmo_handle: handle, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' })
  if (error) throw error
}
