import { useState } from 'react'
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { reportError } from '../../lib/reports'
import { useReports } from '../../context/ReportsContext'
import ReportCard from '../../components/ReportCard'
import { useToast } from '../../context/ToastContext'
import { tapSuccess } from '../../lib/haptics'
import { colors, layout } from '../../theme/colors'
import { font } from '../../theme/type'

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
      showToast(extend ? 'Extended 24 hours' : 'Marked as recovered')
    } catch (error) {
      setSaveError(reportError(error))
    } finally {
      setPending(false)
    }
  }

  const active = reports.filter((r) => r.status === 'active')
  const resolved = reports.filter((r) => r.status === 'resolved')

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.band}>
        <View style={styles.bandInner}>
          <Text style={styles.bandTitle}>My reports</Text>
          <Text style={styles.bandSub}>Resolve or extend what you posted</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          {saveError ? (
            <View style={styles.errorCard}>
              <Text style={styles.errorText} accessibilityRole="alert">{saveError}</Text>
            </View>
          ) : null}

          {loading ? <Text style={styles.statusText}>Loading reports…</Text> : null}

          {loadError ? (
            <TouchableOpacity style={styles.errorCard} onPress={() => void refreshReports()}>
              <Text style={styles.errorText}>Could not load reports. Tap to retry.</Text>
            </TouchableOpacity>
          ) : null}

          {!loading && !loadError && reports.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="folder-open-outline" size={30} color={colors.inkSoft} />
              <Text style={styles.emptyTitle}>Nothing posted yet</Text>
              <Text style={styles.emptyText}>
                Reports you create show up here so you can manage them.
              </Text>
              <TouchableOpacity style={styles.emptyButton} onPress={() => router.push('/report')}>
                <Text style={styles.emptyButtonText}>Report a lost item</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {active.length > 0 ? (
            <>
              <Text style={styles.sectionHeading}>Searching ({active.length})</Text>
              {active.map((report) => (
                <ReportCard
                  key={report.id}
                  report={report}
                  showStatus
                  footer={
                    <>
                      <TouchableOpacity
                        style={[styles.action, styles.resolve, pending && styles.disabled]}
                        disabled={pending}
                        onPress={() => update(report.id, false)}
                      >
                        <Text style={styles.resolveText}>Mark recovered</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.action, styles.extend, pending && styles.disabled]}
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
              <Text style={styles.sectionHeading}>Recovered ({resolved.length})</Text>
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
  safeArea: { flex: 1, backgroundColor: colors.ink },
  band: {
    backgroundColor: colors.ink,
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 22,
  },
  bandInner: { width: '100%', maxWidth: layout.maxWidth },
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
  column: { width: '100%', maxWidth: layout.maxWidth },
  statusText: { ...font.regular, fontSize: 14, color: colors.inkMid },
  errorCard: {
    backgroundColor: colors.alertSoft,
    borderRadius: layout.radius,
    padding: 14,
    marginBottom: 12,
  },
  errorText: { ...font.semibold, fontSize: 14, color: colors.alert },
  sectionHeading: {
    ...font.bold,
    fontSize: 13,
    color: colors.inkSoft,
    letterSpacing: 0.4,
    marginTop: 18,
    marginBottom: 10,
  },
  action: {
    flex: 1,
    borderRadius: 8,
    paddingVertical: 11,
    alignItems: 'center',
  },
  disabled: { opacity: 0.5 },
  resolve: { backgroundColor: colors.recoveredSoft },
  resolveText: { ...font.bold, fontSize: 13, color: colors.recovered },
  extend: { backgroundColor: colors.markerSoft },
  extendText: { ...font.bold, fontSize: 13, color: colors.marker },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: layout.radiusLg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 40,
    paddingHorizontal: 28,
    alignItems: 'center',
  },
  emptyTitle: { ...font.semibold, fontSize: 17, color: colors.ink, marginTop: 14 },
  emptyText: {
    ...font.regular,
    fontSize: 14,
    color: colors.inkMid,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
  emptyButton: {
    backgroundColor: colors.marker,
    borderRadius: 9,
    paddingVertical: 13,
    paddingHorizontal: 24,
    marginTop: 22,
  },
  emptyButtonText: { ...font.semibold, fontSize: 15, color: colors.surface },
})