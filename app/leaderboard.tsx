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
import { buildLeaderboard, displayNameFor, XP_PER_LEVEL } from '../lib/xp'
import { colors, layout } from '../theme/colors'
import { font } from '../theme/type'
import NavDrawer from '../components/NavDrawer'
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

    // Scope the board before ranking, so ranks reflect the chosen window rather
  // than being filtered after the fact.
  const scoped =
    range === 'week'
      ? reports.filter((r) => Date.now() - r.createdAt.getTime() <= WEEK_MS)
      : reports
  const rows = buildLeaderboard(scoped)

  const myRow = rows.find((r) => r.ownerId === userId)

  const openProfile = (ownerId: string) => {
    router.push(`/user/${ownerId}`)
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.band}>
        <View style={styles.bandInner}>
          {/* Pops the stack, falling back to the feed on a cold deep link. */}
          <TouchableOpacity
            style={styles.backButton}
            onPress={goBack}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Ionicons name="chevron-back" size={26} color={colors.surface} />
          </TouchableOpacity>
          <View style={styles.bandText}>
            <Text style={styles.bandTitle}>Ranks</Text>
            <Text style={styles.bandSub}>XP from posting and recovering items</Text>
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
              {/* Don't invite someone to post while their reports are still loading. */}
              <Text style={styles.myLabel}>
                {loading
                  ? 'Loading your rank…'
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
                  accessibilityLabel={`View ${displayNameFor(row, userId)}'s profile`}
                >
                  <View style={[styles.rankChip, podium ? { backgroundColor: podium } : null]}>
                    <Text style={[styles.rankText, podium ? styles.rankTextPodium : null]}>
                      {row.rank}
                    </Text>
                  </View>
                  <View style={styles.rowBody}>
                    <Text style={[styles.rowName, isMe && styles.rowNameMe]} numberOfLines={1}>
                      {displayNameFor(row, userId)}
                    </Text>
                    <View style={styles.metaRow}>
                      <Text style={styles.rowMeta}>
                        {row.posted} posted · {row.recovered} recovered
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
    gap: 6,
  },
  bandText: { flex: 1 },
  // Negative margin lines the chevron's glyph up with the column edge.
  backButton: { marginLeft: -6 },
  bandTitle: { ...font.bold, fontSize: 25, color: colors.surface, letterSpacing: -0.5 },
  bandSub: { ...font.medium, fontSize: 13, color: '#9AA3BA', marginTop: 2 },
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
    backgroundColor: colors.surface,
    borderRadius: layout.radiusLg,
    borderWidth: 1,
    borderColor: colors.border,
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
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    marginBottom: 9,
    gap: 12,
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
  rankChipPodium: { backgroundColor: colors.ink },
  rankText: { ...font.bold, fontSize: 13, color: colors.inkMid },
  rankTextPodium: { color: colors.surface },
  rowBody: { flex: 1 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 3, flexWrap: 'wrap' },
  rowName: { ...font.semibold, fontSize: 15, color: colors.ink },
  rowNameMe: { color: colors.marker },
  rowMeta: { ...font.regular, fontSize: 12, color: colors.inkSoft, marginTop: 2 },
  rowXp: { ...font.bold, fontSize: 16, color: colors.ink },
  rowXpUnit: { ...font.medium, fontSize: 11, color: colors.inkSoft, marginLeft: -8 },
  note: {
    ...font.regular,
    fontSize: 12,
    color: colors.inkSoft,
    marginTop: 18,
    lineHeight: 18,
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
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