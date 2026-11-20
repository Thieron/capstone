// Source / AI Citation
// Runs GPS polling and search zone alerts at the app root so they work on every screen, not just Profile
// AI Use: Generated with Claude on 2026-11-19
// Prompt: in-app search zone notifications only fire when toggling location access on Profile; move the location check to the root so it runs whenever the app is open

import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useLocationPoll } from '../lib/useLocationPoll'
import { useSearchZoneAlerts } from '../lib/useSearchZoneAlerts'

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
  const { nearby, lastCheck } = useSearchZoneAlerts(coords, updatedAt)

  // TEMP DEBUG: shows up in Metro and in `adb logcat` as ReactNativeJS.
  useEffect(() => {
    if (!updatedAt || !coords) return
    console.log(`[location] reading #${updates} at ${updatedAt.toLocaleTimeString()}: ` +
      `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`)
  }, [updatedAt])
  useEffect(() => { console.log(`[location] polling ${polling ? 'ON' : 'OFF'}`) }, [polling])

  // Remember the Location access switch across app restarts. This used to run
  // inside Profile, so nothing was checked until that tab was opened.
  useEffect(() => {
    AsyncStorage.getItem(LOCATION_KEY).then((v) => { if (v === '1') void start() }).catch(() => { })
  }, [start])

  const setEnabled = useCallback((on: boolean) => {
    AsyncStorage.setItem(LOCATION_KEY, on ? '1' : '0').catch(() => { })
    if (on) void start()
    else stop()
  }, [start, stop])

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
