// Source / AI Citation
// TEMP DEBUG: floating panel showing when GPS readings happen and what the search zone check decided
// AI Use: Generated with Claude on 2026-11-20
// Prompt: add something to temporarily see when location data is collected and if it is responding to the location access switch to debug this issue

import { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useLocationAccess } from '../context/LocationContext'
import { BG_DEBUG_KEY } from '../lib/backgroundLocation'

// Remove this component (and its line in app/_layout.tsx) once location alerts
// are confirmed working.
export default function LocationDebugOverlay() {
  const { enabled, backgroundOn, error, debug, showDebug } = useLocationAccess()
  const insets = useSafeAreaInsets()

  // Re-render every second so "Xs ago" counts up between readings, and pick up
  // the background task's last run, which it can only leave in AsyncStorage.
  const [, tick] = useState(0)
  const [bg, setBg] = useState<{ at: number; result: string } | null>(null)
  useEffect(() => {
    const id = setInterval(() => {
      tick((n) => n + 1)
      AsyncStorage.getItem(BG_DEBUG_KEY)
        .then((v) => setBg(v ? JSON.parse(v) : null))
        .catch(() => { })
    }, 1000)
    return () => clearInterval(id)
  }, [])

  // Hidden unless "Show location debug" is on in Profile.
  if (!showDebug) return null

  const ago = debug.updatedAt
    ? `${Math.round((Date.now() - debug.updatedAt.getTime()) / 1000)}s ago`
    : 'never'

  return (
    // pointerEvents none: taps go straight through to the screen underneath.
    <View pointerEvents="none" style={[styles.panel, { top: insets.top + 4 }]}>
      <Text style={[styles.line, { color: enabled ? '#7CFC8A' : '#FF8A8A' }]}>
        LOCATION DEBUG · switch {enabled ? 'ON' : 'OFF'}
      </Text>
      <Text style={styles.line}>
        reading #{debug.updates} · {debug.updatedAt?.toLocaleTimeString() ?? '-'} ({ago})
      </Text>
      <Text style={styles.line}>
        {debug.coords
          ? `${debug.coords.latitude.toFixed(5)}, ${debug.coords.longitude.toFixed(5)}`
          : 'no coordinates yet'}
      </Text>
      <Text style={styles.line}>
        in zones: {debug.nearby.length ? debug.nearby.join(', ') : 'none'}
      </Text>
      <Text style={styles.line}>last check: {debug.lastCheck}</Text>
      <Text style={[styles.line, { color: backgroundOn ? '#7CFC8A' : '#FFD27A' }]}>
        background: {backgroundOn ? 'ON' : 'OFF (needs "Allow all the time")'}
      </Text>
      <Text style={styles.line}>
        last bg run: {bg
          ? `${new Date(bg.at).toLocaleTimeString()} (${Math.round((Date.now() - bg.at) / 1000)}s ago)\n${bg.result}`
          : 'never'}
      </Text>
      {error ? <Text style={[styles.line, { color: '#FF8A8A' }]}>error: {error}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: 8,
    right: 8,
    padding: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    zIndex: 9999,
    elevation: 9999,
  },
  line: { color: '#FFFFFF', fontSize: 11, fontFamily: 'monospace' },
})
