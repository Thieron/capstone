// Source / AI Citation
// Opens the matching screen when the user taps a push notification
// AI Use: Generated with Claude on 2026-11-16
// Prompt: using the existing notification system which only notifies in app, implement functionality that pushes a notification to the mobile device
import { useEffect, useRef } from 'react'
import { usePathname, useRouter } from 'expo-router'
import * as Notifications from 'expo-notifications'
import { useReports } from '../context/ReportsContext'
import { useNotifications } from '../context/NotificationsContext'
import { CHAT_MESSAGE_TYPE, fetchConversations } from '../lib/messages'

// Renders nothing. Covers both taps while the app is running and taps that
// cold-start the app. Mount only on iOS/Android.
const PushResponseHandler = () => {
  const response = Notifications.useLastNotificationResponse()
  const router = useRouter()
  const pathname = usePathname()
  const { userId } = useReports()
  const { markRead } = useNotifications()
  const handled = useRef(new Set<string>())

  useEffect(() => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return
    // On a cold start, wait for the session to load and for the login screen
    // ('/') to redirect to /home; otherwise that redirect replaces our screen.
    if (!userId || pathname === '/') return

    const key = response.notification.request.identifier
    if (handled.current.has(key)) return
    handled.current.add(key)

    // Falls back to the inbox rather than the item, so the worst case is
    // still a messages screen rather than the wrong kind of screen.
    const openChat = async (sender: string | null, report: string | null) => {
      try {
        const conversations = await fetchConversations()
        const match = conversations.find((c) => sender && c.partnerId === sender)
          ?? conversations.find((c) => report && c.reportId === report)
        router.push(match ? `/chat/${match.requestId}` : '/messages')
      } catch {
        router.push('/messages')
      }
    }

    const data = response.notification.request.content.data ?? {}
    const notificationId = typeof data.notificationId === 'string' ? data.notificationId : null
    const reportId = typeof data.reportId === 'string' ? data.reportId : null
    const actorId = typeof data.actorId === 'string' ? data.actorId : null

    if (notificationId) void markRead(notificationId).catch(() => { })
    // An expiry reminder asks you to extend, and Extend lives on My reports.
    // Opening the item page would be the one screen without the button the
    // notification just told you to press.
    if (data.type === 'report_expiring') router.push('/mine')
    // A message should open the message. The thread id is the search
    // request's id, which the payload does not carry and cannot, because one
    // thread spans every search two people share. Looking it up by sender is
    // exact; reportId would pick an arbitrary thread when an owner has more
    // than one approved searcher on the same report.
    else if (data.type === CHAT_MESSAGE_TYPE) void openChat(actorId, reportId)
    else router.push(reportId ? `/item/${reportId}` : '/notifications')
    // So the same tap isn't replayed on the next launch.
    void Notifications.clearLastNotificationResponseAsync().catch(() => { })
  }, [response, userId, pathname])

  return null
}

export default PushResponseHandler
