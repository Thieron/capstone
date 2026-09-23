import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useReports } from '../../context/ReportsContext'
import { colors, layout } from '../../theme/colors'

// Map placeholder. react-native-maps is not installed and does not run on web,
// so this shows the intended layout until Sprint 3 wires up real GPS.
const MapScreen = () => {
  const { activeReports } = useReports()

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          <Text style={styles.heading}>Map</Text>
          <Text style={styles.subheading}>
            Active search zones near you. Real GPS lands in Sprint 3.
          </Text>

          <View style={styles.mapBox}>
            <View style={styles.grid}>
              {Array.from({ length: 36 }).map((_, i) => (
                <View key={i} style={styles.gridCell} />
              ))}
            </View>

            <View style={styles.radiusOuter}>
              <View style={styles.radiusInner}>
                <Text style={styles.pin}>📍</Text>
              </View>
            </View>

            <View style={styles.mapLabel}>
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
    height: 260,
    borderRadius: layout.radiusLg,
    backgroundColor: '#E9EEF6',
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gridCell: {
    width: '16.666%',
    height: '16.666%',
    borderWidth: 0.5,
    borderColor: '#DCE3EE',
  },
  radiusOuter: {
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(47,128,237,0.14)',
    borderWidth: 2,
    borderColor: 'rgba(47,128,237,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radiusInner: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pin: { fontSize: 22 },
  mapLabel: {
    position: 'absolute',
    bottom: 12,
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
