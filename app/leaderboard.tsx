import { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { supabase } from '../lib/supabase'
import { useReports } from '../context/ReportsContext'
import { displayNameFor, fetchLeaderboard, XP_PER_LEVEL, type LeaderboardRow } from '../lib/xp'
import Avatar from '../components/Avatar'
import { colors, layout, shadow } from '../theme/colors'
import { font } from '../theme/type'
import NavDrawer from '../components/NavDrawer'
import ScreenHeader, { HeaderButton, useHeaderScroll } from '../components/ScreenHeader'
import TrustBadge from '../components/TrustBadge'
import { trustForUser } from '../lib/trust'

// Gold, silver, bronze for the top three places.
const PODIUM: Record<number, string> = { 1: '#C9971B', 2: '#8D97A8', 3: '#A46A3A' }
const WEEK_MS = 7 * 24 * 60 * 60 * 1000

// Ranks users by XP earned from posting and recovering items.
const Leaderboard = () => {
  const router = useRouter()
  // No history after a web refresh or deep link, so default back to home.
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'))
  const { reports, refreshReports, loading, loadError } = useReports()
  const [userId, setUserId] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const { scrolled, scrollProps } = useHeaderScroll()
  const [range, setRange] = useState<'week' | 'all'>('all')

  useEffect(() => {
    let active = true
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setUserId(session?.user?.id ?? null)
    })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const onRefresh = async () => {
    setRefreshing(true)
    try {
      await refreshReports()
    } finally {
      setRefreshing(false)
    }
  }

  // All time comes straight from the ledger view. This week aggregates the
  // same events over a window, because the view has already grouped
  // everything and cannot be sliced by time after the fact. Both read rows
  // every signed-in user can see, so the board no longer depends on who is
  // looking at it.
  //
  // They are held separately because the card at the top is not part of the
  // tab. Your rank, XP and level are totals. A level worked out from seven
  // days of points is not a smaller level, it is a meaningless one, and a
  // number that moves when you flip a tab reads as the number changing
  // rather than the question changing. The tabs re-sort the list below and
  // nothing else.
  const [allTime, setAllTime] = useState<LeaderboardRow[]>([])
  const [week, setWeek] = useState<LeaderboardRow[]>([])

  useEffect(() => {
    let active = true
    fetchLeaderboard()
      .then((next) => { if (active) setAllTime(next) })
      .catch(() => { if (active) setAllTime([]) })
    return () => { active = false }
  }, [reports])

  // Only when it is being looked at, so the All time tab makes one request
  // rather than two identical ones.
  useEffect(() => {
    if (range !== 'week') return
    let active = true
    fetchLeaderboard(Date.now() - WEEK_MS)
      .then((next) => { if (active) setWeek(next) })
      .catch(() => { if (active) setWeek([]) })
    return () => { active = false }
  }, [range, reports])

  const rows = range === 'week' ? week : allTime
  const myRow = allTime.find((r) => r.ownerId === userId)

  const openProfile = (ownerId: string) => {
    router.push(`/user/${ownerId}`)
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Pops the stack, falling back to the feed on a cold deep link. */}
      <ScreenHeader
        title="Ranks"
        subtitle="XP from posting and recovering items"
        scrolled={scrolled}
        onBack={goBack}
        actions={
          <HeaderButton icon="menu" label="Open menu" onPress={() => setMenuOpen(true)} />
        }
      />

      <ScrollView
        {...scrollProps}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.marker}
            colors={[colors.marker]} />
        }
      >
        <View style={styles.column}>
          {myRow ? (
            <View style={styles.myCard}>
              <View style={styles.myTop}>
                <View>
                  <Text style={styles.myLabel}>Rank {myRow.rank}</Text>
                  <Text style={styles.myXp}>{myRow.xp} XP</Text>
                </View>
                <View style={styles.levelBadge}>
                  <Text style={styles.levelBadgeText}>Level {myRow.level}</Text>
                </View>
              </View>

              <View style={styles.barTrack}>
                <View
                  style={[styles.barFill, { width: `${(myRow.xpIntoLevel / XP_PER_LEVEL) * 100}%` }]}
                />
              </View>
              <Text style={styles.myLabel}>
                {myRow.xpToNextLevel} XP to level {myRow.level + 1}
              </Text>
            </View>
          ) : (
            <View style={styles.myCard}>
              {/* Don't invite someone to post while their reports are still
                  loading, and don't tell a ranked person they have never
                  posted just because they earned nothing in the last week. */}
              <Text style={styles.myLabel}>
                {loading
                  ? 'Loading your rank…'
                  : range === 'week'
                    ? 'No XP this week yet. Post, join a search, or return something.'
                    : 'Post your first report to join the leaderboard.'}
              </Text>
            </View>
          )}

          <Text style={styles.sectionHeading}>Top searchers</Text>
          <View style={styles.segment}>
            {(['week', 'all'] as const).map((option) => {
              const active = range === option
              return (
                <TouchableOpacity
                  key={option}
                  style={[styles.segmentItem, active && styles.segmentItemActive]}
                  onPress={() => setRange(option)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                    {option === 'week' ? 'This week' : 'All time'}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </View>

          {loadError ? (
            <View style={styles.emptyCard}>
              <Ionicons name="cloud-offline-outline" size={28} color={colors.alert} />
              <Text style={styles.emptyTitle}>Could not load ranks</Text>
              <Text style={styles.emptyText}>{loadError}</Text>
              <TouchableOpacity
                style={styles.retry}
                onPress={onRefresh}
                accessibilityRole="button"
              >
                <Text style={styles.retryText}>Try again</Text>
              </TouchableOpacity>
            </View>
          ) : loading && rows.length === 0 ? (
            // Only show the spinner on a cold load. A pull to refresh keeps the
            // existing rows on screen instead of blanking them.
            <View style={styles.emptyCard}>
              <ActivityIndicator color={colors.marker} />
              <Text style={[styles.emptyText, styles.loadingText]}>Loading ranks…</Text>
            </View>
          ) : rows.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="trophy-outline" size={28} color={colors.inkSoft} />
              <Text style={styles.emptyTitle}>No one ranked yet</Text>
              <Text style={styles.emptyText}>
                Rankings appear once people start posting reports.
              </Text>
            </View>
          ) : (
            rows.map((row) => {
              const isMe = row.ownerId === userId
              const podium = PODIUM[row.rank]
              const trust = trustForUser(reports, row.ownerId)
              return (
                <TouchableOpacity
                  key={row.ownerId}
                  style={[styles.row, isMe && styles.rowMe]}
                  onPress={() => openProfile(row.ownerId)}
                  accessibilityRole="button"
                  accessibilityLabel={`View ${displayNameFor(row)}'s profile`}
                >
                  <View style={[styles.rankChip, podium ? { backgroundColor: podium } : null]}>
                    <Text style={[styles.rankText, podium ? styles.rankTextPodium : null]}>
                      {row.rank}
                    </Text>
                  </View>
                  <Avatar
                    uri={row.avatarUrl}
                    name={displayNameFor(row)}
                    size={34}
                    style={styles.rowAvatar}
                  />
                  <View style={styles.rowBody}>
                    <Text style={[styles.rowName, isMe && styles.rowNameMe]} numberOfLines={1}>
                      {displayNameFor(row)}
                    </Text>
                    <View style={styles.metaRow}>
                      <Text style={styles.rowMeta}>
                        {row.posted} posted · {row.recovered} recovered
                        {row.returned > 0 ? ` · ${row.returned} returned` : ''}
                      </Text>
                      {trust.tier !== 'new' ? <TrustBadge trust={trust} /> : null}
                    </View>
                  </View>
                  <Text style={styles.rowXp}>{row.xp}</Text>
                  <Text style={styles.rowXpUnit}>XP</Text>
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

export default Leaderboard

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.ink },
  scroll: {
    alignItems: 'center',
    paddingTop: 18,
    paddingBottom: 60,
    paddingHorizontal: 16,
    backgroundColor: colors.background,
    flexGrow: 1,
  },
  column: { width: '100%', maxWidth: layout.maxWidth },
  myCard: {
    ...shadow.card,
    backgroundColor: colors.surface,
    borderRadius: layout.radiusLg,
    padding: 20,
  },
  myTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  myLabel: { ...font.medium, fontSize: 13, color: colors.inkSoft },
  myXp: { ...font.bold, fontSize: 36, color: colors.ink, letterSpacing: -1, marginTop: 2 },
  levelBadge: {
    backgroundColor: colors.markerSoft,
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  levelBadgeText: { ...font.bold, fontSize: 12, color: colors.marker },
  barTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.background,
    marginTop: 16,
    marginBottom: 8,
    overflow: 'hidden',
  },
  barFill: { height: '100%', borderRadius: 3, backgroundColor: colors.marker },
  sectionHeading: {
    ...font.bold,
    fontSize: 13,
    color: colors.inkSoft,
    letterSpacing: 0.4,
    marginTop: 26,
    marginBottom: 10,
  },
  emptyCard: {
    ...shadow.card,
    backgroundColor: colors.surface,
    borderRadius: layout.radiusLg,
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
  loadingText: { marginTop: 10 },
  retry: {
    marginTop: 14,
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 9,
    paddingHorizontal: 18,
  },
  retryText: { ...font.semibold, fontSize: 13, color: colors.ink },
  row: {
    ...shadow.card,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    padding: 13,
    marginBottom: 9,
    gap: 12,
    // Transparent so a state style below can colour this edge without
    // the row changing size when it does.
    borderWidth: 1,
    borderColor: 'transparent',
  },
  rowMe: { borderColor: colors.marker },
  rankChip: {
    width: 28,
    height: 28,
    borderRadius: 7,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankText: { ...font.bold, fontSize: 13, color: colors.inkMid },
  rankTextPodium: { color: colors.surface },
  rowAvatar: { marginRight: 10 },
  rowBody: { flex: 1 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 3, flexWrap: 'wrap' },
  rowName: { ...font.semibold, fontSize: 15, color: colors.ink },
  rowNameMe: { color: colors.marker },
  rowMeta: { ...font.regular, fontSize: 12, color: colors.inkSoft, marginTop: 2 },
  rowXp: { ...font.bold, fontSize: 16, color: colors.ink },
  rowXpUnit: { ...font.medium, fontSize: 11, color: colors.inkSoft, marginLeft: -8 },
  segment: {
    ...shadow.card,
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    padding: 3,
    marginBottom: 12,
  },
  segmentItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 7,
    borderRadius: layout.radius - 3,
  },
  segmentItemActive: { backgroundColor: colors.ink },
  segmentText: { ...font.semibold, fontSize: 13, color: colors.inkSoft },
  segmentTextActive: { color: colors.surface },
})