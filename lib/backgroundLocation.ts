// Source / AI Citation
// Background location task: checks search zones against the server while the app is closed and inserts alerts that the push trigger delivers
// AI Use: Generated with Claude on 2026-11-20
// Prompt: make search zone notifications work while the app is closed, in the background, including reports created after the app was last opened

import { Platform } from 'react-native'
import * as Location from 'expo-location'
import * as TaskManager from 'expo-task-manager'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { supabase } from './supabase'
import { SEARCH_RADIUS_M, distanceMeters, type Coordinate } from './campus'
import { SEARCH_ZONE_TYPE, notifySearchZone } from './notifications'
import { reportError } from './reports'

export const BACKGROUND_LOCATION_TASK = 'pinit-search-zone-location'

// A search runs for 24 h and each extension adds another 24 h. Matches useSearchZoneAlerts.
const PERIOD_MS = 24 * 60 * 60 * 1000

// TEMP DEBUG: the last background run, read by LocationDebugOverlay. AsyncStorage
// because the task can run with no React tree mounted.
export const BG_DEBUG_KEY = 'debug.backgroundLocation'

const backgroundSupported = Platform.OS === 'android' || Platform.OS === 'ios'

type ZoneReport = {
  id: string
  title: string
  location: string | null
  latitude: number
  longitude: number
  expires_at: string
}

// Asks the server, not the in-memory list, so reports posted while the app was
// closed are included. RLS limits it to reports this user may see.
async function checkZones(here: Coordinate): Promise<string[]> {
  const { data: { session } } = await supabase.auth.getSession()
  const me = session?.user.id
  if (!me) return ['not signed in, no alerts']

  // Rough bounding box first so the query only returns nearby pins.
  const latDelta = SEARCH_RADIUS_M / 111_320
  const lngDelta = SEARCH_RADIUS_M / (111_320 * Math.cos((here.latitude * Math.PI) / 180))
  const { data, error } = await supabase
    .from('lost_reports')
    .select('id, title, location, latitude, longitude, expires_at')
    .eq('status', 'active')
    .neq('owner_id', me)
    .gt('expires_at', new Date().toISOString())
    .gte('latitude', here.latitude - latDelta)
    .lte('latitude', here.latitude + latDelta)
    .gte('longitude', here.longitude - lngDelta)
    .lte('longitude', here.longitude + lngDelta)
  if (error) throw error

  const inside = ((data ?? []) as ZoneReport[]).filter((r) =>
    distanceMeters(here, { latitude: r.latitude, longitude: r.longitude }) <= SEARCH_RADIUS_M
  )
  if (!inside.length) return ['inside 0 zones']

  const decisions: string[] = []
  for (const report of inside) {
    // Same once-per-search-period rule as the foreground check, read from the server.
    const periodStart = new Date(new Date(report.expires_at).getTime() - PERIOD_MS).toISOString()
    const { data: existing, error: lookupError } = await supabase
      .from('notifications')
      .select('id')
      .eq('user_id', me)
      .eq('type', SEARCH_ZONE_TYPE)
      .eq('report_id', report.id)
      .gte('created_at', periodStart)
      .limit(1)
    if (lookupError) throw lookupError
    if (existing?.length) { decisions.push(`skip "${report.title}": already alerted this 24h period`); continue }

    // Inserting the row is enough: the notifications_push trigger sends the push.
    await notifySearchZone(report)
    decisions.push(`ALERT sent for "${report.title}"`)
  }
  return decisions
}

// Must run at module load (imported from app/_layout.tsx), not inside a
// component: when Android wakes the app for a location update, nothing is mounted.
if (backgroundSupported && !TaskManager.isTaskDefined(BACKGROUND_LOCATION_TASK)) {
  TaskManager.defineTask<{ locations: Location.LocationObject[] }>(
    BACKGROUND_LOCATION_TASK,
    async ({ data, error }) => {
      let result: string
      if (error) {
        result = `task error: ${error.message}`
      } else {
        // Updates can arrive batched; only the newest position matters.
        const latest = data?.locations?.[data.locations.length - 1]
        if (!latest) return
        try {
          const here = { latitude: latest.coords.latitude, longitude: latest.coords.longitude }
          result = (await checkZones(here)).join('\n') +
            `\n@ ${here.latitude.toFixed(5)}, ${here.longitude.toFixed(5)}`
        } catch (err) {
          result = `check FAILED: ${reportError(err)}`
        }
      }
      console.log(`[bg-location] ${result.replace(/\n/g, ' | ')}`) // TEMP DEBUG
      await AsyncStorage.setItem(BG_DEBUG_KEY, JSON.stringify({ at: Date.now(), result })).catch(() => { }) // TEMP DEBUG
    }
  )
}

export async function isBackgroundLocationRunning() {
  if (!backgroundSupported) return false
  try {
    return await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK)
  } catch {
    // Expo Go on Android has no TaskManager.
    return false
  }
}

// Starts background updates if "Allow all the time" is already granted. Never
// prompts, so it is safe to call on launch. Returns whether it is running.
export async function startBackgroundLocationIfAllowed() {
  if (!backgroundSupported) return false
  try {
    const { status } = await Location.getBackgroundPermissionsAsync()
    if (status !== Location.PermissionStatus.GRANTED) return false
    if (!(await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK))) {
      await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
        accuracy: Location.Accuracy.Balanced,
        // No movement requirement: a report can be posted around someone who is
        // sitting still, and this task is the only thing alerting while it runs.
        //for the sake of testing set to 0 but may need to change back later 
        distanceInterval: 0,
        timeInterval: 30_000,
        // Android requires a visible notification for background location.
        foregroundService: {
          notificationTitle: 'PinIt is watching for lost items',
          notificationBody: "You'll get an alert when you walk near a search zone.",
          notificationColor: '#E57200',
        },
      })
    }
    return true
  } catch (err) {
    console.warn('Background location failed to start:', reportError(err))
    return false
  }
}

// Shows the "Allow all the time" request (Android 11+ opens system settings),
// then starts updates if granted. Foreground permission must already be granted.
export async function requestBackgroundLocation() {
  if (!backgroundSupported) return false
  try {
    const { status } = await Location.requestBackgroundPermissionsAsync()
    if (status !== Location.PermissionStatus.GRANTED) return false
  } catch (err) {
    console.warn('Background location permission failed:', reportError(err))
    return false
  }
  return startBackgroundLocationIfAllowed()
}

export async function stopBackgroundLocation() {
  if (!(await isBackgroundLocationRunning())) return
  await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK).catch(() => { })
}
