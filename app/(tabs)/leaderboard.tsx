import { useEffect, useState } from 'react'
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { supabase } from '../../lib/supabase'
import { useReports } from '../../context/ReportsContext'
import { buildLeaderboard, displayNameFor } from '../../lib/xp'
import { colors, layout } from '../../theme/colors'

// Ranks users by XP earned from posting and recovering items.
const Leaderboard = () => {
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

  const medal = (rank: number) =>
    rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `${rank}`

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.column}>
          <Text style={styles.heading}>Leaderboard</Text>
          <Text style={styles.subheading}>
            Earn XP by posting reports and recovering lost items.
          </Text>

          {myRow ? (
            <View style={styles.myCard}>
              <Text style={styles.myRank}>Rank {myRow.rank}</Text>
              <Text style={styles.myXp}>{myRow.xp} XP</Text>
              <Text style={styles.myLevel}>
                Level {myRow.level} · {myRow.xpToNextLevel} XP to level {myRow.level + 1}
              </Text>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${myRow.xpIntoLevel}%` }]} />
              </View>
            </View>
          ) : (
            <View style={styles.myCard}>
              <Text style={styles.myLevel}>
                Post your first report to join the leaderboard.
              </Text>
            </View>
          )}

          <Text style={styles.sectionHeading}>Top searchers</Text>

          {rows.length === 0 ? (
            <Text style={styles.empty}>No reports posted yet.</Text>
          ) : (
            rows.map((row) => {
              const isMe = row.ownerId === userId
              return (
                <View key={row.ownerId} style={[styles.row, isMe && styles.rowMe]}>
                  <Text style={styles.rank}>{medal(row.rank)}</Text>
                  <View style={styles.rowBody}>
                    <Text style={[styles.rowName, isMe && styles.rowNameMe]}>
                      {displayNameFor(row.ownerId, userId)}
                    </Text>
                    <Text style={styles.rowMeta}>
                      {row.posted} posted · {row.recovered} recovered
                    </Text>
                  </View>
                  <View style={styles.xpPill}>
                    <Text style={styles.xpPillText}>{row.xp} XP</Text>
                  </View>
                </View>
              )
            })
          )}

          <Text style={styles.note}>
            Other users show as a short account tag until we add a profiles table.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

export default Leaderboard

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scroll: {
    alignItems: 'center',
    paddingTop: 24,
    paddingBottom: 110,
    paddingHorizontal: 16,
  },
  column: { width: '100%', maxWidth: layout.maxWidth },
  heading: { fontSize: 26, fontWeight: '700', color: colors.navy },
  subheading: { fontSize: 14, color: colors.muted, marginTop: 4, marginBottom: 20 },
  myCard: {
    backgroundColor: colors.navy,
    borderRadius: layout.radiusLg,
    padding: 20,
  },
  myRank: { color: '#AEB9D4', fontSize: 13, fontWeight: '600' },
  myXp: { color: '#FFFFFF', fontSize: 34, fontWeight: '700', marginTop: 2 },
  myLevel: { color: '#AEB9D4', fontSize: 13, marginTop: 4 },
  barTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.18)',
    marginTop: 14,
    overflow: 'hidden',
  },
  barFill: { height: '100%', borderRadius: 3, backgroundColor: colors.blue },
  sectionHeading: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.navy,
    marginTop: 30,
    marginBottom: 12,
  },
  empty: { fontSize: 14, color: colors.muted },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
    gap: 14,
  },
  rowMe: { borderColor: colors.blue, backgroundColor: colors.blueSoft },
  rank: { fontSize: 18, fontWeight: '700', color: colors.muted, width: 32 },
  rowBody: { flex: 1 },
  rowName: { fontSize: 15, fontWeight: '600', color: colors.navy },
  rowNameMe: { color: colors.blue },
  rowMeta: { fontSize: 12, color: colors.faint, marginTop: 2 },
  xpPill: {
    backgroundColor: colors.blueSoft,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  xpPillText: { fontSize: 12, fontWeight: '700', color: colors.blue },
  note: { fontSize: 12, color: colors.faint, marginTop: 20, lineHeight: 18 },
})