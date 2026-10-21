import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useReports } from '../../context/ReportsContext'
import { colors, layout } from '../../theme/colors'

// Detail view for a single lost item report.
// Searchers request to join here, owners approve or decline.
const CURRENT_USER = 'Matt Vu'

const ItemDetail = () => {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { getReport, requestToJoin, approveRequest, declineRequest, requestsForReport, loading, loadError, refreshReports } =
    useReports()

  const report = getReport(id)
  const requests = report ? requestsForReport(report.id) : []
  const mine = requests.find((q) => q.requesterName === CURRENT_USER)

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

          {mine ? (
            <View style={[styles.banner, mine.status === 'approved' ? styles.bannerOk : null]}>
              <Text style={styles.bannerText}>
                {mine.status === 'pending'
                  ? 'Request sent. Waiting for the owner to approve.'
                  : mine.status === 'approved'
                  ? 'You are in this search. You can message the owner.'
                  : 'The owner declined this request.'}
              </Text>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.joinButton}
              onPress={() => requestToJoin(report.id, CURRENT_USER)}
            >
              <Text style={styles.joinButtonText}>Request to join this search</Text>
            </TouchableOpacity>
          )}

          <Text style={styles.sectionHeading}>Search requests ({requests.length})</Text>
          <Text style={styles.sectionNote}>
            Visible to the report owner. Approve someone to let them join.
          </Text>

          {requests.length === 0 ? (
            <Text style={styles.empty}>No one has asked to join yet.</Text>
          ) : (
            requests.map((q) => (
              <View key={q.id} style={styles.requestCard}>
                <View style={styles.requestTop}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {q.requesterName.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.requestName}>{q.requesterName}</Text>
                    <Text style={styles.requestMeta}>
                      {q.status === 'pending' ? 'Awaiting approval' : q.status}
                    </Text>
                  </View>
                </View>

                {q.status === 'pending' ? (
                  <View style={styles.requestActions}>
                    <TouchableOpacity
                      style={[styles.action, styles.approve]}
                      onPress={() => approveRequest(q.id)}
                    >
                      <Text style={styles.approveText}>Approve</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.action, styles.decline]}
                      onPress={() => declineRequest(q.id)}
                    >
                      <Text style={styles.declineText}>Decline</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

export default ItemDetail

const styles = StyleSheet.create({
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
