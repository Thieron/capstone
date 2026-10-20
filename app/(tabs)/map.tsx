import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import CampusMap from '../../components/CampusMap'
import { useReports } from '../../context/ReportsContext'
import type { MapPin } from '../../lib/campus'
import { colors, layout } from '../../theme/colors'

// Map placeholder. react-native-maps is not installed and does not run on web,
// so this shows the intended layout until Sprint 3 wires up real GPS.
const MapScreen = () => {
  const { activeReports } = useReports()
  const pins: MapPin[] = activeReports.flatMap((report) =>
    report.latitude != null && report.longitude != null
      ? [{
        id: report.id,
        title: report.title,
        subtitle: report.location || undefined,
        latitude: report.latitude,
        longitude: report.longitude,
      }]
      : []
  )

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          <Text style={styles.heading}>Map</Text>
          <Text style={styles.subheading}>
            Active search zones near you.
          </Text>

          <View style={styles.mapBox}>
            <CampusMap pins={pins} />

            <View style={styles.mapLabel} pointerEvents="none">
              <Text style={styles.mapLabelText}>Search radius 150m</Text>
            </View>
          </View>

          <View style={styles.legend}>
            <View style={styles.legendRow}>
              <View style={[styles.dot, { backgroundColor: colors.blue }]} />
              <Text style={styles.legendText}>Dropped pin, where the item was lost</Text>
            </View>
            <View style={styles.legendRow}>
              <View style={[styles.dot, { backgroundColor: colors.blueSoft }]} />
              <Text style={styles.legendText}>Active search zone, users here get pinged</Text>
            </View>
          </View>

          <Text style={styles.sectionHeading}>
            Pinned reports ({activeReports.length})
          </Text>

          {activeReports.length === 0 ? (
            <Text style={styles.empty}>No active reports to plot yet.</Text>
          ) : (
            activeReports.map((report) => (
              <View key={report.id} style={styles.pinRow}>
                <Text style={styles.pinRowIcon}>📍</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.pinRowTitle}>{report.title}</Text>
                  <Text style={styles.pinRowMeta}>
                    {report.location || 'No location given'}
                    {report.latitude == null ? ' · not on map' : ''}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

export default MapScreen

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scroll: { alignItems: 'center', paddingVertical: 24, paddingHorizontal: 16 },
  column: { width: '100%', maxWidth: layout.maxWidth },
  heading: { fontSize: 26, fontWeight: '700', color: colors.navy },
  subheading: { fontSize: 14, color: colors.muted, marginTop: 4, marginBottom: 20 },
  mapBox: {
    height: 340,
    borderRadius: layout.radiusLg,
    backgroundColor: '#E9EEF6',
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapLabel: {
    position: 'absolute',
    bottom: 12,
    zIndex: 1000, // above Leaflet's map panes on web
    backgroundColor: colors.surface,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: colors.border,
  },
  mapLabelText: { fontSize: 12, color: colors.muted, fontWeight: '600' },
  legend: { marginTop: 16, gap: 8 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  legendText: { fontSize: 13, color: colors.muted },
  sectionHeading: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.navy,
    marginTop: 28,
    marginBottom: 12,
  },
  empty: { fontSize: 14, color: colors.muted },
  pinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    marginBottom: 10,
  },
  pinRowIcon: { fontSize: 18 },
  pinRowTitle: { fontSize: 15, fontWeight: '600', color: colors.navy },
  pinRowMeta: { fontSize: 12, color: colors.faint, marginTop: 2 },
})