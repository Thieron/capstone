import { useCallback, useEffect, useRef, useState } from 'react'
import type { ComponentRef } from 'react'
import {
  Animated,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect, useRouter, useScrollToTop } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useReports } from '../../context/ReportsContext'
import type { Report } from '../../context/ReportsContext'
import { useNotifications } from '../../context/NotificationsContext'
import ReportTile from '../../components/ReportTile'
import AnimatedTile from '../../components/AnimatedTile'
import Hotspots from '../../components/Hotspots'
import { SkeletonGrid } from '../../components/Skeleton'
import NavDrawer from '../../components/NavDrawer'
import ScreenHeader, { HeaderButton, useHeaderScroll } from '../../components/ScreenHeader'
import { buildHotspots } from '../../lib/hotspots'
import { searchReports } from '../../lib/search'
import {
  clearRecentSearches,
  loadRecentSearches,
  rememberSearch,
} from '../../lib/recentSearches'
import { colors, layout, shadow } from '../../theme/colors'
import { font } from '../../theme/type'
import { tapLight } from '../../lib/haptics'

type Filter = 'all' | 'active' | 'found' | 'recovered'

// The kit filters by category. We have no category column, so the same row of
// tabs filters by the states we do store, plus the one thing that is not a
// state: whether someone is missing an item or holding one.
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Searching' },
  { key: 'found', label: 'Turned in' },
  { key: 'recovered', label: 'Recovered' },
]

const unexpired = (r: Report) => r.expiresAt.getTime() > Date.now()

function matches(report: Report, filter: Filter) {
  // Searching is the lost side only. A found item is nobody's search.
  if (filter === 'active') {
    return report.kind === 'lost' && report.status === 'active' && unexpired(report)
  }
  // Found is about who posted it; Ready is about the state it is in. They
  // overlap heavily, because a found item is born ready for pickup, but a
  // lost report whose item has been handed in is Ready and not Found.
  if (filter === 'found') return report.kind === 'found' && report.status !== 'resolved'
  if (filter === 'recovered') return report.status === 'resolved'
  // All means everything still in play. Recovered items are history and would
  // bury the searches someone can actually help with.
  //
  // ready_for_pickup means two opposite things depending on kind, which is
  // why this is not a single status test. On a lost report it means the
  // owner's item has been handed in, which is their business and nobody
  // else's, so it leaves the feed and lives under My reports. On a found
  // report it means someone is holding an item and waiting for its owner,
  // which is the whole reason the feed exists.
  return (report.status === 'active' && unexpired(report))
    || (report.kind === 'found' && report.status === 'ready_for_pickup')
}

// Active feed. Shows every lost item report that has not been resolved yet.
const Feed = () => {
  const router = useRouter()
  // The feed filters the full list itself now, so the Recovered tab has
  // something to show. Hotspots needs resolved reports for its recovery rate.
  const { reports, loading, loadError, refreshReports, userId } = useReports()
  useFocusEffect(useCallback(() => { void refreshReports() }, [refreshReports]))
  const [refreshing, setRefreshing] = useState(false)
  const [spotsOpen, setSpotsOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [filter, setFilter] = useState<Filter>('all')
  // Search is a mode rather than another filter chip. While it is open the
  // chips step aside, because someone looking for "airpods" does not care
  // which tab they happened to be on.
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [recents, setRecents] = useState<string[]>([])
  const { scrolled, scrollProps } = useHeaderScroll()
  // Tapping the tab you are already on scrolls back to the top, the way it
  // does in every other phone app. expo-router re-exports the hook, so this
  // needs no navigation dependency of its own.
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
  useScrollToTop(scrollRef)

  // Only when the field is actually open, so the feed does not touch
  // storage on every cold start for a list nobody is looking at.
  useEffect(() => {
    if (!searchOpen) return
    let active = true
    void loadRecentSearches(userId).then((found) => { if (active) setRecents(found) })
    return () => { active = false }
    // userId is a dependency so switching account swaps the list rather
    // than showing the previous person's.
  }, [searchOpen, userId])

  const closeSearch = () => {
    tapLight()
    setSearchOpen(false)
    setQuery('')
  }

  // Saved on submit rather than on every keystroke, so the list holds things
  // someone meant to search for, not every prefix they typed on the way.
  const commitSearch = () => {
    void rememberSearch(userId, query).then(setRecents)
  }

  const onRefresh = async () => {
    setRefreshing(true)
    try {
      await refreshReports()
    } finally {
      setRefreshing(false)
    }
  }

  // A query searches everything, recovered items included. An item you got
  // back last week is still the thing you were looking for, and hiding it
  // behind the right chip would be the wrong answer to a direct question.
  const searching = searchOpen && query.trim().length > 0
  const visible = searching
    ? searchReports(reports, query)
    : reports.filter((r) => matches(r, filter))
  // All holds two different propositions: things people are hunting for,
  // and things somebody already has. Shown as one grid they look alike, and
  // a first-time visitor cannot tell what any given tile is asking of them.
  // Under the other chips the grid is already one kind, so it stays plain.
  const sections = !searching && filter === 'all'
    ? [
      { key: 'lost', title: 'People are looking for these', items: visible.filter((r) => r.kind === 'lost') },
      { key: 'found', title: 'Turned in \u2014 is one of these yours?', items: visible.filter((r) => r.kind === 'found') },
    ].filter((group) => group.items.length > 0)
    : [{ key: 'one', title: null, items: visible }]

  // The underline is measured rather than guessed, because the labels are
  // words of different lengths and the row scrolls.
  const [tabLayouts, setTabLayouts] = useState<Record<string, { x: number; width: number }>>({})
  const underlineX = useRef(new Animated.Value(0)).current
  const underlineW = useRef(new Animated.Value(0)).current
  const underlineReady = useRef(false)

  useEffect(() => {
    const at = tabLayouts[filter]
    if (!at) return
    // The first measurement jumps into place; every later change slides.
    if (!underlineReady.current) {
      underlineReady.current = true
      underlineX.setValue(at.x)
      underlineW.setValue(at.width)
      return
    }
    Animated.parallel([
      // Layout properties cannot run on the native driver, but this is two
      // numbers on one small view, which the UI thread handles fine.
      Animated.timing(underlineX, { toValue: at.x, duration: 180, useNativeDriver: false }),
      Animated.timing(underlineW, { toValue: at.width, duration: 180, useNativeDriver: false }),
    ]).start()
  }, [filter, tabLayouts, underlineX, underlineW])

  // The entrance stagger runs across both groups rather than restarting at
  // the second heading, so the whole screen lands as one wave.
  const groupOffset = (key: string) => {
    const at = sections.findIndex((group) => group.key === key)
    return sections.slice(0, Math.max(at, 0)).reduce((n, group) => n + group.items.length, 0)
  }

  const topSpot = buildHotspots(reports, 1)[0]
  const { unreadCount } = useNotifications()

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title="Items"
        subtitle={
          searching
            ? `${visible.length} ${visible.length === 1 ? 'match' : 'matches'} for “${query.trim()}”`
            : `${visible.length} on Grounds · University of Virginia`
        }
        scrolled={scrolled}
        actions={
          <>
            <HeaderButton
              icon={searchOpen ? 'close' : 'search'}
              label={searchOpen ? 'Close search' : 'Search'}
              onPress={() => {
                if (searchOpen) { closeSearch(); return }
                tapLight()
                setSearchOpen(true)
              }}
            />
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

      {searchOpen ? (
        <View style={styles.searchWrap}>
          <View style={styles.searchRow}>
            <Ionicons name="search" size={16} color={colors.inkSoft} />
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder="Search items, places, people"
              placeholderTextColor={colors.headerMuted}
              autoFocus
              autoCorrect={false}
              returnKeyType="search"
              onSubmitEditing={commitSearch}
              accessibilityLabel="Search reports"
            />
            {query ? (
              <TouchableOpacity
                onPress={() => setQuery('')}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
              >
                <Ionicons name="close-circle" size={16} color={colors.inkSoft} />
              </TouchableOpacity>
            ) : null}
          </View>
          <TouchableOpacity
            onPress={closeSearch}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Cancel search"
          >
            <Text style={styles.searchCancel}>Cancel</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Only while the field is open and empty. Once someone is typing, the
          results below are the thing worth looking at. */}
      {searchOpen && !searching && recents.length > 0 ? (
        <View style={styles.recentWrap}>
          <View style={styles.recentHead}>
            <Text style={styles.recentLabel}>Recent</Text>
            <TouchableOpacity
              onPress={() => { void clearRecentSearches(userId); setRecents([]) }}
              hitSlop={10}
              accessibilityRole="button"
            >
              <Text style={styles.recentClear}>Clear</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.recentRow}>
            {recents.map((entry) => (
              <TouchableOpacity
                key={entry}
                style={styles.recentChip}
                onPress={() => { tapLight(); setQuery(entry) }}
                accessibilityRole="button"
                accessibilityLabel={`Search for ${entry}`}
              >
                <Ionicons name="time-outline" size={13} color={colors.inkSoft} />
                <Text style={styles.recentText} numberOfLines={1}>{entry}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ) : null}

      <ScrollView
        ref={scrollRef}
        {...scrollProps}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.marker}
            colors={[colors.marker]} />
        }
      >
        <View style={styles.column}>
          {/* Only on a cold load. A refresh with rows already on screen keeps
              showing them rather than replacing them with grey. */}
          {loading && visible.length === 0 ? <SkeletonGrid count={4} /> : null}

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

          {!loading && !loadError && !searching ? (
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
                    style={styles.tab}
                    onLayout={(e) => {
                      const { x, width } = e.nativeEvent.layout
                      setTabLayouts((prev) =>
                        prev[option.key]?.width === width && prev[option.key]?.x === x
                          ? prev
                          : { ...prev, [option.key]: { x, width } })
                    }}
                    onPress={() => { tapLight(); setFilter(option.key) }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.tabText, active && styles.tabTextActive]}>
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                )
              })}
              {/* One bar that travels, rather than four borders that blink
                  on and off. It only renders once a tab has been measured,
                  so it never starts life at zero width on the left edge. */}
              {tabLayouts[filter] ? (
                <Animated.View
                  style={[styles.tabUnderline, { left: underlineX, width: underlineW }]}
                  pointerEvents="none"
                />
              ) : null}
            </ScrollView>
          ) : null}

          {!loading && !loadError && visible.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons
                name={searching ? 'search-outline' : 'location-outline'}
                size={30}
                color={colors.inkSoft}
              />
              <Text style={styles.emptyTitle}>
                {searching ? 'No matches' : filter === 'all' ? 'No active searches' : 'Nothing here'}
              </Text>
              <Text style={styles.emptyText}>
                {searching
                  ? `Nothing on Grounds mentions “${query.trim()}”. Try fewer words, or a place instead of the item.`
                  : filter === 'all'
                    ? 'Lost something on Grounds? Drop a pin and people nearby get notified.'
                    : 'Try another filter, or report something you have lost.'}
              </Text>
              <TouchableOpacity style={styles.emptyButton} onPress={() => router.push('/report')}>
                <Text style={styles.emptyButtonText}>Report a lost item</Text>
              </TouchableOpacity>
            </View>
          ) : (
            sections.map((group) => (
              <View key={group.key}>
                {/* Only when All is showing both kinds. One heading over one
                    grid would be noise. */}
                {group.title && sections.length > 1 ? (
                  <Text style={styles.groupHeading}>{group.title}</Text>
                ) : null}
                <View style={styles.grid}>
                  {group.items.map((report, i) => (
                    <AnimatedTile
                      key={report.id}
                      index={groupOffset(group.key) + i}
                      style={styles.gridItem}
                      onPress={() => router.push(`/item/${report.id}`)}
                    >
                      <ReportTile report={report} />
                    </AnimatedTile>
                  ))}
                </View>
              </View>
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
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: colors.background,
  },
  searchRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: layout.radiusLg,
    paddingHorizontal: 12,
    height: 40,
    ...shadow.card,
  },
  // No outline of its own. The card it sits in is the input as far as the
  // eye is concerned, and a second border inside it would read as a box in
  // a box.
  searchInput: { flex: 1, ...font.regular, fontSize: 15, color: colors.ink },
  searchCancel: { ...font.semibold, fontSize: 14, color: colors.marker },
  recentWrap: { paddingHorizontal: 16, paddingTop: 14, backgroundColor: colors.background },
  recentHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  recentLabel: { ...font.semibold, fontSize: 12, color: colors.inkSoft },
  recentClear: { ...font.medium, fontSize: 12, color: colors.marker },
  recentRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  recentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    backgroundColor: colors.surface,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    ...shadow.card,
  },
  recentText: { ...font.medium, fontSize: 13, color: colors.ink, flexShrink: 1 },
  safeArea: { flex: 1, backgroundColor: colors.ink },
  scroll: {
    alignItems: 'center',
    paddingTop: 18,
    paddingBottom: 130,
    paddingHorizontal: 16,
    backgroundColor: colors.background,
    flexGrow: 1,
  },
  column: { width: '100%', maxWidth: layout.maxWidth },
  tabs: { gap: 20, paddingRight: 8, marginBottom: 14 },
  tab: { paddingBottom: 8 },
  tabUnderline: {
    position: 'absolute',
    bottom: 0,
    height: 2,
    borderRadius: 2,
    backgroundColor: colors.marker,
  },
  tabText: { ...font.semibold, fontSize: 14, color: colors.inkSoft },
  tabTextActive: { color: colors.ink },
  // Two columns with the gap coming from space-between, so an odd last tile
  // stays left aligned instead of stretching.
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  groupHeading: {
    ...font.semibold,
    fontSize: 13,
    color: colors.inkSoft,
    letterSpacing: 0.1,
    marginBottom: 10,
  },
  gridItem: { width: '48.5%', marginBottom: 12 },
  errorCard: {
    backgroundColor: colors.alertSoft,
    borderRadius: layout.radius,
    padding: 14,
  },
  errorText: { ...font.semibold, fontSize: 14, color: colors.alert },
  emptyCard: {
    ...shadow.card,
    backgroundColor: colors.surface,
    borderRadius: layout.radiusLg,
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
    ...shadow.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    paddingHorizontal: 13,
    paddingVertical: 11,
    marginBottom: 12,
  },
  spotsText: { ...font.regular, fontSize: 13, color: colors.inkMid, flex: 1 },
  spotsStrong: { ...font.semibold, color: colors.ink },
  spotsBody: { marginBottom: 12 },
})