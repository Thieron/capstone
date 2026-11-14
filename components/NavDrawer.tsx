import { StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { usePathname, useRouter } from 'expo-router'
import SlideOver from './SlideOver'
import { colors, layout } from '../theme/colors'
import { font } from '../theme/type'
import { useNotifications } from '../context/NotificationsContext'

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

const NavDrawer = ({ visible, onClose }: Props) => {
  const router = useRouter()
  const pathname = usePathname()
  const { width } = useWindowDimensions()
  // Three quarters of the screen, capped so it stops short of a full page on
  // a tablet or a wide web window.
  const panelWidth = Math.min(Math.round(width * 0.76), 340)

  const { unreadCount } = useNotifications()
  const go = (href: string) => {
    onClose()
    if (pathname !== href) router.push(href)
  }

  return (
    <SlideOver visible={visible} onClose={onClose} width={panelWidth}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Menu</Text>
          <TouchableOpacity
            onPress={onClose}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Close menu"
          >
            <Ionicons name="close" size={24} color={colors.surface} />
          </TouchableOpacity>
        </View>

        <View style={styles.body}>
        <TouchableOpacity
            style={styles.row}
            onPress={() => go('/notifications')}
            accessibilityRole="button"
            accessibilityLabel={
              unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'
            }
          >
            <Ionicons name="notifications-outline" size={20} color={colors.inkMid} />
            <Text style={styles.rowText} numberOfLines={1}>Notifications</Text>
            {unreadCount > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
              </View>
            ) : null}
          </TouchableOpacity>
          {LINKS.map((link) => {
            const active = pathname === link.href
            return (
              <TouchableOpacity
                key={link.href}
                style={[styles.row, active && styles.rowActive]}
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
      </SafeAreaView>
    </SlideOver>
  )
}

export default NavDrawer

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.ink },
  header: {
    backgroundColor: colors.ink,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 18,
  },
  headerTitle: { ...font.bold, fontSize: 21, color: colors.surface, letterSpacing: -0.4 },
  body: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: 14,
    paddingHorizontal: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginBottom: 8,
  },
  rowActive: { borderColor: colors.marker },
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
})