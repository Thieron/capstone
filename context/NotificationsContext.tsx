// Source / AI Citation
// Loads the signed-in user's notifications and shares them with the app
// AI Use: Generated with Claude on 2026-10-24
// Prompt: create the notifications context that loads the user's notifications and provides the unread count basing it off of ReportsContext
import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react'
import { usePathname } from 'expo-router'
import { supabase } from '../lib/supabase'
import { reportError } from '../lib/reports'
import {
  AppNotification,
  NotificationRow,
  clearReadNotifications,
  deleteNotification,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  toNotification,
} from '../lib/notifications'
import { registerForPushAsync, unregisterPushAsync } from '../lib/pushNotifications'
import { CHAT_MESSAGE_TYPE, markChatRead as markChatReadInDb } from '../lib/messages'

type NotificationsContextType = {
  // Everything except chat messages, which only show on the Messages page.
  notifications: AppNotification[]
  loading: boolean
  loadError: string | null
  unreadCount: number
  // Unread chat messages only, for the Messages row in the drawer.
  unreadMessages: number
  refreshNotifications: () => Promise<void>
  markRead: (id: string) => Promise<void>
  markAllRead: () => Promise<void>
  // Deletes every read notification in the list (not chat messages).
  clearRead: () => Promise<void>
  // Hides one notification now and deletes it once the undo window passes.
  // Returns an undo function that brings it back if called in time.
  dismiss: (id: string) => () => void
  // Marks one conversation's message notifications read (by search request id).
  markChatRead: (requestId: string) => Promise<void>
  // Call before signing out so this device stops getting the old account's pushes.
  unregisterPush: () => Promise<void>
}

// How long a dismissed notification can be brought back before it's deleted.
const DISMISS_UNDO_MS = 5500

const NotificationsContext = createContext<NotificationsContextType | null>(null)

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const generation = useRef(0)
  const currentUser = useRef<string | null | undefined>(undefined)
  // Dismissed but not yet deleted, so Undo can still bring them back.
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set())
  const pendingDeletes = useRef(new Map<string, ReturnType<typeof setTimeout>>())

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

  // Source / AI Citation
  // Reading a chat clears its notifications, so nobody has to press Clear
  // AI Use: Generated with Claude on 2026-11-21
  // Prompt: make it so if you look at the msg on the app it clears the notification and you dont have to hit clear notification
  // Never throws: a failed mark-read must not get in the way of the chat itself.
  const markChatRead = useCallback(async (requestId: string) => {
    try {
      const ids = new Set(await markChatReadInDb(requestId))
      if (ids.size === 0) return
      // Drop the badge straight away; the UPDATE subscription below confirms it.
      const now = new Date()
      setNotifications((previous) => previous.map((n) => ids.has(n.id) && !n.readAt ? { ...n, readAt: now } : n))
    } catch (error) {
      console.warn('Could not mark chat read:', reportError(error))
    }
  }, [])

  // Whatever chat is on screen (app/chat/[id], id = search request) is being
  // read. Watching the route here means every way into a chat counts: the
  // Messages page, a notification, a push, or the report's Message button.
  const pathname = usePathname()
  const openChat = pathname.match(/^\/chat\/([^/?#]+)/)?.[1] ?? null
  const openChatRef = useRef<string | null>(null)
  openChatRef.current = openChat
  useEffect(() => {
    if (userId && openChat) void markChatRead(openChat)
  }, [userId, openChat, markChatRead])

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
          // A message arriving in the chat you're looking at is read already.
          // mark_chat_read only touches that conversation, so a message from
          // someone else stays unread.
          if (added.type === CHAT_MESSAGE_TYPE && !added.readAt && openChatRef.current) {
            void markChatRead(openChatRef.current)
          }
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
      // Source / AI Citation
      // Drops notifications cleared on another device
      // AI Use: Generated with Claude on 2026-12-10
      // Prompt: add the ability to clear read notifications so they don't scroll indefinitely
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'notifications' },
        (payload) => {
          const id = (payload.old as Partial<NotificationRow>).id
          if (id) setNotifications((previous) => previous.filter((n) => n.id !== id))
        }
      )
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [userId, markChatRead])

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

  // Chat messages aren't in the notification list, so "read all" leaves them
  // for the Messages page (markAllNotificationsRead skips them too).
  const markAllRead = async () => {
    const now = new Date()
    setNotifications((previous) => previous.map((n) =>
      n.readAt || n.type === CHAT_MESSAGE_TYPE ? n : { ...n, readAt: now }))
    try {
      await markAllNotificationsRead()
    } catch (error) {
      await refreshNotifications()
      throw error
    }
  }

  // Source / AI Citation
  // Clears read notifications from the list right away, then from the database
  // AI Use: Generated with Claude on 2026-12-10
  // Prompt: add the ability to clear read notifications so they don't scroll indefinitely
  const clearRead = async () => {
    setNotifications((previous) => previous.filter((n) => !n.readAt || n.type === CHAT_MESSAGE_TYPE))
    try {
      await clearReadNotifications()
    } catch (error) {
      await refreshNotifications()
      throw error
    }
  }

  // Source / AI Citation
  // Swipe-to-dismiss: hide right away, delete after the undo window
  // AI Use: Generated with Claude on 2026-12-10
  // Prompt: swipe to dismiss a single notification, with an undo toast
  // Kept here rather than on the screen so leaving the page doesn't cancel the
  // delete. A bit longer than the toast's Undo stays up.
  const unhide = (id: string) =>
    setHidden((previous) => {
      const next = new Set(previous)
      next.delete(id)
      return next
    })

  const dismiss = useCallback((id: string) => {
    setHidden((previous) => new Set(previous).add(id))
    const timer = setTimeout(async () => {
      pendingDeletes.current.delete(id)
      try {
        await deleteNotification(id)
        setNotifications((previous) => previous.filter((n) => n.id !== id))
      } catch (error) {
        // Unhiding below puts it back in the list, which shows it wasn't removed.
        console.warn('Could not delete notification:', reportError(error))
      } finally {
        unhide(id)
      }
    }, DISMISS_UNDO_MS)
    pendingDeletes.current.set(id, timer)
    return () => {
      const pending = pendingDeletes.current.get(id)
      if (!pending) return
      clearTimeout(pending)
      pendingDeletes.current.delete(id)
      unhide(id)
    }
  }, [])

  // AI Use: Split with Claude on 2026-11-21 so a message is counted once, on
  // the Messages row, instead of on both Messages and Notifications.
  const feed = notifications.filter((n) => n.type !== CHAT_MESSAGE_TYPE && !hidden.has(n.id))
  const unreadCount = feed.filter((n) => !n.readAt).length
  const unreadMessages = notifications.filter((n) => n.type === CHAT_MESSAGE_TYPE && !n.readAt).length

  return (
    <NotificationsContext.Provider
      value={{
        notifications: feed,
        loading,
        loadError,
        unreadCount,
        unreadMessages,
        refreshNotifications,
        markRead,
        markAllRead,
        clearRead,
        dismiss,
        markChatRead,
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