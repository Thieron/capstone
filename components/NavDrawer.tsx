import { useEffect, useState } from 'react'
import {
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import Constants from 'expo-constants'
import Avatar from './Avatar'
import { usePathname, useRouter } from 'expo-router'
import SlideOver from './SlideOver'
import { signOut } from '../lib/auth'
import { avatarUrlFrom } from '../lib/avatar'
import { supabase } from '../lib/supabase'
import { useNotifications } from '../context/NotificationsContext'
import { colors, layout } from '../theme/colors'
import { font } from '../theme/type'
import { tapLight } from '../lib/haptics'

type Props = {
  visible: boolean
  onClose: () => void
}

type Link = {
  href: string
  label: string
  icon: keyof typeof Ionicons.glyphMap
}

// Only the places the bottom tab bar doesn't already reach. Feed, Map, Report,
// My reports and Profile are tabs, so listing them here too was repetition.
// Ranks stays: its tab is hidden and it otherwise only opens from Profile.
// AI Use: Trimmed with Claude on 2026-11-21, which also added Messages
// (app/messages.tsx) and folded Notifications into this list.
const LINKS: Link[] = [
  { href: '/notifications', label: 'Notifications', icon: 'notifications' },
  { href: '/messages', label: 'Messages', icon: 'chatbubbles' },
  { href: '/favorites', label: 'Favorites', icon: 'heart' },
  { href: '/leaderboard', label: 'Ranks', icon: 'trophy' },
]

const NavDrawer = ({ visible, onClose }: Props) => {
  const router = useRouter()
  const pathname = usePathname()
  const { width } = useWindowDimensions()
  // Read from the provider at the root rather than from a SafeAreaView in
  // here. This drawer lives inside a Modal, and a SafeAreaView inside a Modal
  // measures that modal's own window, which reports zero on the first frame
  // and the real inset on the next. That one frame is the jump: the avatar
  // started under the status bar and then dropped into place.
  const insets = useSafeAreaInsets()
  // Three quarters of the screen, capped so it stops short of a full page on
  // a tablet or a wide web window.
  const panelWidth = Math.min(Math.round(width * 0.76), 340)

  const { unreadCount, unreadMessages } = useNotifications()
  // Rows that carry an unread count.
  const unreadFor: Record<string, number> = {
    '/notifications': unreadCount,
    '/messages': unreadMessages,
  }
  const [name, setName] = useState<string | null>(null)
  const [avatar, setAvatar] = useState<string | null>(null)
  const [signingOut, setSigningOut] = useState(false)

  // Same auth subscription the other screens use. null means signed out, which
  // is what swaps the footer from Log out to Log in.
  useEffect(() => {
    let active = true
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return
      const user = session?.user
      const found = [user?.user_metadata?.full_name, user?.user_metadata?.name, user?.email]
        .find((value): value is string => typeof value === 'string' && value.trim().length > 0)
      setName(user ? (found?.trim() ?? 'User') : null)
      // Same rule as every other surface now that public.user_profiles
      // exposes a photo for anyone, not just for you.
      setAvatar(avatarUrlFrom(user?.user_metadata))
    })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const go = (href: string) => {
    tapLight()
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
        'Log out failed',
        error instanceof Error ? error.message : 'Please try again.'
      )
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <SlideOver visible={visible} onClose={onClose} width={panelWidth}>
      <View style={styles.safeArea}>
        {/* The kit opens its drawer with a warm block carrying who you are.
            Orange tint rather than navy, so it reads as a different surface
            from the headers behind it. */}
        <View style={[styles.identity, { paddingTop: insets.top + 16 }]}>
          <View style={styles.identityTop}>
            {/* The shared Avatar rather than a fourth hand-rolled one. It
                already does the photo, the initial and a broken URL. */}
            <Avatar uri={avatar} name={name ?? 'Guest'} size={76} />
            <TouchableOpacity
              onPress={onClose}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Close menu"
            >
              <Ionicons name="close" size={22} color={colors.ink} />
            </TouchableOpacity>
          </View>
          {/* Every other face in the app opens a profile. This was the last
              one that did not, which made the most prominent thing in the
              drawer the only inert thing in it. */}
          {name ? (
            <TouchableOpacity
              onPress={() => go('/profile')}
              accessibilityRole="button"
              accessibilityLabel="Open your profile"
            >
              <View style={styles.identityNameRow}>
                <Text style={styles.name} numberOfLines={1}>{name}</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.inkMid} />
              </View>
              <Text style={styles.affiliation}>University of Virginia</Text>
            </TouchableOpacity>
          ) : (
            <>
              <Text style={styles.name} numberOfLines={1}>Browsing as a guest</Text>
              <Text style={styles.affiliation}>University of Virginia</Text>
            </>
          )}
        </View>

        <View style={styles.body}>
          {LINKS.map((link) => {
            const active = pathname === link.href
            const unread = unreadFor[link.href] ?? 0
            return (
              <TouchableOpacity
                key={link.href}
                style={styles.row}
                onPress={() => go(link.href)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={unread > 0 ? `${link.label}, ${unread} unread` : link.label}
              >
                <Ionicons
                  name={link.icon}
                  size={20}
                  color={active ? colors.marker : colors.inkMid}
                />
                <Text style={[styles.rowText, active && styles.rowTextActive]} numberOfLines={1}>
                  {link.label}
                </Text>
                {/* An unread count says more than the dot, so it wins when both
                    would apply. */}
                {unread > 0 ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{unread > 99 ? '99+' : unread}</Text>
                  </View>
                ) : active ? (
                  <View style={styles.dot} />
                ) : null}
              </TouchableOpacity>
            )
          })}
        </View>

        {/* Pinned to the bottom, away from the destinations, so it is never
            hit while scanning the list. */}
        <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
          {/* Worth the one line: the first thing anyone asks a tester is
              which version they are on, and until now there was nowhere in
              the app that said. */}
          <Text style={styles.version}>PinIt {Constants.expoConfig?.version ?? '1.0.0'}</Text>
          {name ? (
            <TouchableOpacity
              style={styles.account}
              onPress={handleSignOut}
              disabled={signingOut}
              accessibilityRole="button"
            >
              <Ionicons name="log-out-outline" size={19} color={colors.alert} />
              <Text style={[styles.signOutText, signingOut && styles.disabled]}>
                {signingOut ? 'Logging out…' : 'Log out'}
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.account}
              onPress={() => {
                onClose()
                router.replace('/')
              }}
              accessibilityRole="button"
            >
              <Ionicons name="log-in-outline" size={19} color={colors.marker} />
              <Text style={styles.signInText}>Log in</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </SlideOver>
  )
}

export default NavDrawer

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.markerSoft },
  identity: {
    backgroundColor: colors.markerSoft,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 30,
  },
  identityTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  identityNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { ...font.bold, fontSize: 22, color: colors.ink, marginTop: 18, letterSpacing: -0.4 },
  affiliation: { ...font.regular, fontSize: 14, color: colors.inkMid, marginTop: 3 },
  version: { ...font.regular, fontSize: 12, color: colors.inkSoft, marginBottom: 12 },
  // Plain rows, no card chrome. The kit lists destinations as text, which
  // reads as navigation rather than as a stack of buttons.
  body: {
    flex: 1,
    backgroundColor: colors.surface,
    paddingTop: 16,
    paddingHorizontal: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 10,
    paddingVertical: 16,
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
  signInText: { ...font.semibold, fontSize: 15, color: colors.marker },
  disabled: { opacity: 0.5 },
})