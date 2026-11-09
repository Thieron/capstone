import { useEffect, useState } from 'react'
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { supabase } from '../../lib/supabase'
import { useReports } from '../../context/ReportsContext'
import { buildLeaderboard, displayNameFor } from '../../lib/xp'
import { colors, layout } from '../../theme/colors'
import { font } from '../../theme/type'

type Props = {
  // Set when Ranks opens as a slide-over from Profile; shows a back button.
  onClose?: () => void
}

// Ranks users by XP earned from posting and recovering items.
const Leaderboard = ({ onClose }: Props) => {
  const { reports, refreshReports } = useReports()
  const [userId, setUserId] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)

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

  const rows = buildLeaderboard(reports)
  const myRow = rows.find((r) => r.ownerId === userId)

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.band}>
        <View style={styles.bandInner}>
          {onClose ? (
            <TouchableOpacity
              style={styles.backButton}
              onPress={onClose}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Back to profile"
            >
              <Ionicons name="chevron-back" size={26} color={colors.surface} />
            </TouchableOpacity>
          ) : null}
          <View style={styles.bandText}>
            <Text style={styles.bandTitle}>Ranks</Text>
            <Text style={styles.bandSub}>XP from posting and recovering items</Text>
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, onClose ? styles.scrollPanel : null]}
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
                <View style={[styles.barFill, { width: `${myRow.xpIntoLevel}%` }]} />
              </View>
              <Text style={styles.myLabel}>
                {myRow.xpToNextLevel} XP to level {myRow.level + 1}
              </Text>
            </View>
          ) : (
            <View style={styles.myCard}>
              <Text style={styles.myLabel}>
                Post your first report to join the leaderboard.
              </Text>
            </View>
          )}

          <Text style={styles.sectionHeading}>Top searchers</Text>

          {rows.length === 0 ? (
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
              const podium = row.rank <= 3
              return (
                <View key={row.ownerId} style={[styles.row, isMe && styles.rowMe]}>
                  <View style={[styles.rankChip, podium && styles.rankChipPodium]}>
                    <Text style={[styles.rankText, podium && styles.rankTextPodium]}>
                      {row.rank}
                    </Text>
                  </View>
                  <View style={styles.rowBody}>
                    <Text style={[styles.rowName, isMe && styles.rowNameMe]} numberOfLines={1}>
                      {displayNameFor(row.ownerId, userId)}
                    </Text>
                    <Text style={styles.rowMeta}>
                      {row.posted} posted · {row.recovered} recovered
                    </Text>
                  </View>
                  <Text style={styles.rowXp}>{row.xp}</Text>
                  <Text style={styles.rowXpUnit}>XP</Text>
                </View>
              )
            })
          )}

          <Text style={styles.note}>
            Other people show as a short account tag until profiles are added.
          </Text>
        </View>
      </ScrollView>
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
    paddingBottom: 110,
    paddingHorizontal: 16,
    backgroundColor: colors.background,
    flexGrow: 1,
  },
  // No tab bar under the slide-over, so less bottom padding is needed.
  scrollPanel: { paddingBottom: 40 },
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
})