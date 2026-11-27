// Source / AI Citation
// Opens the matching screen when the user taps a push notification
// AI Use: Generated with Claude on 2026-11-16
// Prompt: using the existing notification system which only notifies in app, implement functionality that pushes a notification to the mobile device
import { useEffect, useRef } from 'react'
import { usePathname, useRouter } from 'expo-router'
import * as Notifications from 'expo-notifications'
import { useReports } from '../context/ReportsContext'
import { useNotifications } from '../context/NotificationsContext'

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

    const data = response.notification.request.content.data ?? {}
    const notificationId = typeof data.notificationId === 'string' ? data.notificationId : null
    const reportId = typeof data.reportId === 'string' ? data.reportId : null

    if (notificationId) void markRead(notificationId).catch(() => { })
    // An expiry reminder asks you to extend, and Extend lives on My reports.
    // Opening the item page would be the one screen without the button the
    // notification just told you to press.
    if (data.type === 'report_expiring') router.push('/mine')
    else router.push(reportId ? `/item/${reportId}` : '/notifications')
    // So the same tap isn't replayed on the next launch.
    void Notifications.clearLastNotificationResponseAsync().catch(() => { })
  }, [response, userId, pathname])

  return null
}

export default PushResponseHandler
