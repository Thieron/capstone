import { useEffect, useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useReports } from '../../context/ReportsContext'
import { XP_PER_LEVEL } from '../../lib/xp'
import TrustBadge from '../../components/TrustBadge'
import { trustForUser } from '../../lib/trust'
import { badgesFor } from '../../lib/badges'
import BadgeRow from '../../components/BadgeRow'
import ScreenHeader, { useHeaderScroll } from '../../components/ScreenHeader'
import Avatar from '../../components/Avatar'
import { fetchProfile, type Profile } from '../../lib/profiles'
import { fetchConversations } from '../../lib/messages'
import { colors, layout, shadow } from '../../theme/colors'
import { font } from '../../theme/type'

// Public, read-only view of another searcher.
//
// The name and photo come from public.user_profiles rather than from the
// name copied onto their reports when they posted. That copy is a snapshot
// and goes stale the moment someone renames, so two screens could show the
// same person under two different names.
const UserProfile = () => {
  const router = useRouter()
  const { id } = useLocalSearchParams<{ id: string }>()
  // Reached by a deep link or a page refresh there is no history to pop,
  // and router.back() then warns that GO_BACK was not handled and does
  // nothing. Every other screen already falls back to the feed.
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'))
  const { reports, userId, leaderboard } = useReports()
  const { scrolled, scrollProps } = useHeaderScroll()

  const { row, theirReports } = useMemo(() => ({
    row: leaderboard.find((r) => r.ownerId === id),
    theirReports: reports.filter((r) => r.ownerId === id),
  }), [leaderboard, reports, id])

  // If the two of you already share a search, this page should not make
  // you go back out to Messages to find the thread. It is deliberately
  // only shown when a thread exists: messaging is tied to an approved
  // search request, not to being able to see somebody's profile, and
  // there is no "add friend" here for the same reason. A friend code is
  // unguessable and rate limited precisely so that nobody can be added
  // just because a stranger found their way to this page from the
  // leaderboard, which anyone can read.
  const [threadId, setThreadId] = useState<string | null>(null)
  useEffect(() => {
    let active = true
    if (!userId || userId === id) return
    void fetchConversations()
      .then((list) => {
        if (!active) return
        setThreadId(list.find((c) => c.partnerId === id)?.requestId ?? null)
      })
      .catch(() => { if (active) setThreadId(null) })
    return () => { active = false }
  }, [userId, id])

  // The leaderboard row already carries both, so the page paints immediately
  // for anyone ranked; the fetch then covers someone with no XP yet.
  const [profile, setProfile] = useState<Profile | null>(null)
  useEffect(() => {
    if (!id) return
    let active = true
    fetchProfile(id)
      .then((found) => { if (active) setProfile(found) })
      .catch(() => { /* The leaderboard row stands in. */ })
    return () => { active = false }
  }, [id])

  const isMe = id === userId
  const realName = profile?.displayName
    ?? row?.ownerName
    ?? theirReports[0]?.ownerName
    ?? 'Unknown user'
  const name = isMe ? 'You' : realName
  const avatarUrl = profile?.avatarUrl ?? row?.avatarUrl ?? null

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* The name and rank live in the identity block below now, so the
          header just says what kind of page this is, the way the item page
          says "Lost item" above the item's own title. */}
      <ScreenHeader
        title="Profile"
        scrolled={scrolled}
        onBack={goBack}
      />

      <ScrollView {...scrollProps} contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          {/* The page is reached by tapping a name, so it opens with the
              person rather than with a statistic. Their initial still stands
              in when they have no photo, which Avatar handles. */}
          <View style={styles.identity}>
            <Avatar uri={avatarUrl} name={realName} size={84} />
            <Text style={styles.identityName} numberOfLines={1}>{name}</Text>
            <Text style={styles.identityMeta}>
              {row ? `Rank ${row.rank} on Grounds` : 'Not ranked yet'}
            </Text>

            {threadId ? (
              <TouchableOpacity
                style={styles.messageButton}
                activeOpacity={0.8}
                onPress={() => router.push(`/chat/${threadId}`)}
                accessibilityRole="button"
                accessibilityLabel={`Message ${name}`}
              >
                <Ionicons name="chatbubble-ellipses-outline" size={16} color={colors.surface} />
                <Text style={styles.messageButtonText}>Message</Text>
              </TouchableOpacity>
            ) : null}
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
            <BadgeRow badges={badgesFor(reports, id, row?.level ?? 1)} />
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
  identityName: {
    ...font.bold,
    fontSize: 24,
    color: colors.ink,
    marginTop: 14,
    letterSpacing: -0.5,
  },
  identityMeta: { ...font.regular, fontSize: 14, color: colors.inkMid, marginTop: 3 },
  messageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 14,
    backgroundColor: colors.marker,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  messageButtonText: { ...font.semibold, fontSize: 14, color: colors.surface },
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