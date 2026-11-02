// Source / AI Citation
// Test card that shows the user's GPS position, refreshed every 15 s
// AI Use: Generated with Claude on 2026-11-01
// Prompt: create a ui component that retrieves the users gps location as a test; check the users gps location every 15 seconds

import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { POLL_INTERVAL_MS, useLocationPoll } from '../lib/useLocationPoll'
import { useSearchZoneAlerts } from '../lib/useSearchZoneAlerts'
import { colors, layout } from '../theme/colors'
import { font } from '../theme/type'

export default function LocationTest() {
  const { coords, updatedAt, updates, error, polling, start, stop } = useLocationPoll()
  // Source / AI Citation
  // Checks each reading against the search zones and sends a notification when inside one
  // AI Use: Generated with Claude on 2026-11-02
  // Prompt: compare the current lat long to the map search zones and if it is in the zone notify users
  const { nearby } = useSearchZoneAlerts(coords, updatedAt)

  const rows: [string, string][] = [
    ['Latitude', coords ? coords.latitude.toFixed(6) : '—'],
    ['Longitude', coords ? coords.longitude.toFixed(6) : '—'],
    ['Last updated', updatedAt ? updatedAt.toLocaleTimeString() : '—'],
    ['Updates', String(updates)],
    ['In search zone', nearby.length ? nearby.join(', ') : '—'],
  ]

  return (
    <View style={styles.card}>
      {rows.map(([label, value], i) => (
        <View key={label}>
          {i > 0 ? <View style={styles.divider} /> : null}
          <View style={styles.row}>
            <Text style={styles.label}>{label}</Text>
            <Text style={styles.value}>{value}</Text>
          </View>
        </View>
      ))}
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <TouchableOpacity
        accessibilityRole="button"
        style={[styles.button, polling && styles.buttonStop]}
        onPress={() => (polling ? stop() : void start())}
      >
        <Text style={[styles.buttonText, polling && styles.buttonStopText]}>
          {polling ? 'Stop' : `Start (every ${POLL_INTERVAL_MS / 1000}s)`}
        </Text>
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12 },
  label: { ...font.regular, fontSize: 14, color: colors.ink },
  value: { ...font.medium, fontSize: 14, color: colors.inkSoft },
  divider: { height: 1, backgroundColor: colors.border },
  error: { ...font.regular, fontSize: 13, color: colors.alert, marginTop: 6 },
  button: {
    marginTop: 12,
    backgroundColor: colors.marker,
    borderRadius: 9,
    paddingVertical: 13,
    alignItems: 'center',
  },
  buttonStop: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.marker },
  buttonText: { ...font.semibold, fontSize: 14, color: colors.surface },
  buttonStopText: { color: colors.marker },
})
