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
import type { AppNotification } from '../lib/notifications'
import { colors, layout } from '../theme/colors'
import { font } from '../theme/type'

const Notifications = () => {
  const router = useRouter()
  const { notifications, loading, loadError, unreadCount, refreshNotifications, markRead, markAllRead } =
    useNotifications()
  const [refreshing, setRefreshing] = useState(false)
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
      <View style={styles.header}>
        <TouchableOpacity style={styles.backRow} onPress={goBack}>
          <Ionicons name="chevron-back" size={18} color="#9AA3BA" />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
        <View style={styles.titleRow}>
          <Text style={styles.title}>Notifications</Text>
          {unreadCount > 0 && (
            <TouchableOpacity onPress={() => void markAllRead().catch(() => { })} hitSlop={8}>
              <Text style={styles.markAll}>Mark all read</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.marker} />
        }
      >
        <View style={styles.column}>
          {loading && notifications.length === 0 ? (
            <Text style={styles.statusText}>Loading notifications…</Text>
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
    </SafeAreaView>
  )
}

export default Notifications

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.ink },
  header: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 22,
  },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  backText: { ...font.medium, fontSize: 15, color: '#9AA3BA' },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  title: {
    ...font.bold,
    fontSize: 25,
    color: colors.surface,
  },
  markAll: { ...font.semibold, fontSize: 14, color: colors.marker },
  body: { flex: 1, backgroundColor: colors.background },
  scroll: {
    alignItems: 'center',
    paddingTop: 18,
    paddingBottom: 40,
    paddingHorizontal: 16,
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
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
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
