// Source / AI Citation
// Notifications screen: lists the signed-in user's notifications
// AI Use: Notification list, mark-as-read, and pull-to-refresh added with Claude on 2026-10-24
// Prompt: show the user's notifications from the database on the notifications screen, with unread highlighting and mark as read
import { useState } from 'react'
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useNotifications } from '../context/NotificationsContext'
import NavDrawer from '../components/NavDrawer'
import { SkeletonList } from '../components/Skeleton'
import ScreenHeader, { HeaderButton, useHeaderScroll } from '../components/ScreenHeader'
import type { AppNotification } from '../lib/notifications'
import { colors, layout, shadow } from '../theme/colors'
import { font } from '../theme/type'

const Notifications = () => {
  const router = useRouter()
  const { notifications, loading, loadError, unreadCount, refreshNotifications, markRead, markAllRead } =
    useNotifications()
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
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.marker} />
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
            notifications.map((n) => (
              <TouchableOpacity
                key={n.id}
                activeOpacity={0.7}
                style={[styles.card, !n.readAt && styles.cardUnread]}
                onPress={() => open(n)}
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
            ))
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
