// Source / AI Citation
// Notifications screen: lists the signed-in user's notifications
// AI Use: Notification list, mark-as-read, and pull-to-refresh added with Claude on 2026-10-24
// Prompt: show the user's notifications from the database on the notifications screen, with unread highlighting and mark as read
import { useState } from 'react'
import { Alert, Platform, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useNotifications } from '../context/NotificationsContext'
import { useToast } from '../context/ToastContext'
import NavDrawer from '../components/NavDrawer'
import SwipeToDismiss from '../components/SwipeToDismiss'
import { SkeletonList } from '../components/Skeleton'
import ScreenHeader, { HeaderButton, useHeaderScroll } from '../components/ScreenHeader'
import type { AppNotification } from '../lib/notifications'
import { colors, layout, shadow } from '../theme/colors'
import { font } from '../theme/type'

// Alert buttons don't render on the web build, so the browser dialog is used there.
// Typed locally so the native build doesn't depend on DOM types.
const web = globalThis as unknown as { confirm?: (message: string) => boolean }

const Notifications = () => {
  const router = useRouter()
  const { notifications, loading, loadError, unreadCount, refreshNotifications, markRead, markAllRead, clearRead, dismiss } =
    useNotifications()
  const { showToast } = useToast()
  const [refreshing, setRefreshing] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const { scrolled, scrollProps } = useHeaderScroll()
  // No history after a web refresh or deep link, so default back to home.
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'))

  const onRefresh = async () => {
    setRefreshing(true)
    try {
      await refreshNotifications()
    } finally {
      setRefreshing(false)
    }
  }

  const open = (notification: AppNotification) => {
    if (!notification.readAt) void markRead(notification.id).catch(() => { })
    if (notification.reportId) router.push(`/item/${notification.reportId}`)
  }

  // Source / AI Citation
  // "Clear read" removes read notifications so the list doesn't grow forever
  // AI Use: Generated with Claude on 2026-12-10
  // Prompt: add the ability to clear read notifications so they don't scroll indefinitely
  // The list is newest first, so each section stays newest first.
  const unread = notifications.filter((n) => !n.readAt)
  const read = notifications.filter((n) => n.readAt)
  const readCount = read.length
  const doClear = async () => {
    try {
      await clearRead()
      showToast(`Cleared ${readCount} read notification${readCount === 1 ? '' : 's'}`)
    } catch {
      showToast("Couldn't clear notifications. Try again.")
    }
  }
  const confirmClear = () => {
    const message = `Delete ${readCount} read notification${readCount === 1 ? '' : 's'}? Unread ones stay.`
    if (Platform.OS === 'web') {
      if (web.confirm?.(message) ?? true) void doClear()
      return
    }
    Alert.alert('Clear read', message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: () => void doClear() },
    ])
  }

  // Source / AI Citation
  // Swipe a notification away, with Undo in the toast
  // AI Use: Generated with Claude on 2026-12-10
  // Prompt: swipe to dismiss a single notification, with an undo toast
  const dismissOne = (id: string) => {
    const undo = dismiss(id)
    showToast('Notification dismissed', { label: 'Undo', onPress: undo })
  }

  const renderCard = (n: AppNotification) => (
    <SwipeToDismiss key={n.id} onDismiss={() => dismissOne(n.id)}>
      {renderCardBody(n)}
    </SwipeToDismiss>
  )

  const renderCardBody = (n: AppNotification) => (
    <TouchableOpacity
      activeOpacity={0.7}
      style={[styles.card, !n.readAt && styles.cardUnread]}
      onPress={() => open(n)}
      // Swiping isn't available to screen readers, so offer it as an action too.
      accessibilityActions={[{ name: 'dismiss', label: 'Dismiss' }]}
      onAccessibilityAction={(e) => { if (e.nativeEvent.actionName === 'dismiss') dismissOne(n.id) }}
    >
      {!n.readAt && <View style={styles.dot} />}
      <View style={styles.cardText}>
        <Text style={styles.cardTitle}>{n.title}</Text>
        {n.body ? <Text style={styles.cardBody}>{n.body}</Text> : null}
        <Text style={styles.cardTime}>
          {n.createdAt.toLocaleString([], {
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
          })}
        </Text>
      </View>
    </TouchableOpacity>
  )

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title="Notifications"
        scrolled={scrolled}
        onBack={goBack}
        actions={
          <>
            {unreadCount > 0 ? (
              <TouchableOpacity onPress={() => void markAllRead().catch(() => { })} hitSlop={8}>
                <Text style={styles.markAll}>Mark all read</Text>
              </TouchableOpacity>
            ) : null}
            <HeaderButton icon="menu" label="Open menu" onPress={() => setMenuOpen(true)} />
          </>
        }
      />

      <ScrollView {...scrollProps}
        style={styles.body}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.marker}
            colors={[colors.marker]} />
        }
      >
        <View style={styles.column}>
          {loading && notifications.length === 0 ? (
            <SkeletonList count={3} />
          ) : null}

          {loadError ? (
            <TouchableOpacity style={styles.errorCard} onPress={() => void refreshNotifications()}>
              <Text style={styles.errorText}>Could not load notifications. Tap to retry.</Text>
            </TouchableOpacity>
          ) : null}

          {!loading && !loadError && notifications.length === 0 ? (
            <Text style={styles.empty}>No notifications yet</Text>
          ) : (
            // Source / AI Citation
            // Splits the list into "New" (unread) and "Earlier" (read) sections
            // AI Use: Generated with Claude on 2026-12-10
            // Prompt: group notifications into New and Earlier, with Clear read on the Earlier section
            <>
              {unread.length > 0 ? (
                <Text style={styles.sectionTitle} accessibilityRole="header">New</Text>
              ) : null}
              {unread.map(renderCard)}

              {read.length > 0 ? (
                <View style={[styles.sectionRow, unread.length > 0 && styles.sectionGap]}>
                  <Text style={styles.sectionTitle} accessibilityRole="header">Earlier</Text>
                  <TouchableOpacity
                    onPress={confirmClear}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="Clear read notifications"
                  >
                    <Text style={styles.clear}>Clear read</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
              {read.map(renderCard)}
            </>
          )}
        </View>
      </ScrollView>
      <NavDrawer visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </SafeAreaView>
  )
}

export default Notifications

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.ink },
  markAll: { ...font.semibold, fontSize: 14, color: colors.marker },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionGap: { marginTop: 12 },
  sectionTitle: {
    ...font.semibold,
    fontSize: 13,
    color: colors.inkSoft,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  clear: { ...font.semibold, fontSize: 13, color: colors.marker },
  body: { flex: 1, backgroundColor: colors.background },
  scroll: {
    alignItems: 'center',
    paddingTop: 18,
    paddingBottom: 60,
    paddingHorizontal: 16,
    backgroundColor: colors.background,
    flexGrow: 1,
  },
  column: { width: '100%', maxWidth: layout.maxWidth, gap: 10 },
  statusText: { ...font.regular, fontSize: 14, color: colors.inkMid },
  errorCard: {
    backgroundColor: colors.alertSoft,
    borderRadius: layout.radius,
    padding: 14,
  },
  errorText: { ...font.semibold, fontSize: 14, color: colors.alert },
  empty: {
    ...font.semibold,
    fontSize: 17,
    color: colors.inkSoft,
    textAlign: 'center',
    marginTop: 40,
  },
  card: {
    ...shadow.card,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    padding: 14,
    // Transparent so a state style below can colour this edge without
    // the row changing size when it does.
    borderWidth: 1,
    borderColor: 'transparent',
  },
  cardUnread: { backgroundColor: colors.markerSoft, borderColor: colors.marker },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.marker,
    marginTop: 6,
  },
  cardText: { flex: 1 },
  cardTitle: { ...font.semibold, fontSize: 15, color: colors.ink },
  cardBody: { ...font.regular, fontSize: 14, color: colors.inkMid, marginTop: 3, lineHeight: 19 },
  cardTime: { ...font.medium, fontSize: 12, color: colors.inkSoft, marginTop: 6 },
})
