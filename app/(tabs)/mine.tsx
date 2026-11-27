import { useCallback, useRef, useState } from 'react'
import type { ComponentRef } from 'react'
import { Modal, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect, useRouter, useScrollToTop } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { reportError } from '../../lib/reports'
import { useReports } from '../../context/ReportsContext'
import ReportCard from '../../components/ReportCard'
import SwipeRow, { type SwipeAction } from '../../components/SwipeRow'
import { SkeletonList } from '../../components/Skeleton'
import { useToast } from '../../context/ToastContext'
import { tapSuccess, tapWarning } from '../../lib/haptics'
import { colors, layout, shadow } from '../../theme/colors'
import { font } from '../../theme/type'
import NavDrawer from '../../components/NavDrawer'
import ScreenHeader, { HeaderButton, useHeaderScroll } from '../../components/ScreenHeader'

// Personal reports page. Owners resolve or extend their own reports here.
const MyReports = () => {
  const router = useRouter()
  const { myReports: reports, reopenReport, deleteReport, resolveReport, extendReport, loading, loadError, refreshReports } = useReports()
  useFocusEffect(useCallback(() => { void refreshReports() }, [refreshReports]))
  const { showToast } = useToast()

  const [deleting, setDeleting] = useState<{ id: string; title: string } | null>(null)
  const deletingNow = useRef(false)
  const [pending, setPending] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const { scrolled, scrollProps } = useHeaderScroll()
  // Tapping the tab you are already on scrolls back to the top, the way it
  // does in every other phone app. expo-router re-exports the hook, so this
  // needs no navigation dependency of its own.
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
  useScrollToTop(scrollRef)
  const [refreshing, setRefreshing] = useState(false)

  // Every other scrollable screen pulls to refresh, so this one does too.
  // A gesture that works in four places and not in the fifth reads as broken.
  const onPullRefresh = async () => {
    setRefreshing(true)
    try {
      await refreshReports()
    } finally {
      setRefreshing(false)
    }
  }
  const [saveError, setSaveError] = useState<string | null>(null)

  const update = async (id: string, extend: boolean | 'reopen', returned = false) => {
    setPending(true)
    setSaveError(null)
    try {
      await (extend === 'reopen' ? reopenReport(id) : extend ? extendReport(id) : resolveReport(id))
      tapSuccess()
      showToast(extend === 'reopen' ? 'Search reopened for 24 hours' : extend ? 'Extended 24 hours' : returned ? 'Marked as returned' : 'Marked as recovered')
    } catch (error) {
      setSaveError(reportError(error))
    } finally {
      setPending(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleting || deletingNow.current || pending) return
    deletingNow.current = true
    setPending(true)
    setSaveError(null)
    try {
      await deleteReport(deleting.id)
      setDeleting(null)
      showToast('Report deleted')
    } catch (error) { setSaveError(reportError(error)) }
    finally { deletingNow.current = false; setPending(false) }
  }
  const swipeActions = (
    report: { id: string; title: string },
    second: SwipeAction | null
  ): SwipeAction[] => [
    ...(second ? [second] : []),
    {
      label: 'Delete',
      icon: 'trash-outline',
      color: colors.alert,
      tint: colors.alertSoft,
      onPress: () => { tapWarning(); setSaveError(null); setDeleting(report) },
    },
  ]

  const extendAction = (id: string): SwipeAction => ({
    label: 'Extend',
    icon: 'time-outline',
    color: colors.marker,
    tint: colors.markerSoft,
    onPress: () => void update(id, true),
  })

  const reopenAction = (id: string): SwipeAction => ({
    label: 'Reopen',
    icon: 'refresh-outline',
    color: colors.marker,
    tint: colors.markerSoft,
    onPress: () => void update(id, 'reopen'),
  })

  const deleteButton = (report: { id: string; title: string }) => (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Delete ${report.title}`}
      disabled={pending} style={[styles.action, styles.delete, pending && styles.disabled]}
      onPress={() => { tapWarning(); setSaveError(null); setDeleting(report) }}>
      <Text style={styles.deleteText} numberOfLines={1}>Delete</Text>
    </TouchableOpacity>
  )

  const active = reports.filter((r) => r.kind === 'lost' && r.status === 'active')
  // Ready for pickup means your lost item is waiting for you. A found item
  // shares that status but means the opposite, so it gets its own section.
  const ready = reports.filter((r) => r.kind === 'lost' && r.status === 'ready_for_pickup')
  const found = reports.filter((r) => r.kind === 'found' && r.status !== 'resolved')
  const resolved = reports.filter((r) => r.status === 'resolved')

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title="My reports"
        subtitle="Manage what you posted"
        scrolled={scrolled}
        actions={<HeaderButton icon="menu" label="Open menu" onPress={() => setMenuOpen(true)} />}
      />

      <ScrollView
        ref={scrollRef}
        {...scrollProps}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onPullRefresh()}
            tintColor={colors.marker}
          />
        }
      >
        <View style={styles.column}>
          {saveError ? (
            <View style={styles.errorCard}>
              <Text style={styles.errorText} accessibilityRole="alert">{saveError}</Text>
            </View>
          ) : null}

          {/* Only on a cold load. A refresh with rows already on screen keeps
              showing them rather than replacing them with grey. */}
          {loading && reports.length === 0 ? <SkeletonList count={3} /> : null}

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
                <SwipeRow key={report.id} actions={swipeActions(report, extendAction(report.id))}>
                <ReportCard
                  report={report}
                  showStatus
                  footer={
                    <>
                      <TouchableOpacity
                        style={[styles.action, styles.resolve, pending && styles.disabled]}
                        disabled={pending}
                        onPress={() => update(report.id, false)}
                      >
                        <Text style={styles.resolveText} numberOfLines={1}>Recovered</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.action, styles.extend, pending && styles.disabled]}
                        disabled={pending}
                        onPress={() => update(report.id, true)}
                      >
                        <Text style={styles.extendText} numberOfLines={1}>Extend 24h</Text>
                      </TouchableOpacity>
                      {deleteButton(report)}
                    </>
                  }
                />
                </SwipeRow>
              ))}
            </>
          ) : null}

          {ready.length > 0 ? <>
            <Text style={styles.sectionHeading}>Ready for pickup ({ready.length})</Text>
            {ready.map((report) => <SwipeRow key={report.id} actions={swipeActions(report, reopenAction(report.id))}><ReportCard report={report} showStatus footer={<>
              <TouchableOpacity disabled={pending} style={[styles.action, styles.resolve]} onPress={() => update(report.id, false)}>
                <Text style={styles.resolveText} numberOfLines={1}>Recovered</Text>
              </TouchableOpacity>
              <TouchableOpacity disabled={pending} style={[styles.action, styles.extend]} onPress={() => update(report.id, 'reopen')}>
                <Text style={styles.extendText} numberOfLines={1}>Reopen</Text>
              </TouchableOpacity>
              {deleteButton(report)}
            </>} /></SwipeRow>)}
          </> : null}

          {found.length > 0 ? <>
            <Text style={styles.sectionHeading}>Items you found ({found.length})</Text>
            {/* No Extend and no Reopen. A found item has no clock to extend
                and no search to reopen; the only thing left is handing it
                over. */}
            {found.map((report) => <SwipeRow key={report.id} actions={swipeActions(report, null)}><ReportCard report={report} showStatus footer={<>
              <TouchableOpacity disabled={pending} style={[styles.action, styles.resolve]} onPress={() => update(report.id, false, true)}>
                <Text style={styles.resolveText} numberOfLines={1}>Returned</Text>
              </TouchableOpacity>
              {deleteButton(report)}
            </>} /></SwipeRow>)}
          </> : null}

          {resolved.length > 0 ? (
            <>
              <Text style={styles.sectionHeading}>Recovered ({resolved.length})</Text>
              {resolved.map((report) => (
                <ReportCard key={report.id} report={report} showStatus footer={deleteButton(report)} />
              ))}
            </>
          ) : null}
        </View>
      </ScrollView>
      <Modal visible={!!deleting} transparent animationType="fade" onRequestClose={() => { if (!pending) setDeleting(null) }}>
        <View style={styles.overlay}>
          <View style={styles.dialog} accessibilityViewIsModal>
            <Text style={styles.dialogTitle}>Delete this report?</Text>
            <Text style={styles.dialogBody}>“{deleting?.title}” and its search requests and chat messages will be permanently deleted. This cannot be undone.</Text>
            {saveError ? <Text accessibilityRole="alert" style={styles.errorText}>{saveError}</Text> : null}
            <View style={styles.dialogActions}>
              <TouchableOpacity disabled={pending} style={[styles.action, styles.extend]} onPress={() => setDeleting(null)}>
                <Text style={styles.extendText} numberOfLines={1}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" disabled={pending} style={[styles.action, styles.delete, pending && styles.disabled]} onPress={() => void confirmDelete()}>
                <Text style={styles.deleteText} numberOfLines={1}>{pending ? 'Deleting…' : 'Delete report'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <NavDrawer visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </SafeAreaView>
  )
}

export default MyReports

const styles = StyleSheet.create({
  delete: { backgroundColor: colors.alertSoft },
  deleteText: { ...font.bold, color: colors.alert, fontSize: 12 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  dialog: { width: '100%', maxWidth: 420, backgroundColor: colors.surface, borderRadius: 14, padding: 22, gap: 16 },
  dialogTitle: { ...font.bold, color: colors.ink, fontSize: 20 },
  dialogBody: { ...font.regular, color: colors.inkMid, fontSize: 15, lineHeight: 22 },
  dialogActions: { flexDirection: 'row', gap: 12 },
  safeArea: { flex: 1, backgroundColor: colors.ink },
  scroll: {
    alignItems: 'center',
    paddingTop: 18,
    paddingBottom: 110,
    paddingHorizontal: 16,
    backgroundColor: colors.background,
    flexGrow: 1,
  },
  column: { width: '100%', maxWidth: layout.maxWidth },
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
    marginTop: 26,
    marginBottom: 10,
  },
  action: {
    flex: 1,
    borderRadius: 8,
    paddingVertical: 11,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.5 },
  resolve: { backgroundColor: colors.recoveredSoft },
  resolveText: { ...font.bold, fontSize: 12, color: colors.recovered },
  extend: { backgroundColor: colors.markerSoft },
  extendText: { ...font.bold, fontSize: 12, color: colors.marker },
  emptyCard: {
    ...shadow.card,
    backgroundColor: colors.surface,
    borderRadius: layout.radiusLg,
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