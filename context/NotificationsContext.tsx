// Source / AI Citation
// Loads the signed-in user's notifications and shares them with the app
// AI Use: Generated with Claude on 2026-10-24
// Prompt: create the notifications context that loads the user's notifications and provides the unread count basing it off of ReportsContext
import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { reportError } from '../lib/reports'
import {
  AppNotification,
  NotificationRow,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  toNotification,
} from '../lib/notifications'
import { registerForPushAsync, unregisterPushAsync } from '../lib/pushNotifications'

type NotificationsContextType = {
  notifications: AppNotification[]
  loading: boolean
  loadError: string | null
  unreadCount: number
  refreshNotifications: () => Promise<void>
  markRead: (id: string) => Promise<void>
  markAllRead: () => Promise<void>
  // Call before signing out so this device stops getting the old account's pushes.
  unregisterPush: () => Promise<void>
}

const NotificationsContext = createContext<NotificationsContextType | null>(null)

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const generation = useRef(0)
  const currentUser = useRef<string | null | undefined>(undefined)

  const refreshNotifications = useCallback(async () => {
    const version = ++generation.current
    // Guests have no notifications, and RLS would return nothing anyway.
    if (!currentUser.current) {
      setNotifications([])
      setLoading(false)
      return
    }
    setLoading(true)
    setLoadError(null)
    try {
      const rows = await fetchNotifications()
      if (version === generation.current) setNotifications(rows)
    } catch (error) {
      if (version === generation.current) setLoadError(reportError(error))
    } finally {
      if (version === generation.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user.id ?? null
      if (currentUser.current === nextUser) return
      currentUser.current = nextUser
      ++generation.current
      setUserId(nextUser)
      setNotifications([])
      setLoading(true)
      // Run queries outside the auth callback to avoid holding the auth lock.
      clearTimeout(timer)
      timer = setTimeout(() => { void refreshNotifications() }, 0)
    })
    return () => {
      subscription.unsubscribe()
      clearTimeout(timer)
      ++generation.current
      currentUser.current = undefined
    }
  }, [refreshNotifications])

  // Live updates: new notifications appear without refreshing, and reads on another device sync here.
  useEffect(() => {
    if (!userId) return
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        (payload) => {
          const added = toNotification(payload.new as NotificationRow)
          setNotifications((previous) => [added, ...previous.filter((n) => n.id !== added.id)])
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        (payload) => {
          const changed = toNotification(payload.new as NotificationRow)
          setNotifications((previous) => previous.map((n) => n.id === changed.id ? changed : n))
        }
      )
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [userId])

  // Source / AI Citation
  // Registers this device for push notifications whenever a user signs in
  // AI Use: Generated with Claude on 2026-11-16
  // Prompt: using the existing notification system which only notifies in app, implement functionality that pushes a notification to the mobile device
  const pushToken = useRef<string | null>(null)
  useEffect(() => {
    if (!userId) return
    let active = true
    void registerForPushAsync().then((token) => { if (active) pushToken.current = token })
    return () => { active = false }
  }, [userId])

  const unregisterPush = async () => {
    const token = pushToken.current
    pushToken.current = null
    await unregisterPushAsync(token)
  }

  // Update the list right away so the badge drops instantly, then save to the database.
  const markRead = async (id: string) => {
    const now = new Date()
    setNotifications((previous) => previous.map((n) => n.id === id && !n.readAt ? { ...n, readAt: now } : n))
    try {
      await markNotificationRead(id)
    } catch (error) {
      await refreshNotifications()
      throw error
    }
  }

  const markAllRead = async () => {
    const now = new Date()
    setNotifications((previous) => previous.map((n) => n.readAt ? n : { ...n, readAt: now }))
    try {
      await markAllNotificationsRead()
    } catch (error) {
      await refreshNotifications()
      throw error
    }
  }

  const unreadCount = notifications.filter((n) => !n.readAt).length

  return (
    <NotificationsContext.Provider
      value={{
        notifications,
        loading,
        loadError,
        unreadCount,
        refreshNotifications,
        markRead,
        markAllRead,
        unregisterPush,
      }}
    >
      {children}
    </NotificationsContext.Provider>
  )
}

export function useNotifications() {
  const context = useContext(NotificationsContext)
  if (!context) {
    throw new Error('useNotifications must be used inside a NotificationsProvider')
  }
  return context
}
