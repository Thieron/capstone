import { useState } from 'react'
import { reportError } from '../../lib/reports'
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { useReports } from '../../context/ReportsContext'
import ReportCard from '../../components/ReportCard'
import { colors, layout } from '../../theme/colors'
import { useToast } from '../../context/ToastContext'
import { tapSuccess } from '../../lib/haptics'

// Personal reports page. Owners resolve or extend their own reports here.
const MyReports = () => {
  const router = useRouter()
  const { myReports: reports, resolveReport, extendReport, loading, loadError, refreshReports } = useReports()
  const { showToast } = useToast()

  const [pending, setPending] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const update = async (id: string, extend: boolean) => {
    setPending(true)
    setSaveError(null)
    try {
      await (extend ? extendReport(id) : resolveReport(id))
      tapSuccess()
      showToast(extend ? 'Extended 24 hours' : 'Marked as resolved')
    } catch (error) {
      setSaveError(reportError(error))
    } finally {
      setPending(false)
    }
  }

  const active = reports.filter((r) => r.status === 'active')
  const resolved = reports.filter((r) => r.status === 'resolved')

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          <Text style={styles.heading}>My Reports</Text>
          <Text style={styles.subheading}>
            Resolve a report once you get your item back, or extend it to keep the
            search zone live.
          </Text>

          {saveError ? <Text accessibilityRole="alert">{saveError}</Text> : null}
          {loading ? <Text>Loading reports…</Text> : null}
          {loadError ? <TouchableOpacity onPress={() => void refreshReports()}><Text>Could not load reports. Tap to retry.</Text></TouchableOpacity> : null}
          {!loading && !loadError && reports.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>🗂️</Text>
              <Text style={styles.emptyTitle}>You have no reports</Text>
              <Text style={styles.emptyText}>
                Anything you post will appear here so you can manage it.
              </Text>
              <TouchableOpacity style={styles.emptyButton} onPress={() => router.push('/report')}>
                <Text style={styles.emptyButtonText}>Report a Lost Item</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {active.length > 0 ? (
            <>
              <Text style={styles.sectionHeading}>Active ({active.length})</Text>
              {active.map((report) => (
                <ReportCard
                  key={report.id}
                  report={report}
                  showStatus
                  footer={
                    <>
                      <TouchableOpacity
                        style={[styles.action, styles.resolve]}
                        disabled={pending}
                        onPress={() => update(report.id, false)}
                      >
                        <Text style={styles.resolveText}>Mark as resolved</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.action, styles.extend]}
                        disabled={pending}
                        onPress={() => update(report.id, true)}
                      >
                        <Text style={styles.extendText}>Extend 24h</Text>
                      </TouchableOpacity>
                    </>
                  }
                />
              ))}
            </>
          ) : null}

          {resolved.length > 0 ? (
            <>
              <Text style={styles.sectionHeading}>Resolved ({resolved.length})</Text>
              {resolved.map((report) => (
                <ReportCard key={report.id} report={report} showStatus />
              ))}
            </>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

export default MyReports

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
  subheading: {
    fontSize: 14,
    color: colors.muted,
    marginTop: 4,
    marginBottom: 20,
    lineHeight: 20,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.navy,
    marginTop: 20,
    marginBottom: 12,
  },
  action: {
    flex: 1,
    borderRadius: 9,
    paddingVertical: 10,
    alignItems: 'center',
  },
  resolve: { backgroundColor: colors.greenSoft },
  resolveText: { color: colors.green, fontSize: 13, fontWeight: '700' },
  extend: { backgroundColor: colors.amberSoft },
  extendText: { color: colors.amber, fontSize: 13, fontWeight: '700' },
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