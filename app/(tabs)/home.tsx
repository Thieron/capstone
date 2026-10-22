import { useState } from 'react'
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { useReports } from '../../context/ReportsContext'
import ReportCard from '../../components/ReportCard'
import { colors, layout } from '../../theme/colors'

// Active feed. Shows every lost item report that has not been resolved yet.
const Feed = () => {
  const router = useRouter()
  const { activeReports, loading, loadError, refreshReports } = useReports()
  const [refreshing, setRefreshing] = useState(false)

  const onRefresh = async () => {
    setRefreshing(true)
    try {
      await refreshReports()
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.column}>
          <View style={styles.header}>
            <View>
              <Text style={styles.heading}>Active Lost Items</Text>
              <Text style={styles.subheading}>Reports near you on Grounds</Text>
            </View>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{activeReports.length}</Text>
            </View>
          </View>

          {loading ? <Text style={styles.statusText}>Loading reports…</Text> : null}

          {loadError ? (
            <TouchableOpacity style={styles.errorCard} onPress={() => void refreshReports()}>
              <Text style={styles.errorText}>Could not load reports. Tap to retry.</Text>
            </TouchableOpacity>
          ) : null}

          {!loading && !loadError && activeReports.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>📭</Text>
              <Text style={styles.emptyTitle}>Nothing reported yet</Text>
              <Text style={styles.emptyText}>
                When someone nearby loses an item, it will show up here.
              </Text>
              <TouchableOpacity style={styles.emptyButton} onPress={() => router.push('/report')}>
                <Text style={styles.emptyButtonText}>Report a Lost Item</Text>
              </TouchableOpacity>
            </View>
          ) : (
            activeReports.map((report) => (
              <TouchableOpacity
                key={report.id}
                activeOpacity={0.7}
                onPress={() => router.push(`/item/${report.id}`)}
              >
                <ReportCard report={report} />
              </TouchableOpacity>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

export default Feed

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scroll: {
    alignItems: 'center',
    paddingTop: 24,
    paddingBottom: 110,
    paddingHorizontal: 16,
  },
  column: { width: '100%', maxWidth: layout.maxWidth },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  heading: { fontSize: 26, fontWeight: '700', color: colors.navy },
  subheading: { fontSize: 14, color: colors.muted, marginTop: 4 },
  badge: {
    backgroundColor: colors.blueSoft,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginTop: 6,
  },
  badgeText: { color: colors.blue, fontSize: 13, fontWeight: '700' },
  statusText: { fontSize: 14, color: colors.muted },
  errorCard: {
    backgroundColor: '#FAE9E7',
    borderRadius: layout.radius,
    padding: 14,
  },
  errorText: { fontSize: 14, color: colors.danger, fontWeight: '600' },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: layout.radiusLg,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    paddingVertical: 36,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  emptyIcon: { fontSize: 32, marginBottom: 12 },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: colors.navy },
  emptyText: {
    fontSize: 14,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
  emptyButton: {
    backgroundColor: colors.blue,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 22,
    marginTop: 20,
  },
  emptyButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
})