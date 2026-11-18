import { useEffect, useState } from 'react'
import {
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { usePathname, useRouter } from 'expo-router'
import SlideOver from './SlideOver'
import { signOut } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { useNotifications } from '../context/NotificationsContext'
import { colors, layout } from '../theme/colors'
import { font } from '../theme/type'

type Props = {
  visible: boolean
  onClose: () => void
}

type Link = {
  href: string
  label: string
  icon: keyof typeof Ionicons.glyphMap
}

// Every destination, labelled. The bottom tabs carry the same routes as icons
// only, so this is where the names live.
const LINKS: Link[] = [
  { href: '/home', label: 'Feed', icon: 'list' },
  { href: '/map', label: 'Map', icon: 'map' },
  { href: '/report', label: 'Report an item', icon: 'add-circle' },
  { href: '/mine', label: 'My reports', icon: 'folder-open' },
  { href: '/leaderboard', label: 'Ranks', icon: 'trophy' },
  { href: '/profile', label: 'Profile', icon: 'person' },
]

// Signed out, Profile is not where you want to land, so that row becomes the
// way back in and the footer drops away rather than offering it twice.
const SIGN_IN: Link = { href: '/', label: 'Sign in', icon: 'log-in-outline' }

const NavDrawer = ({ visible, onClose }: Props) => {
  const router = useRouter()
  const pathname = usePathname()
  const { width } = useWindowDimensions()
  // Three quarters of the screen, capped so it stops short of a full page on
  // a tablet or a wide web window.
  const panelWidth = Math.min(Math.round(width * 0.76), 340)

  const { unreadCount } = useNotifications()
  const [name, setName] = useState<string | null>(null)
  const [signingOut, setSigningOut] = useState(false)

  // Same auth subscription the other screens use. null means signed out, which
  // is what swaps the footer from Sign out to Sign in.
  useEffect(() => {
    let active = true
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return
      const user = session?.user
      const found = [user?.user_metadata?.full_name, user?.user_metadata?.name, user?.email]
        .find((value): value is string => typeof value === 'string' && value.trim().length > 0)
      setName(user ? (found?.trim() ?? 'User') : null)
    })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const notificationsActive = pathname === '/notifications'

  const go = (href: string) => {
    onClose()
    if (pathname !== href) router.push(href)
  }

  const handleSignOut = async () => {
    setSigningOut(true)
    try {
      await signOut()
      onClose()
      router.replace('/')
    } catch (error) {
      Alert.alert(
        'Sign out failed',
        error instanceof Error ? error.message : 'Please try again.'
      )
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <SlideOver visible={visible} onClose={onClose} width={panelWidth}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        {/* The kit opens its drawer with a warm block carrying who you are.
            Orange tint rather than navy, so it reads as a different surface
            from the headers behind it. */}
        <View style={styles.identity}>
          <View style={styles.identityTop}>
            <View style={styles.avatar}>
              <Text style={styles.avatarLetter}>
                {(name ?? 'G').charAt(0).toUpperCase()}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Close menu"
            >
              <Ionicons name="close" size={22} color={colors.ink} />
            </TouchableOpacity>
          </View>
          <Text style={styles.name} numberOfLines={1}>{name ?? 'Browsing as a guest'}</Text>
          <Text style={styles.affiliation}>University of Virginia</Text>
        </View>

        <View style={styles.body}>
          <TouchableOpacity
            style={styles.row}
            onPress={() => go('/notifications')}
            accessibilityRole="button"
            accessibilityState={{ selected: notificationsActive }}
            accessibilityLabel={
              unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'
            }
          >
            <Ionicons
              name="notifications-outline"
              size={20}
              color={notificationsActive ? colors.marker : colors.inkMid}
            />
            <Text
              style={[styles.rowText, notificationsActive && styles.rowTextActive]}
              numberOfLines={1}
            >
              Notifications
            </Text>
            {/* An unread count says more than the dot, so it wins when both
                would apply. */}
            {unreadCount > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
              </View>
            ) : notificationsActive ? (
              <View style={styles.dot} />
            ) : null}
          </TouchableOpacity>

          {(name ? LINKS : [...LINKS.slice(0, -1), SIGN_IN]).map((link) => {
            const active = pathname === link.href
            return (
              <TouchableOpacity
                key={link.href}
                style={styles.row}
                onPress={() => go(link.href)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Ionicons
                  name={link.icon}
                  size={20}
                  color={active ? colors.marker : colors.inkMid}
                />
                <Text style={[styles.rowText, active && styles.rowTextActive]} numberOfLines={1}>
                  {link.label}
                </Text>
                {active ? <View style={styles.dot} /> : null}
              </TouchableOpacity>
            )
          })}
        </View>

        {/* Pinned to the bottom, away from the destinations, so it is never
            hit while scanning the list. */}
        {name ? (
          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.account}
              onPress={handleSignOut}
              disabled={signingOut}
              accessibilityRole="button"
            >
              <Ionicons name="log-out-outline" size={18} color={colors.alert} />
              <Text style={[styles.signOutText, signingOut && styles.disabled]}>
                {signingOut ? 'Signing out…' : 'Sign out'}
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </SafeAreaView>
    </SlideOver>
  )
}

export default NavDrawer

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.markerSoft },
  identity: {
    backgroundColor: colors.markerSoft,
    paddingHorizontal: 18,
    paddingTop: 6,
    paddingBottom: 20,
  },
  identityTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: { ...font.bold, fontSize: 22, color: colors.marker },
  name: { ...font.bold, fontSize: 18, color: colors.ink, marginTop: 14, letterSpacing: -0.3 },
  affiliation: { ...font.regular, fontSize: 13, color: colors.inkMid, marginTop: 2 },
  // Plain rows, no card chrome. The kit lists destinations as text, which
  // reads as navigation rather than as a stack of buttons.
  body: {
    flex: 1,
    backgroundColor: colors.surface,
    paddingTop: 12,
    paddingHorizontal: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 10,
    paddingVertical: 14,
    borderRadius: layout.radius,
  },
  rowText: { ...font.semibold, fontSize: 15, color: colors.ink, flex: 1 },
  rowTextActive: { color: colors.marker },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.marker },
  badge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: colors.alert,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { ...font.bold, fontSize: 11, color: colors.surface },
  footer: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  account: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  signOutText: { ...font.semibold, fontSize: 15, color: colors.alert },
  disabled: { opacity: 0.5 },
})
