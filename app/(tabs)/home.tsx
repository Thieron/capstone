import { useCallback, useState } from 'react'
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect, useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useReports } from '../../context/ReportsContext'
import { useNotifications } from '../../context/NotificationsContext'
import ReportCard from '../../components/ReportCard'
import Hotspots from '../../components/Hotspots'
import NavDrawer from '../../components/NavDrawer'
import { buildHotspots } from '../../lib/hotspots'
import { colors, layout } from '../../theme/colors'
import { font } from '../../theme/type'

// Active feed. Shows every lost item report that has not been resolved yet.
const Feed = () => {
  const router = useRouter()
  // activeReports drives the feed. The full reports list feeds the hotspot
  // summary, which needs resolved reports to work out a recovery rate.
  const { activeReports, reports, loading, loadError, refreshReports } = useReports()
  useFocusEffect(useCallback(() => { void refreshReports() }, [refreshReports]))
  const [refreshing, setRefreshing] = useState(false)
  const [spotsOpen, setSpotsOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  const onRefresh = async () => {
    setRefreshing(true)
    try {
      await refreshReports()
    } finally {
      setRefreshing(false)
    }
  }

  const live = activeReports.filter((r) => r.expiresAt.getTime() > Date.now())
  const topSpot = buildHotspots(reports, 1)[0]
  const { unreadCount } = useNotifications()

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.band}>
        <View style={styles.bandInner}>
          <View>
            <Text style={styles.bandTitle}>Active searches</Text>
            <Text style={styles.bandSub}>
              {live.length} on Grounds · University of Virginia
            </Text>
          </View>
          <View style={styles.bandRight}>
            <TouchableOpacity onPress={() => router.push('/notifications')} hitSlop={8}>
              <Ionicons name="notifications-outline" size={24} color={colors.surface} />
              {unreadCount > 0 && (
                <View style={styles.unreadBadge}>
                  <Text style={styles.unreadText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
                </View>
              )}
            </TouchableOpacity>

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
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.marker} />
        }
      >
        <View style={styles.column}>
          {loading ? <Text style={styles.statusText}>Loading reports…</Text> : null}

          {loadError ? (
            <TouchableOpacity style={styles.errorCard} onPress={() => void refreshReports()}>
              <Text style={styles.errorText}>Could not load reports. Tap to retry.</Text>
            </TouchableOpacity>
          ) : null}

          {/* Collapsed by default so the feed stays a feed. Hidden entirely
              when no report carries a building, rather than showing a stub. */}
          {!loading && !loadError && topSpot ? (
            <>
              <TouchableOpacity
                style={styles.spotsHeader}
                onPress={() => setSpotsOpen((open) => !open)}
                accessibilityRole="button"
                accessibilityState={{ expanded: spotsOpen }}
              >
                <Ionicons name="trending-up" size={18} color={colors.marker} />
                <Text style={styles.spotsText} numberOfLines={1}>
                  Most lost: <Text style={styles.spotsStrong}>{topSpot.building}</Text>
                  {topSpot.topFloor ? `, ${topSpot.topFloor}` : ''}
                </Text>
                <Ionicons
                  name={spotsOpen ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={colors.inkSoft}
                />
              </TouchableOpacity>

              {spotsOpen ? (
                <View style={styles.spotsBody}>
                  <Hotspots reports={reports} />
                </View>
              ) : null}
            </>
          ) : null}

          {!loading && !loadError && live.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="location-outline" size={30} color={colors.inkSoft} />
              <Text style={styles.emptyTitle}>No active searches</Text>
              <Text style={styles.emptyText}>
                Lost something on Grounds? Drop a pin and people nearby get notified.
              </Text>
              <TouchableOpacity style={styles.emptyButton} onPress={() => router.push('/report')}>
                <Text style={styles.emptyButtonText}>Report a lost item</Text>
              </TouchableOpacity>
            </View>
          ) : (
            live.map((report) => (
              <TouchableOpacity
                key={report.id}
                activeOpacity={0.7}
                onPress={() => router.push(`/item/${report.id}`)}
              >
                <ReportCard report={report} showStatus />
              </TouchableOpacity>
            ))
          )}
        </View>
      </ScrollView>

      <NavDrawer visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </SafeAreaView>
  )
}

export default Feed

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
    justifyContent: 'space-between',
  },
  bandTitle: {
    ...font.bold,
    fontSize: 25,
    color: colors.surface,
    letterSpacing: -0.5,
  },
  bandSub: {
    ...font.medium,
    fontSize: 13,
    color: '#9AA3BA',
    marginTop: 2,
  },
  bandRight: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  unreadBadge: {
    position: 'absolute',
    top: -4,
    right: -6,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    borderRadius: 8,
    backgroundColor: colors.alert,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadText: { ...font.bold, fontSize: 10, color: colors.surface },
  count: {
    backgroundColor: colors.marker,
    borderRadius: 8,
    minWidth: 34,
    paddingHorizontal: 9,
    paddingVertical: 5,
    alignItems: 'center',
  },
  countText: { ...font.bold, fontSize: 15, color: colors.surface },
  scroll: {
    alignItems: 'center',
    paddingTop: 18,
    paddingBottom: 110,
    paddingHorizontal: 16,
    backgroundColor: colors.background,
    flexGrow: 1,
  },
  column: { width: '100%', maxWidth: layout.maxWidth },
  statusText: { ...font.regular, fontSize: 14, color: colors.inkMid },
  errorCard: {
    backgroundColor: colors.alertSoft,
    borderRadius: layout.radius,
    padding: 14,
  },
  errorText: { ...font.semibold, fontSize: 14, color: colors.alert },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: layout.radiusLg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 40,
    paddingHorizontal: 28,
    alignItems: 'center',
  },
  emptyTitle: { ...font.semibold, fontSize: 17, color: colors.ink, marginTop: 14 },
  emptyText: {
    ...font.regular,
    fontSize: 14,
    color: colors.inkMid,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
  emptyButton: {
    backgroundColor: colors.marker,
    borderRadius: 9,
    paddingVertical: 13,
    paddingHorizontal: 24,
    marginTop: 22,
  },
  emptyButtonText: { ...font.semibold, fontSize: 15, color: colors.surface },
  spotsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 13,
    paddingVertical: 11,
    marginBottom: 12,
  },
  spotsText: { ...font.regular, fontSize: 13, color: colors.inkMid, flex: 1 },
  spotsStrong: { ...font.semibold, color: colors.ink },
  spotsBody: { marginBottom: 12 },
})