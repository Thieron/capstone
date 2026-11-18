import { useCallback, useState } from 'react'
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect, useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useReports } from '../../context/ReportsContext'
import type { Report } from '../../context/ReportsContext'
import { useNotifications } from '../../context/NotificationsContext'
import ReportTile from '../../components/ReportTile'
import Hotspots from '../../components/Hotspots'
import NavDrawer from '../../components/NavDrawer'
import ScreenHeader, { HeaderButton, useHeaderScroll } from '../../components/ScreenHeader'
import { buildHotspots } from '../../lib/hotspots'
import { colors, layout } from '../../theme/colors'
import { font } from '../../theme/type'

type Filter = 'all' | 'active' | 'ready' | 'recovered'

// The kit filters by category. We have no category column, so the same row of
// tabs filters by the states we do store.
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Searching' },
  { key: 'ready', label: 'Ready' },
  { key: 'recovered', label: 'Recovered' },
]

const unexpired = (r: Report) => r.expiresAt.getTime() > Date.now()

function matches(report: Report, filter: Filter) {
  if (filter === 'active') return report.status === 'active' && unexpired(report)
  if (filter === 'ready') return report.status === 'ready_for_pickup'
  if (filter === 'recovered') return report.status === 'resolved'
  // All means everything still in play. Recovered items are history and would
  // bury the searches someone can actually help with.
  return (report.status === 'active' && unexpired(report)) || report.status === 'ready_for_pickup'
}

// Active feed. Shows every lost item report that has not been resolved yet.
const Feed = () => {
  const router = useRouter()
  // The feed filters the full list itself now, so the Recovered tab has
  // something to show. Hotspots needs resolved reports for its recovery rate.
  const { reports, loading, loadError, refreshReports } = useReports()
  useFocusEffect(useCallback(() => { void refreshReports() }, [refreshReports]))
  const [refreshing, setRefreshing] = useState(false)
  const [spotsOpen, setSpotsOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [filter, setFilter] = useState<Filter>('all')
  const { scrolled, scrollProps } = useHeaderScroll()

  const onRefresh = async () => {
    setRefreshing(true)
    try {
      await refreshReports()
    } finally {
      setRefreshing(false)
    }
  }

  const visible = reports.filter((r) => matches(r, filter))
  const topSpot = buildHotspots(reports, 1)[0]
  const { unreadCount } = useNotifications()

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title="Active searches"
        subtitle={`${visible.length} on Grounds · University of Virginia`}
        scrolled={scrolled}
        actions={
          <>
            <HeaderButton
              icon="notifications-outline"
              label="Notifications"
              badge={unreadCount}
              onPress={() => router.push('/notifications')}
            />
            <HeaderButton icon="menu" label="Open menu" onPress={() => setMenuOpen(true)} />
          </>
        }
      />

      <ScrollView
        {...scrollProps}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.marker} />
        }
      >
        <View style={styles.column}>
          {/* Only on a cold load. A refresh with rows already on screen would
              otherwise flash this above them. */}
          {loading && visible.length === 0 ? (
            <Text style={styles.statusText}>Loading reports…</Text>
          ) : null}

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

          {!loading && !loadError ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabs}
            >
              {FILTERS.map((option) => {
                const active = filter === option.key
                return (
                  <TouchableOpacity
                    key={option.key}
                    style={[styles.tab, active && styles.tabActive]}
                    onPress={() => setFilter(option.key)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.tabText, active && styles.tabTextActive]}>
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                )
              })}
            </ScrollView>
          ) : null}

          {!loading && !loadError && visible.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="location-outline" size={30} color={colors.inkSoft} />
              <Text style={styles.emptyTitle}>
                {filter === 'all' ? 'No active searches' : 'Nothing here'}
              </Text>
              <Text style={styles.emptyText}>
                {filter === 'all'
                  ? 'Lost something on Grounds? Drop a pin and people nearby get notified.'
                  : 'Try another filter, or report something you have lost.'}
              </Text>
              <TouchableOpacity style={styles.emptyButton} onPress={() => router.push('/report')}>
                <Text style={styles.emptyButtonText}>Report a lost item</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.grid}>
              {visible.map((report) => (
                <TouchableOpacity
                  key={report.id}
                  style={styles.gridItem}
                  activeOpacity={0.8}
                  onPress={() => router.push(`/item/${report.id}`)}
                >
                  <ReportTile report={report} />
                </TouchableOpacity>
              ))}
            </View>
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
  scroll: {
    alignItems: 'center',
    paddingTop: 18,
    paddingBottom: 110,
    paddingHorizontal: 16,
    backgroundColor: colors.background,
    flexGrow: 1,
  },
  column: { width: '100%', maxWidth: layout.maxWidth },
  tabs: { gap: 20, paddingRight: 8, marginBottom: 14 },
  tab: { paddingBottom: 6, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: colors.marker },
  tabText: { ...font.semibold, fontSize: 14, color: colors.inkSoft },
  tabTextActive: { color: colors.ink },
  // Two columns with the gap coming from space-between, so an odd last tile
  // stays left aligned instead of stretching.
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  gridItem: { width: '48.5%', marginBottom: 12 },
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