import { useCallback, useEffect, useRef, useState } from 'react'
import NotifyReturn from '../../components/NotifyReturn'
import VenmoButton from '../../components/VenmoButton'
import { reportError } from '../../lib/reports'
import {
  Alert,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'

// Alert buttons do not render on the web build, so the browser dialog
// stands in there. Same approach as the friends list.
type WebConfirm = { confirm?: (message: string) => boolean }
const web = globalThis as unknown as WebConfirm
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useReports } from '../../context/ReportsContext'
import { useFavorites } from '../../context/FavoritesContext'
import { useToast } from '../../context/ToastContext'
import { notifyUser } from '../../lib/notifications'
import { supabase } from '../../lib/supabase'
import TrustBadge from '../../components/TrustBadge'
import ReportActions from '../../components/ReportActions'
import Photo from '../../components/Photo'
import { trustForUser } from '../../lib/trust'
import { tapLight, tapSuccess } from '../../lib/haptics'
import ScreenHeader, { HeaderButton, useHeaderScroll } from '../../components/ScreenHeader'
import Avatar from '../../components/Avatar'
import RewardBadge from '../../components/RewardBadge'
import PopOnChange from '../../components/PopOnChange'
import { colors, layout, shadow } from '../../theme/colors'
import { font } from '../../theme/type'
import { STATE_COLOR, STATE_TINT, labelOf, stateOf, timeLeft } from '../../lib/reportState'

// Detail view for a single lost item report.
// Searchers request to join here, owners approve or decline.
// AI Use: Updated with Claude on 2026-11-20 for searches posted as "Everyone",
// which need no approval: joining is instant (the database approves the
// request), so the wording here says "join" instead of "request to join".


const ItemDetail = () => {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  // No history after a web refresh or deep link, so default back to home.
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'))
  const {
    reports,
    userId,
    requestsLoading,
    requestsError,
    refreshRequests,
    getReport,
    requestToJoin,
    approveRequest,
    declineRequest,
    requestsForReport,
    loading,
    loadError,
    refreshReports,
  } = useReports()
  const { showToast } = useToast()
  const { isFavorite, toggleFavorite } = useFavorites()
  // Source / AI Citation
  // Looks up the signed-in user's name to use as the join requester
  // AI Use: Generated with Claude on 2026-10-25
  // Prompt: replace the hard-coded requester with the signed-in user's name and include it in the notification

  const [myName, setMyName] = useState('Someone')

  useEffect(() => {
    void supabase.auth.getSession().then(({ data: { session } }) => {
      const user = session?.user
      const name = [user?.user_metadata?.full_name, user?.user_metadata?.name, user?.email]
        .find((value): value is string => typeof value === 'string' && value.trim().length > 0)
      if (name) setMyName(name.trim())
    })
  }, [])

  const report = getReport(id)
  const requests = report ? requestsForReport(report.id) : []
  const isOwner = !!userId && report?.ownerId === userId

  // Handles by person, not by report. The user_payouts policy only answers
  // for somebody on the other side of a rewarded report from you, so asking
  // for the wrong person simply returns nothing. Which ids are worth asking
  // about depends on which side of this report you are on.
  const [handles, setHandles] = useState<Record<string, string>>({})
  const wanted = !report?.rewardCents || !userId
    ? []
    : isOwner
      ? requests.filter((q) => q.status === 'approved').map((q) => q.requesterId)
      : [report.ownerId]
  const wantedKey = wanted.join(',')

  useEffect(() => {
    let active = true
    const ids = wantedKey ? wantedKey.split(',') : []
    if (ids.length === 0) { setHandles({}); return }
    supabase
      .from('user_payouts')
      .select('user_id, venmo_handle')
      .in('user_id', ids)
      .then(({ data }) => {
        if (!active) return
        const next: Record<string, string> = {}
        for (const row of data ?? []) next[row.user_id] = row.venmo_handle
        setHandles(next)
      })
    return () => { active = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantedKey])
  const mine = requests.find((q) => q.requesterId === userId)
  // False for searches posted as "Everyone": joining is approved straight away.
  const needsApproval = report?.requiresApproval ?? true
  const [busy, setBusy] = useState(false)
  const { scrolled, scrollProps } = useHeaderScroll()
  const [refreshing, setRefreshing] = useState(false)

  // Every other scrollable screen pulls to refresh, so this one does too.
  // A gesture that works in four places and not in the fifth reads as broken.
  const onPullRefresh = async () => {
    setRefreshing(true)
    try {
      await Promise.all([refreshReports(), refreshRequests()])
    } finally {
      setRefreshing(false)
    }
  }
  const [actionError, setActionError] = useState<string | null>(null)
  const acting = useRef(false)
  const message = (requestId: string) => router.push(`/chat/${requestId}`)
  // A found report is someone holding an item, so every "search" and "join"
  // on this page becomes a claim.
  const found = report?.kind === 'found'

  useFocusEffect(useCallback(() => {
    setActionError(null)
    void refreshRequests()
    void refreshReports()
    // Poll while the detail page is open so the other participant sees decisions.
    const timer = setInterval(() => { void refreshRequests(); void refreshReports() }, 10000)
    return () => clearInterval(timer)
  }, [refreshRequests, refreshReports, userId, id]))

  const act = async (action: () => Promise<void>) => {
    if (acting.current) return
    acting.current = true
    setBusy(true)
    setActionError(null)
    try { await action() }
    catch (error) { setActionError(reportError(error)) }
    finally { acting.current = false; setBusy(false) }
  }

  // Source / AI Citation
  // Sends a join request, then notifies the report's owner with notifyUser
  // AI Use: Generated with Claude on 2026-11-01
  // Prompt: create a function that sends a join request and notifies the owner of the report with notifyUser
  const joinSearch = async () => {
    if (!report) return
    await requestToJoin(report.id)
    try {
      // A found report is somebody holding an item, so this is a claim on
      // their item and not a request to help them look for one. The type
      // differs too, so the stored row says which thing happened rather than
      // leaving the wording to carry it alone.
      await notifyUser({
        userId: report.ownerId,
        type: found ? 'claim_request' : 'join_request',
        title: found
          ? (needsApproval ? `${myName} says this might be theirs` : `${myName} claimed this item`)
          : (needsApproval ? `${myName} wants to join your search` : `${myName} joined your search`),
        body: report.title,
        reportId: report.id,
      })
    } catch (error) {
      showToast(`Could not notify the owner: ${reportError(error)}`)
    }
  }

  // Source / AI Citation
  // Approves or declines a join request, then notifies the requester with notifyUser
  // AI Use: Generated with Claude on 2026-11-01
  // Prompt: create a function that approves or declines a join request and notifies the requester with notifyUser
  const decideRequest = async (requestId: string, requesterId: string, approved: boolean) => {
    if (!report) return
    await (approved ? approveRequest(requestId) : declineRequest(requestId))
    try {
      await notifyUser({
        userId: requesterId,
        type: approved ? 'request_approved' : 'request_declined',
        title: found
          ? (approved ? 'Your claim was approved' : 'Your claim was declined')
          : (approved ? 'Your request to join was approved' : 'Your request to join was declined'),
        body: report.title,
        reportId: report.id,
      })
    } catch (error) {
      showToast(`Could not notify the requester: ${reportError(error)}`)
    }
  }

  // Removing someone who was approved. declineRequest already writes the
  // status; until now the policy refused it on anything but a pending row.
  //
  // Everything that gates on status = 'approved' follows from this on its
  // own. They lose the chat, the thread leaves their inbox, they can no
  // longer confirm a drop-off, and on a friends-only report they lose read
  // access. Their XP for joining stays, because they did join.
  const removeSearcher = async (requestId: string, requesterId: string, name: string) => {
    if (!report) return
    await declineRequest(requestId)
    try {
      await notifyUser({
        userId: requesterId,
        type: 'request_removed',
        title: found ? 'Your claim was withdrawn' : 'You were removed from a search',
        body: report.title,
        reportId: report.id,
      })
    } catch (error) {
      showToast(`Could not notify ${name}: ${reportError(error)}`)
    }
    showToast(found ? `Withdrew ${name}'s claim` : `Removed ${name}`)
  }

  const confirmRemove = (requestId: string, requesterId: string, name: string) => {
    const message = found
      ? `Withdraw ${name}'s claim? They lose the chat and the item goes back to unclaimed.`
      : `Remove ${name} from this search? They lose the chat and can no longer mark the item dropped off.`
    if (Platform.OS === 'web') {
      if (web.confirm?.(message) ?? true) void act(() => removeSearcher(requestId, requesterId, name))
      return
    }
    Alert.alert(found ? 'Withdraw claim' : 'Remove searcher', message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => void act(() => removeSearcher(requestId, requesterId, name)),
      },
    ])
  }

  if (!report) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.missing}>
          <Ionicons name="help-circle-outline" size={32} color={colors.inkSoft} />
          <Text style={styles.missingText}>
            {loading
              ? 'Loading report…'
              : loadError
                ? 'Could not load this report.'
                : 'That report no longer exists.'}
          </Text>
          {loadError ? (
            <TouchableOpacity style={styles.retry} onPress={() => void refreshReports()}>
              <Text style={styles.retryText}>Try again</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity onPress={goBack}>
            <Text style={styles.back}>Go back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    )
  }

  const state = stateOf(report)

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* The item's own name is the heading in the body, so the header just
          says what kind of page this is, the way the kit does. */}
      <ScreenHeader
        title={found ? 'Found item' : 'Lost item'}
        scrolled={scrolled}
        onBack={goBack}
        actions={
          // Owner only, and not once it is recovered: the database refuses
          // that edit, so offering the button would be a dead end.
          isOwner && report?.status !== 'resolved' ? (
            <HeaderButton
              icon="create-outline"
              label="Edit this report"
              onPress={() => router.push(`/edit/${report!.id}`)}
            />
          ) : undefined
        }
      />

      <ScrollView
        {...scrollProps}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onPullRefresh()}
            tintColor={colors.marker}
            colors={[colors.marker]}
          />
        }
      >
        <View style={styles.column}>
          <View style={styles.heroWrap}>
            {report.imageUri ? (
              <Photo uri={report.imageUri} style={styles.hero} />
            ) : (
              <View style={[styles.hero, styles.heroEmpty]}>
                <Ionicons name="image-outline" size={28} color={colors.inkSoft} />
                <Text style={styles.heroEmptyText}>No photo</Text>
              </View>
            )}
            {/* Same heart as the feed tile, same corner, so saving works the
                same whether you are scanning the grid or reading the item. */}
            <TouchableOpacity
              style={styles.heart}
              onPress={() => { toggleFavorite(report.id); isFavorite(report.id) ? tapLight() : tapSuccess() }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityState={{ selected: isFavorite(report.id) }}
              accessibilityLabel={isFavorite(report.id) ? 'Remove from favorites' : 'Save to favorites'}
            >
              <PopOnChange active={isFavorite(report.id)}>
                <Ionicons
                  name={isFavorite(report.id) ? 'heart' : 'heart-outline'}
                  size={20}
                  color={isFavorite(report.id) ? colors.alert : colors.ink}
                />
              </PopOnChange>
            </TouchableOpacity>

            {/* Status rides on the photo the way the kit does it, so it is read
                before the title instead of being buried in a table. */}
            <View style={[styles.statusChip, { backgroundColor: STATE_TINT[state] }]}>
              <Text style={[styles.statusChipText, { color: STATE_COLOR[state] }]}>
                {labelOf(report)}
              </Text>
            </View>
          </View>

          <Text style={styles.title}>{report.title}</Text>

          {/* The disclaimer rides with the badge rather than living in a
              footer. Someone deciding whether to go looking for this should
              read what the reward is and what it is not in the same glance. */}
          {report.rewardCents ? (
            <View style={styles.rewardBlock}>
              <RewardBadge cents={report.rewardCents} size="large" />
              <Text style={styles.rewardNote}>
                Offered by the person who posted this. PinIt shows the amount
                and does not handle the payment.
              </Text>
            </View>
          ) : null}

          <View style={styles.factRow}>
            <Ionicons name="time-outline" size={15} color={colors.inkSoft} />
            <Text style={styles.factText}>
              {report.createdAt.toLocaleString([], {
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              })}
              {state === 'active' || state === 'urgent'
                ? ` · ${timeLeft(report.expiresAt)}`
                : ''}
            </Text>
          </View>

          <View style={styles.factRow}>
            <Ionicons name="location-outline" size={15} color={colors.inkSoft} />
            <Text style={styles.factText}>
              {report.location || 'Location not specified'}
            </Text>
          </View>

          <Text style={styles.description}>{report.description}</Text>

          {report.status === 'ready_for_pickup' ? (
            <View style={styles.banner}>
              <Text style={styles.bannerText}>
                Ready for pickup at {report.returnLocation}.
              </Text>
              {isOwner ? (
                <TouchableOpacity onPress={() => router.push('/mine')}>
                  <Text style={styles.back}>Manage pickup or reopen search</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          {/* The structured location finally gets somewhere to live. Hidden
              entirely when the poster left all three blank, rather than
              showing an empty panel. */}
          {report.building || report.floor || report.room ? (
            <View style={styles.infoPanel}>
              <Text style={styles.infoHeading}>Additional information</Text>
              {report.building ? (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>BUILDING</Text>
                  <Text style={styles.infoValue}>{report.building}</Text>
                </View>
              ) : null}
              {report.floor ? (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>FLOOR</Text>
                  <Text style={styles.infoValue}>{report.floor}</Text>
                </View>
              ) : null}
              {report.room ? (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>ROOM</Text>
                  <Text style={styles.infoValue}>{report.room}</Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {/* Tap through to the poster, the same way a name on Ranks does.
              Their photo comes from public.user_profiles via the reports
              context, so this card and the profile it opens always agree. */}
          <TouchableOpacity
            style={styles.poster}
            onPress={() => router.push(`/user/${report.ownerId}`)}
            accessibilityRole="button"
            accessibilityLabel={`View ${report.ownerName}'s profile`}
          >
            <Avatar uri={report.ownerAvatarUrl} name={report.ownerName} size={40} />
            <View style={styles.posterBody}>
              <Text style={styles.posterLabel}>Posted by</Text>
              <Text style={styles.posterName} numberOfLines={1}>{report.ownerName}</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.inkSoft} />
          </TouchableOpacity>

          <ReportActions
            reportId={report.id}
            title={report.title}
            description={report.description}
          />

          {actionError ? <Text accessibilityRole="alert" style={styles.error}>{actionError}</Text> : null}
          {requestsError ? (
            <TouchableOpacity onPress={() => void refreshRequests()}>
              <Text style={styles.error}>Could not load search requests. Tap to retry.</Text>
            </TouchableOpacity>
          ) : null}
          {requestsLoading ? <Text style={styles.sectionNote}>Checking search requests…</Text> : null}

          {!isOwner && !userId ? (
            <TouchableOpacity style={styles.joinButton} onPress={() => router.push('/')}>
              <Text style={styles.joinButtonText}>
                {found ? 'Log in to claim this' : 'Log in to join this search'}
              </Text>
            </TouchableOpacity>
          ) : null}

          {!isOwner && userId && mine ? (
            <View style={[styles.banner, mine.status === 'approved' ? styles.bannerOk : null]}>
              <Text style={styles.bannerText}>
                {mine.status === 'pending'
                  ? 'Request sent. Waiting for the owner to approve.'
                  : mine.status === 'approved'
                    ? needsApproval
                      ? 'Your request was approved. You are in this search.'
                      : 'You joined this search. You can message the owner.'
                    : 'The owner declined this request.'}
              </Text>
              {mine.status === 'approved' ? (
                <View style={styles.participantActions}>
                  <TouchableOpacity accessibilityRole="button" style={[styles.joinButton, styles.participantMessage]} onPress={() => message(mine.id)}>
                    <Text style={styles.joinButtonText}>Message</Text>
                  </TouchableOpacity>
                  {report.status === 'active' ? <NotifyReturn key={`${userId}:${mine.id}`} reportId={report.id} /> : null}
                </View>
              ) : null}
              {/* The nudge, not the main path. The owner normally sends the
                  reward from their own side; this is for when they have not.
                  A request still has to be approved inside Venmo. */}
              {mine.status === 'approved' && report.rewardCents && handles[report.ownerId] ? (
                <VenmoButton
                  mode="request"
                  handle={handles[report.ownerId]}
                  cents={report.rewardCents}
                  itemTitle={report.title}
                />
              ) : null}
            </View>
          ) : null}

          {!isOwner && userId && !mine && !requestsLoading && !requestsError ? (
            (found
              ? report.status !== 'resolved'
              : report.status === 'active' && report.expiresAt.getTime() > Date.now()
            ) ? (
              <TouchableOpacity style={[styles.joinButton, busy && styles.disabled]} disabled={busy}
                onPress={() => void act(joinSearch)}>
                <Text style={styles.joinButtonText}>
                  {found
                    ? busy ? 'Sending…' : 'This might be mine'
                    : needsApproval
                      ? busy ? 'Sending…' : 'Request to join this search'
                      : busy ? 'Joining…' : 'Join this search'}
                </Text>
              </TouchableOpacity>
            ) : (
              <Text style={styles.sectionNote}>
                {found
                  ? 'This item has already been returned.'
                  : 'This search is no longer accepting requests.'}
              </Text>
            )
          ) : null}

          {isOwner ? (
            <>
              <Text style={styles.sectionHeading}>
                {found ? 'Claims' : needsApproval ? 'Search requests' : 'Searchers'} ({requests.length})
              </Text>
              <Text style={styles.sectionNote}>
                {found
                  ? 'Approve someone to open a chat and arrange handing it over.'
                  : needsApproval
                    ? 'Approve someone to let them join your search.'
                    : 'Anyone can join this search. They can message you right away.'}
              </Text>
              {!requestsLoading && !requestsError && requests.length === 0 ? (
                <Text style={styles.empty}>
                  {found
                    ? 'Nobody has claimed this yet.'
                    : needsApproval ? 'No one has asked to join yet.' : 'No one has joined yet.'}
                </Text>
              ) : null}
              {requests.map((q) => (
                <View key={q.id} style={styles.requestCard}>
                  {/* The whole header opens their profile. Approving a
                      stranger to search for your things is a judgement
                      call, so looking them up has to be one tap. The
                      Approve and Decline buttons are siblings of this,
                      not children, because a touchable inside a touchable
                      renders as nested buttons on web. */}
                  <TouchableOpacity
                    style={styles.requestTop}
                    activeOpacity={0.7}
                    onPress={() => router.push(`/user/${q.requesterId}`)}
                    accessibilityRole="button"
                    accessibilityLabel={`View ${q.requesterName}'s profile`}
                  >
                    <Avatar uri={q.requesterAvatarUrl} name={q.requesterName} size={36} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.requestName}>{q.requesterName}</Text>
                      <Text style={styles.requestMeta}>
                        {q.status === 'pending' ? 'Awaiting approval' : !needsApproval && q.status === 'approved' ? 'Joined' : q.status}
                      </Text>
                      {/* Approving lets a stranger search for your property, so
                          show what they have actually returned before now. */}
                      <View style={styles.requestTrust}>
                        <TrustBadge trust={trustForUser(reports, q.requesterId)} detailed />
                      </View>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={colors.inkSoft} />
                  </TouchableOpacity>
                  {q.status === 'pending' ? (
                    <View style={styles.requestActions}>
                      <TouchableOpacity disabled={busy} style={[styles.action, styles.approve, busy && styles.disabled]}
                        onPress={() => void act(() => decideRequest(q.id, q.requesterId, true))}>
                        <Text style={styles.approveText}>Approve</Text>
                      </TouchableOpacity>
                      <TouchableOpacity disabled={busy} style={[styles.action, styles.decline, busy && styles.disabled]}
                        onPress={() => void act(() => decideRequest(q.id, q.requesterId, false))}>
                        <Text style={styles.declineText}>Decline</Text>
                      </TouchableOpacity>
                    </View>
                  ) : null}
                  {/* The main path for a reward: the person who owes it
                      sends it, to the person they approved, by name. */}
                  {q.status === 'approved' && report.rewardCents && handles[q.requesterId] ? (
                    <VenmoButton
                      mode="pay"
                      handle={handles[q.requesterId]}
                      cents={report.rewardCents}
                      itemTitle={report.title}
                      payeeName={q.requesterName.split(' ')[0]}
                    />
                  ) : null}
                  {/* A declined or removed person can be let back in. The
                      unique constraint on (report_id, requester_id) means
                      they cannot ask twice, so without this the owner's
                      first no would be final and removing somebody would be
                      permanent. */}
                  {q.status === 'declined' ? (
                    <TouchableOpacity
                      disabled={busy}
                      style={[styles.action, styles.approve, busy && styles.disabled]}
                      accessibilityRole="button"
                      accessibilityLabel={`Let ${q.requesterName} back in`}
                      onPress={() => void act(() => decideRequest(q.id, q.requesterId, true))}
                    >
                      <Text style={styles.approveText}>
                        {found ? 'Accept claim' : 'Let back in'}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                  {q.status === 'approved' ? (
                    <View style={styles.requestActions}>
                      <TouchableOpacity
                        accessibilityRole="button"
                        disabled={busy}
                        style={[styles.action, styles.approve, busy && styles.disabled]}
                        onPress={() => message(q.id)}
                      >
                        <Text style={styles.approveText}>Message</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${q.requesterName} from this search`}
                        disabled={busy}
                        style={[styles.action, styles.decline, busy && styles.disabled]}
                        onPress={() => confirmRemove(q.id, q.requesterId, q.requesterName)}
                      >
                        <Text style={styles.declineText}>
                          {found ? 'Withdraw' : 'Remove'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  ) : null}
                </View>
              ))}
            </>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

export default ItemDetail

const styles = StyleSheet.create({
  participantActions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  participantMessage: { flex: 1, marginTop: 0 },
  disabled: { opacity: 0.5 },
  error: { ...font.regular, color: colors.danger, marginTop: 12 },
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
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  missingText: { ...font.regular, fontSize: 15, color: colors.surface },
  retry: {
    backgroundColor: colors.marker,
    borderRadius: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  retryText: { ...font.semibold, fontSize: 14, color: colors.surface },
  back: { ...font.medium, fontSize: 14, color: colors.headerMuted },
  hero: {
    width: '100%',
    height: 220,
    borderRadius: layout.radiusLg,
    backgroundColor: colors.surface,
  },
  heroEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  heroEmptyText: { ...font.medium, color: colors.inkSoft, fontSize: 13 },
  title: { ...font.bold, fontSize: 26, color: colors.ink, marginTop: 14, letterSpacing: -0.6 },
  rewardBlock: { gap: 7, marginTop: 12 },
  rewardNote: { ...font.regular, fontSize: 12, lineHeight: 17, color: colors.inkSoft },
  heroWrap: { position: 'relative' },
  heart: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusChip: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    borderRadius: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  statusChipText: { ...font.bold, fontSize: 11, letterSpacing: 0.3 },
  factRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  factText: { ...font.medium, fontSize: 13, color: colors.inkSoft, flex: 1 },
  infoPanel: {
    backgroundColor: colors.markerSoft,
    borderRadius: layout.radius,
    paddingHorizontal: 14,
    paddingVertical: 13,
    marginTop: 18,
    gap: 8,
  },
  infoHeading: {
    ...font.bold,
    fontSize: 13,
    color: colors.ink,
    letterSpacing: 0.2,
    marginBottom: 2,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
  },
  infoLabel: { ...font.semibold, fontSize: 11, color: colors.inkMid, letterSpacing: 0.6 },
  infoValue: { ...font.semibold, fontSize: 13, color: colors.ink, flexShrink: 1, textAlign: 'right' },
  poster: {
    ...shadow.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    padding: 12,
    marginTop: 18,
  },
  posterBody: { flex: 1 },
  posterLabel: { ...font.medium, fontSize: 11, color: colors.inkSoft, letterSpacing: 0.4 },
  posterName: { ...font.semibold, fontSize: 15, color: colors.ink, marginTop: 1 },
  description: { ...font.regular, fontSize: 15, color: colors.inkMid, marginTop: 8, lineHeight: 22 },
  joinButton: {
    backgroundColor: colors.marker,
    borderRadius: 9,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 18,
  },
  joinButtonText: { ...font.semibold, color: colors.surface, fontSize: 16 },
  banner: {
    backgroundColor: colors.markerSoft,
    borderRadius: 9,
    padding: 14,
    marginTop: 18,
  },
  bannerOk: { backgroundColor: colors.recoveredSoft },
  bannerText: { ...font.medium, fontSize: 13, color: colors.ink, lineHeight: 19 },
  sectionHeading: {
    ...font.bold,
    fontSize: 13,
    color: colors.inkSoft,
    letterSpacing: 0.4,
    marginTop: 26,
  },
  sectionNote: { ...font.regular, fontSize: 13, color: colors.inkSoft, marginTop: 4, marginBottom: 12 },
  empty: { ...font.regular, fontSize: 14, color: colors.inkMid },
  requestCard: {
    ...shadow.card,
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    padding: 14,
    marginBottom: 9,
  },
  requestTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  requestTrust: { marginTop: 5 },
  requestName: { ...font.semibold, fontSize: 15, color: colors.ink },
  requestMeta: {
    ...font.regular,
    fontSize: 12,
    color: colors.inkSoft,
    marginTop: 2,
    textTransform: 'capitalize',
  },
  requestActions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  action: { flex: 1, borderRadius: 8, paddingVertical: 11, alignItems: 'center' },
  approve: { backgroundColor: colors.recoveredSoft },
  approveText: { ...font.bold, fontSize: 13, color: colors.recovered },
  decline: { backgroundColor: colors.alertSoft },
  declineText: { ...font.bold, fontSize: 13, color: colors.alert },
})