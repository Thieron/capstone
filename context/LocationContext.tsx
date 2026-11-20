// Source / AI Citation
// Runs GPS polling and search zone alerts at the app root so they work on every screen, and starts background location so alerts keep coming with the app closed
// AI Use: Generated with Claude on 2026-11-19, background location added 2026-11-20
// Prompt: in-app search zone notifications only fire when toggling location access on Profile; move the location check to the root so it runs whenever the app is open. Then: make the alerts work while the app is closed

import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react'
import { Alert, AppState } from 'react-native'
import * as Location from 'expo-location'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useLocationPoll } from '../lib/useLocationPoll'
import { useSearchZoneAlerts } from '../lib/useSearchZoneAlerts'
import {
  requestBackgroundLocation,
  startBackgroundLocationIfAllowed,
  stopBackgroundLocation,
} from '../lib/backgroundLocation'

const LOCATION_KEY = 'settings.locationAccess'

// TEMP DEBUG: raw state for LocationDebugOverlay.
export type LocationDebug = {
  coords: { latitude: number; longitude: number } | null
  updatedAt: Date | null
  updates: number
  nearby: string[]
  lastCheck: string
}

type LocationContextType = {
  // True while GPS is being polled, which is what the Profile switch shows.
  enabled: boolean
  // True while the background task is running ("Allow all the time" granted).
  backgroundOn: boolean
  error: string | null
  setEnabled: (on: boolean) => void
  debug: LocationDebug // TEMP DEBUG
  // TEMP DEBUG: whether LocationDebugOverlay is drawn, set from Profile.
  showDebug: boolean
  setShowDebug: (on: boolean) => void
}

const DEBUG_KEY = 'settings.locationDebug' // TEMP DEBUG

const LocationContext = createContext<LocationContextType | null>(null)

// Must sit inside ReportsProvider and NotificationsProvider, which the zone
// check reads from.
export function LocationProvider({ children }: { children: ReactNode }) {
  const { coords, updatedAt, updates, polling, error, start, stop } = useLocationPoll()
  const [backgroundOn, setBackgroundOn] = useState(false)
  // While the background task runs it sends the alerts, in the foreground too.
  const { nearby, lastCheck } = useSearchZoneAlerts(coords, updatedAt, !backgroundOn)

  // TEMP DEBUG: shows up in Metro and in `adb logcat` as ReactNativeJS.
  useEffect(() => {
    if (!updatedAt || !coords) return
    console.log(`[location] reading #${updates} at ${updatedAt.toLocaleTimeString()}: ` +
      `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`)
  }, [updatedAt])
  useEffect(() => { console.log(`[location] polling ${polling ? 'ON' : 'OFF'}`) }, [polling])

  // Remember the Location access switch across app restarts. Background updates
  // restart only if "Allow all the time" was already granted; launch never prompts.
  useEffect(() => {
    AsyncStorage.getItem(LOCATION_KEY).then(async (v) => {
      if (v !== '1') return
      void start()
      setBackgroundOn(await startBackgroundLocationIfAllowed())
    }).catch(() => { })
  }, [start])

  // Someone may grant "Allow all the time" in system settings and come back.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return
      AsyncStorage.getItem(LOCATION_KEY).then(async (v) => {
        if (v === '1') setBackgroundOn(await startBackgroundLocationIfAllowed())
      }).catch(() => { })
    })
    return () => sub.remove()
  }, [])

  const askForBackground = useCallback(async () => {
    // Background permission needs foreground permission first.
    const fg = await Location.getForegroundPermissionsAsync()
    if (fg.status !== Location.PermissionStatus.GRANTED) return
    if (await startBackgroundLocationIfAllowed()) { setBackgroundOn(true); return }
    // Android 11+ sends people to system settings for this, so say why first.
    Alert.alert(
      'Alerts with the app closed',
      'To alert you when you walk near a lost item while PinIt is closed, choose ' +
        '"Allow all the time" on the next screen. PinIt only uses this to check for nearby search zones.',
      [
        { text: 'Not now', style: 'cancel' },
        { text: 'Continue', onPress: () => { void requestBackgroundLocation().then(setBackgroundOn) } },
      ]
    )
  }, [])

  const setEnabled = useCallback((on: boolean) => {
    AsyncStorage.setItem(LOCATION_KEY, on ? '1' : '0').catch(() => { })
    if (on) {
      void start().then(askForBackground)
    } else {
      stop()
      void stopBackgroundLocation()
      setBackgroundOn(false)
    }
  }, [start, stop, askForBackground])

  // TEMP DEBUG: debug panel switch, remembered across restarts. Off by default.
  const [showDebug, setShowDebugState] = useState(false)
  useEffect(() => {
    AsyncStorage.getItem(DEBUG_KEY).then((v) => setShowDebugState(v === '1')).catch(() => { })
  }, [])
  const setShowDebug = useCallback((on: boolean) => {
    setShowDebugState(on)
    AsyncStorage.setItem(DEBUG_KEY, on ? '1' : '0').catch(() => { })
  }, [])

  return (
    <LocationContext.Provider value={{
      enabled: polling,
      backgroundOn,
      error,
      setEnabled,
      debug: { coords, updatedAt, updates, nearby, lastCheck }, // TEMP DEBUG
      showDebug, // TEMP DEBUG
      setShowDebug, // TEMP DEBUG
    }}>
      {children}
    </LocationContext.Provider>
  )
}

export function useLocationAccess() {
  const ctx = useContext(LocationContext)
  if (!ctx) throw new Error('useLocationAccess must be used inside LocationProvider')
  return ctx
}
