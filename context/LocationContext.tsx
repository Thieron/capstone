// Source / AI Citation
// Runs GPS polling and search zone alerts at the app root so they work on every screen, not just Profile
// AI Use: Generated with Claude on 2026-11-19
// Prompt: in-app search zone notifications only fire when toggling location access on Profile; move the location check to the root so it runs whenever the app is open

import { createContext, useCallback, useContext, useEffect, ReactNode } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useLocationPoll } from '../lib/useLocationPoll'
import { useSearchZoneAlerts } from '../lib/useSearchZoneAlerts'

const LOCATION_KEY = 'settings.locationAccess'

type LocationContextType = {
  // True while GPS is being polled, which is what the Profile switch shows.
  enabled: boolean
  error: string | null
  setEnabled: (on: boolean) => void
}

const LocationContext = createContext<LocationContextType | null>(null)

// Must sit inside ReportsProvider and NotificationsProvider, which the zone
// check reads from.
export function LocationProvider({ children }: { children: ReactNode }) {
  const { coords, updatedAt, polling, error, start, stop } = useLocationPoll()
  useSearchZoneAlerts(coords, updatedAt)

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

  return (
    <LocationContext.Provider value={{ enabled: polling, error, setEnabled }}>
      {children}
    </LocationContext.Provider>
  )
}

export function useLocationAccess() {
  const ctx = useContext(LocationContext)
  if (!ctx) throw new Error('useLocationAccess must be used inside LocationProvider')
  return ctx
}
