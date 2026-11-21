// Source / AI Citation
// Helpers for reading and sending in-app notifications stored in Supabase
// AI Use: Generated with Claude on 2026-10-24
// Prompt: create lib/notifications.ts with a notifyUser function that can be added to any action to send a notification to a user
import { supabase } from './supabase'

export type NotificationRow = {
  id: string
  user_id: string
  actor_id: string | null
  type: string
  title: string
  body: string
  report_id: string | null
  read_at: string | null
  created_at: string
}

export type AppNotification = ReturnType<typeof toNotification>

export function toNotification(row: NotificationRow) {
  return {
    id: row.id,
    userId: row.user_id,
    actorId: row.actor_id,
    type: row.type,
    title: row.title,
    body: row.body,
    reportId: row.report_id,
    readAt: row.read_at ? new Date(row.read_at) : null,
    createdAt: new Date(row.created_at),
  }
}

type NotifyInput = {
  userId: string
  type: string
  title: string
  body?: string
  reportId?: string | null
}

// Call this from any action to send a notification to another user.
// Example: await notifyUser({ userId: report.ownerId, type: 'join_request', title: 'Someone joined your search', reportId: report.id })
export async function notifyUser(input: NotifyInput) {
  const { data: { session } } = await supabase.auth.getSession()
  const actor = session?.user.id
  if (!actor) throw new Error('Sign in to send notifications.')
  // Don't notify people about their own actions.
  if (input.userId === actor) return
  const { error } = await supabase.from('notifications').insert({
    user_id: input.userId,
    actor_id: actor,
    type: input.type,
    title: input.title,
    body: input.body ?? '',
    report_id: input.reportId ?? null,
  })
  if (error) throw error
}

// Source / AI Citation
// Sends the signed-in user a notification that they are inside a search zone
// AI Use: Generated with Claude on 2026-11-02
// Prompt: compare the current lat long to the map search zones and if it is in the zone notify users
// notifyUser skips self-notifications on purpose, so this alert inserts directly.
export const SEARCH_ZONE_TYPE = 'search_zone'

export async function notifySearchZone(report: { id: string; title: string; location?: string | null }) {
  const { data: { session } } = await supabase.auth.getSession()
  const me = session?.user.id
  if (!me) throw new Error('Sign in to get search zone alerts.')
  const where = report.location?.trim() ? ` near ${report.location.trim()}` : ' nearby'
  const { error } = await supabase.from('notifications').insert({
    user_id: me,
    actor_id: me,
    type: SEARCH_ZONE_TYPE,
    title: "You're near a lost item",
    body: `${report.title} was lost${where}. Keep an eye out.`.slice(0, 1000),
    report_id: report.id,
  })
  if (error) throw error
}

export async function fetchNotifications() {
  const { data, error } = await supabase.from('notifications').select('*')
    .order('created_at', { ascending: false }).limit(100)
  if (error) throw error
  return (data ?? []).map(toNotification)
}

export async function markNotificationRead(id: string) {
  const { error } = await supabase.from('notifications')
    .update({ read_at: new Date().toISOString() }).eq('id', id).is('read_at', null)
  if (error) throw error
}

// RLS limits this to the signed-in user's notifications.
// Chat messages are skipped: they only show on the Messages page, and are
// read by opening the chat. (Updated with Claude on 2026-11-21.)
export async function markAllNotificationsRead() {
  const { error } = await supabase.from('notifications')
    .update({ read_at: new Date().toISOString() }).is('read_at', null)
    .neq('type', 'chat_message')
  if (error) throw error
}