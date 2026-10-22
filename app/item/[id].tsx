import { useCallback, useRef, useState } from 'react'
import { reportError } from '../../lib/reports'
import { useToast } from '../../context/ToastContext'
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { useReports } from '../../context/ReportsContext'
import { colors, layout } from '../../theme/colors'

// Detail view for a single lost item report.
// Searchers request to join here, owners approve or decline.


const ItemDetail = () => {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { userId, requestsLoading, requestsError, refreshRequests, getReport, requestToJoin, approveRequest, declineRequest, requestsForReport, loading, loadError, refreshReports } =
    useReports()

  const report = getReport(id)
  const requests = report ? requestsForReport(report.id) : []
  const isOwner = !!userId && report?.ownerId === userId
  const mine = requests.find((q) => q.requesterId === userId)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const acting = useRef(false)
  const { showToast } = useToast()
  const message = () => showToast('Messaging is coming soon.')

  useFocusEffect(useCallback(() => {
    setActionError(null)
    void refreshRequests()
    // Poll while the detail page is open so the other participant sees decisions.
    const timer = setInterval(() => { void refreshRequests() }, 10000)
    return () => clearInterval(timer)
  }, [refreshRequests, userId, id]))

  const act = async (action: () => Promise<void>) => {
    if (acting.current) return
    acting.current = true
    setBusy(true)
    setActionError(null)
    try { await action() }
    catch (error) { setActionError(reportError(error)) }
    finally { acting.current = false; setBusy(false) }
  }

  if (!report) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.missing}>
          <Text style={styles.missingText}>{loading ? 'Loading report…' : loadError ? 'Could not load this report.' : 'That report no longer exists.'}</Text>
          {loadError ? <TouchableOpacity onPress={() => void refreshReports()}><Text>Retry</Text></TouchableOpacity> : null}
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={styles.back}>Go back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={styles.back}>← Back</Text>
          </TouchableOpacity>

          {report.imageUri ? (
            <Image source={{ uri: report.imageUri }} style={styles.hero} resizeMode="cover" />
          ) : (
            <View style={[styles.hero, styles.heroEmpty]}>
              <Text style={styles.heroEmptyText}>No photo</Text>
            </View>
          )}

          <Text style={styles.title}>{report.title}</Text>
          <Text style={styles.description}>{report.description}</Text>

          <View style={styles.metaCard}>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Posted by</Text>
              <Text style={styles.metaValue}>{report.ownerName}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Last seen</Text>
              <Text style={styles.metaValue}>{report.location || 'Not specified'}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Posted</Text>
              <Text style={styles.metaValue}>
                {report.createdAt.toLocaleString([], {
                  month: 'short',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Status</Text>
              <Text style={styles.metaValue}>
                {report.status === 'active' ? 'Active search' : 'Resolved'}
              </Text>
            </View>
          </View>

          {actionError ? <Text accessibilityRole="alert" style={styles.error}>{actionError}</Text> : null}
          {requestsError ? (
            <TouchableOpacity onPress={() => void refreshRequests()}>
              <Text style={styles.error}>Could not load search requests. Tap to retry.</Text>
            </TouchableOpacity>
          ) : null}
          {requestsLoading ? <Text style={styles.sectionNote}>Checking search requests…</Text> : null}

          {!isOwner && !userId ? (
            <TouchableOpacity style={styles.joinButton} onPress={() => router.push('/')}>
              <Text style={styles.joinButtonText}>Sign in to join this search</Text>
            </TouchableOpacity>
          ) : null}

          {!isOwner && userId && mine ? (
            <View style={[styles.banner, mine.status === 'approved' ? styles.bannerOk : null]}>
              <Text style={styles.bannerText}>
                {mine.status === 'pending'
                  ? 'Request sent. Waiting for the owner to approve.'
                  : mine.status === 'approved'
                  ? 'Your request was approved. You are in this search.'
                  : 'The owner declined this request.'}
              </Text>
              {mine.status === 'approved' ? (
                <TouchableOpacity accessibilityRole="button" style={styles.joinButton} onPress={message}>
                  <Text style={styles.joinButtonText}>Message</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          {!isOwner && userId && !mine && !requestsLoading && !requestsError ? (
            report.status === 'active' && report.expiresAt.getTime() > Date.now() ? (
              <TouchableOpacity style={[styles.joinButton, busy && styles.disabled]} disabled={busy}
                onPress={() => void act(() => requestToJoin(report.id))}>
                <Text style={styles.joinButtonText}>{busy ? 'Sending…' : 'Request to join this search'}</Text>
              </TouchableOpacity>
            ) : <Text style={styles.sectionNote}>This search is no longer accepting requests.</Text>
          ) : null}

          {isOwner ? (
            <>
              <Text style={styles.sectionHeading}>Search requests ({requests.length})</Text>
              <Text style={styles.sectionNote}>Approve someone to let them join your search.</Text>
              {!requestsLoading && !requestsError && requests.length === 0 ? (
                <Text style={styles.empty}>No one has asked to join yet.</Text>
              ) : null}
              {requests.map((q) => (
                <View key={q.id} style={styles.requestCard}>
                  <View style={styles.requestTop}>
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>{q.requesterName.charAt(0).toUpperCase()}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.requestName}>{q.requesterName}</Text>
                      <Text style={styles.requestMeta}>{q.status === 'pending' ? 'Awaiting approval' : q.status}</Text>
                    </View>
                  </View>
                  {q.status === 'pending' ? (
                    <View style={styles.requestActions}>
                      <TouchableOpacity disabled={busy} style={[styles.action, styles.approve, busy && styles.disabled]}
                        onPress={() => void act(() => approveRequest(q.id))}>
                        <Text style={styles.approveText}>Approve</Text>
                      </TouchableOpacity>
                      <TouchableOpacity disabled={busy} style={[styles.action, styles.decline, busy && styles.disabled]}
                        onPress={() => void act(() => declineRequest(q.id))}>
                        <Text style={styles.declineText}>Decline</Text>
                      </TouchableOpacity>
                    </View>
                  ) : null}
                  {q.status === 'approved' ? (
                    <TouchableOpacity accessibilityRole="button" style={styles.joinButton} onPress={message}>
                      <Text style={styles.joinButtonText}>Message</Text>
                    </TouchableOpacity>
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
  disabled: { opacity: 0.5 },
  error: { color: colors.danger, marginTop: 12 },
  safeArea: { flex: 1, backgroundColor: colors.background },
  scroll: { alignItems: 'center', paddingVertical: 24, paddingHorizontal: 16 },
  column: { width: '100%', maxWidth: layout.maxWidth },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  missingText: { fontSize: 15, color: colors.muted },
  back: { color: colors.muted, fontSize: 14, fontWeight: '500', marginBottom: 14 },
  hero: {
    width: '100%',
    height: 220,
    borderRadius: layout.radiusLg,
    backgroundColor: '#EEF1F6',
  },
  heroEmpty: { alignItems: 'center', justifyContent: 'center' },
  heroEmptyText: { color: colors.faint, fontSize: 14 },
  title: { fontSize: 26, fontWeight: '700', color: colors.navy, marginTop: 18 },
  description: { fontSize: 15, color: '#4B5160', marginTop: 8, lineHeight: 22 },
  metaCard: {
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginTop: 18,
    gap: 12,
  },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 16 },
  metaLabel: { fontSize: 13, color: colors.faint, fontWeight: '600' },
  metaValue: { fontSize: 13, color: colors.navy, flexShrink: 1, textAlign: 'right' },
  joinButton: {
    backgroundColor: colors.blue,
    borderRadius: 10,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 18,
  },
  joinButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  banner: {
    backgroundColor: colors.blueSoft,
    borderRadius: 10,
    padding: 14,
    marginTop: 18,
  },
  bannerOk: { backgroundColor: colors.greenSoft },
  bannerText: { fontSize: 13, color: colors.navy, lineHeight: 19 },
  sectionHeading: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.navy,
    marginTop: 30,
  },
  sectionNote: { fontSize: 13, color: colors.faint, marginTop: 4, marginBottom: 14 },
  empty: { fontSize: 14, color: colors.muted },
  requestCard: {
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
  },
  requestTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.blue, fontWeight: '700', fontSize: 15 },
  requestName: { fontSize: 15, fontWeight: '600', color: colors.navy },
  requestMeta: { fontSize: 12, color: colors.faint, marginTop: 2, textTransform: 'capitalize' },
  requestActions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  action: { flex: 1, borderRadius: 9, paddingVertical: 10, alignItems: 'center' },
  approve: { backgroundColor: colors.greenSoft },
  approveText: { color: colors.green, fontSize: 13, fontWeight: '700' },
  decline: { backgroundColor: '#FAE9E7' },
  declineText: { color: colors.danger, fontSize: 13, fontWeight: '700' },
})
