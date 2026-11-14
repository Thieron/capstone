import { useCallback, useState } from 'react'
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect, useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import CampusMap from '../../components/CampusMap'
import { useReports } from '../../context/ReportsContext'
import type { MapPin } from '../../lib/campus'
import { colors, layout } from '../../theme/colors'
import { font } from '../../theme/type'
import NavDrawer from '../../components/NavDrawer'

// Campus map of every live search zone. Reports without coordinates are listed
// below the map but cannot be plotted.
const MapScreen = () => {
  const router = useRouter()
  const { activeReports, refreshReports } = useReports()
  useFocusEffect(useCallback(() => { void refreshReports() }, [refreshReports]))
  const [menuOpen, setMenuOpen] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const onRefresh = async () => {
    setRefreshing(true)
    try {
      await refreshReports()
    } finally {
      setRefreshing(false)
    }
  }

  const live = activeReports.filter((r) => r.expiresAt.getTime() > Date.now())

  const pins: MapPin[] = live.flatMap((report) =>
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
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.band}>
        <View style={styles.bandInner}>
          <View style={styles.bandText}>
            <Text style={styles.bandTitle}>Map</Text>
            <Text style={styles.bandSub}>
              {pins.length} {pins.length === 1 ? 'search zone' : 'search zones'} on Grounds
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => setMenuOpen(true)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Open menu"
          >
            <Ionicons name="menu" size={26} color={colors.surface} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.marker} />
        }
      >
        <View style={styles.column}>
          <View style={styles.mapBox}>
            <CampusMap pins={pins} />
            <View style={styles.mapLabel} pointerEvents="none">
              <Text style={styles.mapLabelText}>Search radius 150m</Text>
            </View>
          </View>

          <View style={styles.legend}>
            <View style={styles.legendRow}>
              <View style={[styles.dot, styles.dotPin]} />
              <Text style={styles.legendText}>Where the item was lost</Text>
            </View>
            <View style={styles.legendRow}>
              <View style={[styles.dot, styles.dotZone]} />
              <Text style={styles.legendText}>Search zone. People here get notified.</Text>
            </View>
          </View>
          

          <Text style={styles.sectionHeading}>Pinned reports ({live.length})</Text>

          {live.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="map-outline" size={28} color={colors.inkSoft} />
              <Text style={styles.emptyTitle}>Nothing to plot</Text>
              <Text style={styles.emptyText}>
                Active reports with a dropped pin appear on this map.
              </Text>
            </View>
          ) : (
            live.map((report) => {
              const unplotted = report.latitude == null
              return (
                <TouchableOpacity
                  key={report.id}
                  activeOpacity={0.7}
                  style={styles.pinRow}
                  onPress={() => router.push(`/item/${report.id}`)}
                >
                  <Ionicons
                    name={unplotted ? 'help-circle-outline' : 'location'}
                    size={20}
                    color={unplotted ? colors.inkSoft : colors.marker}
                  />
                  <View style={styles.pinBody}>
                    <Text style={styles.pinRowTitle} numberOfLines={1}>{report.title}</Text>
                    <Text style={styles.pinRowMeta}>
                      {report.location || 'No location given'}
                      {unplotted ? ' · no pin dropped' : ''}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={colors.inkSoft} />
                </TouchableOpacity>
              )
            })
          )}
        </View>
      </ScrollView>

      <NavDrawer visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </SafeAreaView>
  )
}

export default MapScreen

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.ink },
  band: {
    backgroundColor: colors.ink,
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 22,
  },
  bandInner: {
    width: '100%',
    maxWidth: layout.maxWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  bandText: { flex: 1 },
  bandTitle: { ...font.bold, fontSize: 25, color: colors.surface, letterSpacing: -0.5 },
  bandSub: { ...font.medium, fontSize: 13, color: '#9AA3BA', marginTop: 2 },
  scroll: {
    alignItems: 'center',
    paddingTop: 18,
    paddingBottom: 110,
    paddingHorizontal: 16,
    backgroundColor: colors.background,
    flexGrow: 1,
  },
  column: { width: '100%', maxWidth: layout.maxWidth },
  mapBox: {
    height: 340,
    borderRadius: layout.radiusLg,
    backgroundColor: colors.background,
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
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: colors.border,
  },
  mapLabelText: { ...font.semibold, fontSize: 12, color: colors.inkMid },
  legend: { marginTop: 16, gap: 9 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 11, height: 11, borderRadius: 6 },
  dotPin: { backgroundColor: colors.marker },
  dotZone: {
    backgroundColor: colors.markerSoft,
    borderWidth: 1,
    borderColor: colors.marker,
  },
  legendText: { ...font.regular, fontSize: 13, color: colors.inkMid },
  sectionHeading: {
    ...font.bold,
    fontSize: 13,
    color: colors.inkSoft,
    letterSpacing: 0.4,
    marginTop: 26,
    marginBottom: 10,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: layout.radiusLg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  emptyTitle: { ...font.semibold, fontSize: 16, color: colors.ink, marginTop: 12 },
  emptyText: {
    ...font.regular,
    fontSize: 13,
    color: colors.inkMid,
    textAlign: 'center',
    marginTop: 5,
    lineHeight: 19,
  },
  pinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    marginBottom: 9,
  },
  pinBody: { flex: 1 },
  pinRowTitle: { ...font.semibold, fontSize: 15, color: colors.ink },
  pinRowMeta: { ...font.regular, fontSize: 12, color: colors.inkSoft, marginTop: 2 },
})