import AsyncStorage from '@react-native-async-storage/async-storage'
import { Platform } from 'react-native'
import * as Notifications from 'expo-notifications'
import { fetchPushLevel } from './notificationSettings'

// A lost report dies after 24 hours and nothing warned the owner, so posts
// vanished silently. This schedules a reminder a few hours before, with
// enough time left to extend it.
//
// Deliberately a local notification rather than a server push. The database
// would need a scheduled job to find expiring reports, which means pg_cron
// and a second path through the push pipeline Thieron built. A reminder
// about your own report only needs to reach your own phone, and the OS will
// deliver it whether or not the app is running.
//
// Found items are never scheduled. They do not expire, because nobody is out
// searching against a clock.

// Far enough ahead to do something about it, close enough that the report
// has had most of its life first.
const LEAD_MS = 4 * 60 * 60 * 1000

const KEY = 'pinit.expiryReminders'

// reportId -> the OS notification id, so a reminder can be cancelled when
// the report is extended, resolved or deleted.
type Scheduled = Record<string, string>

async function read(): Promise<Scheduled> {
  try {
    const raw = await AsyncStorage.getItem(KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : null
    return parsed && typeof parsed === 'object' ? (parsed as Scheduled) : {}
  } catch {
    return {}
  }
}

async function write(map: Scheduled) {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(map))
  } catch {
    // Worst case a stale id lingers, which cancels harmlessly later.
  }
}

export async function cancelExpiryReminder(reportId: string): Promise<void> {
  const map = await read()
  const id = map[reportId]
  if (!id) return
  delete map[reportId]
  await write(map)
  await Notifications.cancelScheduledNotificationAsync(id).catch(() => { })
}

// The one entry point callers use. Takes a report after any lifecycle change
// and works out whether it should have a reminder, so no caller has to
// remember that resolving cancels and extending reschedules.
export async function syncExpiryReminder(report: {
  id: string
  title: string
  expiresAt: Date
  kind: 'lost' | 'found'
  status: 'active' | 'ready_for_pickup' | 'resolved'
}): Promise<void> {
  if (report.kind !== 'lost' || report.status !== 'active') {
    await cancelExpiryReminder(report.id)
    return
  }
  await scheduleExpiryReminder(report)
}

export async function scheduleExpiryReminder(report: {
  id: string
  title: string
  expiresAt: Date
  kind: 'lost' | 'found'
}): Promise<void> {
  // Web has no scheduled local notifications worth relying on, and a found
  // item has no clock.
  if (Platform.OS === 'web' || report.kind !== 'lost') return

  // Always clear first, so extending a report moves its reminder rather than
  // leaving the old one to fire at the old time.
  await cancelExpiryReminder(report.id)

  const fireAt = report.expiresAt.getTime() - LEAD_MS
  // Already inside the window, or the report is expired. Nothing useful to
  // say, and scheduling in the past fires immediately.
  if (fireAt <= Date.now() + 60_000) return

  // Respects the same setting as every other push. 'messages' means they
  // asked for messages only, so this is not wanted either.
  const level = await fetchPushLevel().catch(() => 'all' as const)
  if (level !== 'all') return

  const granted = await Notifications.getPermissionsAsync()
    .then((p) => p.granted)
    .catch(() => false)
  if (!granted) return

  try {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Your search is ending soon',
        body: `“${report.title}” expires in about 4 hours. Extend it to keep people looking.`,
        data: { type: 'report_expiring', reportId: report.id },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(fireAt),
      },
    })
    const map = await read()
    map[report.id] = id
    await write(map)
  } catch {
    // A reminder that fails to schedule should never stop a report posting.
  }
}
