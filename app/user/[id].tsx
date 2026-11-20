import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useReports } from '../../context/ReportsContext'
import { buildLeaderboard, XP_PER_LEVEL } from '../../lib/xp'
import TrustBadge from '../../components/TrustBadge'
import { trustForUser } from '../../lib/trust'
import { badgesFor } from '../../lib/badges'
import BadgeRow from '../../components/BadgeRow'
import ScreenHeader, { useHeaderScroll } from '../../components/ScreenHeader'
import { colors, layout, shadow } from '../../theme/colors'
import { font } from '../../theme/type'

// Public, read-only view of another searcher. Built entirely from the reports
// feed, which is already public, so this needs no new table or policy.
const UserProfile = () => {
  const router = useRouter()
  const { id } = useLocalSearchParams<{ id: string }>()
  const { reports, userId } = useReports()
  const { scrolled, scrollProps } = useHeaderScroll()

  const { row, theirReports } = useMemo(() => {
    const ranked = buildLeaderboard(reports)
    return {
      row: ranked.find((r) => r.ownerId === id),
      theirReports: reports.filter((r) => r.ownerId === id),
    }
  }, [reports, id])

  const isMe = id === userId
  const name = isMe ? 'You' : row?.ownerName ?? theirReports[0]?.ownerName ?? 'Unknown user'

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* The name and rank live in the identity block below now, so the
          header just says what kind of page this is, the way the item page
          says "Lost item" above the item's own title. */}
      <ScreenHeader
        title="Profile"
        scrolled={scrolled}
        onBack={() => router.back()}
      />

      <ScrollView {...scrollProps} contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          {/* The page is reached by tapping a name, so it opens with the
              person rather than with a statistic. No avatar upload exists
              yet, so the initial stands in, as it does everywhere else. */}
          <View style={styles.identity}>
            <View style={styles.avatar}>
              <Text style={styles.avatarLetter}>{name.charAt(0).toUpperCase()}</Text>
            </View>
            <Text style={styles.identityName} numberOfLines={1}>{name}</Text>
            <Text style={styles.identityMeta}>
              {row ? `Rank ${row.rank} on Grounds` : 'Not ranked yet'}
            </Text>
          </View>

          {/* Trust moved out of the header when the band went, so it reads
              as content rather than chrome. */}
          <View style={styles.bandTrust}>
            <TrustBadge trust={trustForUser(reports, id)} detailed />
          </View>

          {row ? (
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Total XP</Text>
              <Text style={styles.cardValue}>{row.xp} XP</Text>
              <View style={styles.barTrack}>
                <View
                  style={[styles.barFill, { width: `${(row.xpIntoLevel / XP_PER_LEVEL) * 100}%` }]}
                />
              </View>
              <Text style={styles.cardLabel}>
                {row.xpToNextLevel} XP to level {row.level + 1}
              </Text>
            </View>
          ) : null}

          <View style={styles.stats}>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{row?.posted ?? 0}</Text>
              <Text style={styles.statLabel}>Posted</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{row?.recovered ?? 0}</Text>
              <Text style={styles.statLabel}>Recovered</Text>
            </View>
          </View>

          <View style={styles.badgeWrap}>
            <BadgeRow badges={badgesFor(reports, id)} />
          </View>

          <Text style={styles.sectionHeading}>Their reports</Text>

          {theirReports.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No reports to show.</Text>
            </View>
          ) : (
            theirReports.map((report) => (
              <TouchableOpacity
                key={report.id}
                style={styles.reportRow}
                onPress={() => router.push(`/item/${report.id}`)}
                accessibilityRole="button"
              >
                <View style={styles.reportBody}>
                  <Text style={styles.reportTitle} numberOfLines={1}>{report.title}</Text>
                  <Text style={styles.reportMeta} numberOfLines={1}>
                    {report.location || 'No location given'}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.inkSoft} />
              </TouchableOpacity>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

export default UserProfile

const styles = StyleSheet.create({
  identity: { alignItems: 'center', paddingTop: 4, paddingBottom: 22 },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.markerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: { ...font.bold, fontSize: 34, color: colors.marker },
  identityName: {
    ...font.bold,
    fontSize: 24,
    color: colors.ink,
    marginTop: 14,
    letterSpacing: -0.5,
  },
  identityMeta: { ...font.regular, fontSize: 14, color: colors.inkMid, marginTop: 3 },
  safeArea: { flex: 1, backgroundColor: colors.ink },
  bandTrust: { marginBottom: 14, alignSelf: 'flex-start' },
  badgeWrap: { marginTop: 14 },
  scroll: {
    alignItems: 'center',
    paddingTop: 18,
    paddingBottom: 60,
    paddingHorizontal: 16,
    backgroundColor: colors.background,
    flexGrow: 1,
  },
  column: { width: '100%', maxWidth: layout.maxWidth },
  card: {
    ...shadow.card,
    backgroundColor: colors.surface,
    borderRadius: layout.radiusLg,
    padding: 20,
  },
  cardLabel: { ...font.medium, fontSize: 13, color: colors.inkSoft },
  cardValue: { ...font.bold, fontSize: 36, color: colors.ink, letterSpacing: -1, marginTop: 2 },
  barTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.background,
    marginTop: 16,
    marginBottom: 8,
    overflow: 'hidden',
  },
  barFill: { height: '100%', borderRadius: 3, backgroundColor: colors.marker },
  stats: { flexDirection: 'row', gap: 10, marginTop: 12 },
  stat: {
    ...shadow.card,
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    paddingVertical: 16,
    alignItems: 'center',
  },
  statValue: { ...font.bold, fontSize: 22, color: colors.ink },
  statLabel: { ...font.regular, fontSize: 11, color: colors.inkSoft, marginTop: 4 },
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
    paddingVertical: 28,
    alignItems: 'center',
  },
  emptyText: { ...font.regular, fontSize: 13, color: colors.inkMid },
  reportRow: {
    ...shadow.card,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    padding: 13,
    marginBottom: 9,
    gap: 12,
  },
  reportBody: { flex: 1 },
  reportTitle: { ...font.semibold, fontSize: 15, color: colors.ink },
  reportMeta: { ...font.regular, fontSize: 12, color: colors.inkSoft, marginTop: 2 },
})