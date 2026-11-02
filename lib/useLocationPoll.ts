// Source / AI Citation
// Hook that reads the user's GPS position on a fixed interval (default 15 s)
// AI Use: Generated with Claude on 2026-11-01
// Prompt: create a ui component that retrieves the users gps location as a test; check the users gps location every 15 seconds

import { useCallback, useEffect, useRef, useState } from 'react'
import * as Location from 'expo-location'

export const POLL_INTERVAL_MS = 15_000

export type PolledCoords = {
  latitude: number
  longitude: number
}

// watchPositionAsync's timeInterval is Android-only, so a plain interval
// around getCurrentPositionAsync gives the same cadence on Android, iOS and web.
export function useLocationPoll(intervalMs = POLL_INTERVAL_MS) {
  const [coords, setCoords] = useState<PolledCoords | null>(null)
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)
  const [updates, setUpdates] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [polling, setPolling] = useState(false)

  const timer = useRef<ReturnType<typeof setInterval> | null>(null)
  const inFlight = useRef(false)
  const mounted = useRef(true)

  const read = useCallback(async () => {
    // Indoor fixes can take several seconds; skip a tick rather than stack calls.
    if (inFlight.current) return
    inFlight.current = true
    try {
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
      if (!mounted.current) return
      setCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude })
      // Use the time of this check, not pos.timestamp: when the user hasn't moved,
      // the OS/browser can return the same cached fix, so its timestamp never changes.
      setUpdatedAt(new Date())
      setUpdates((n) => n + 1)
      setError(null)
    } catch (err) {
      if (mounted.current) setError(err instanceof Error ? err.message : String(err))
    } finally {
      inFlight.current = false
    }
  }, [])

  const stop = useCallback(() => {
    if (timer.current) clearInterval(timer.current)
    timer.current = null
    if (mounted.current) setPolling(false)
  }, [])

  const start = useCallback(async () => {
    if (timer.current) return
    setError(null)
    try {
      const { status } = await Location.requestForegroundPermissionsAsync()
      if (!mounted.current) return
      if (status !== Location.PermissionStatus.GRANTED) {
        setError('Location permission was not granted.')
        return
      }
    } catch (err) {
      if (mounted.current) setError(err instanceof Error ? err.message : String(err))
      return
    }
    // Guard against a double tap while the permission prompt was open.
    if (timer.current) return
    setPolling(true)
    void read()
    timer.current = setInterval(() => void read(), intervalMs)
  }, [intervalMs, read])

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      if (timer.current) clearInterval(timer.current)
      timer.current = null
    }
  }, [])

  return { coords, updatedAt, updates, error, polling, start, stop }
}
