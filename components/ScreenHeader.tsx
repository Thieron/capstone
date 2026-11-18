import { ReactNode, useState } from 'react'
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, layout } from '../theme/colors'
import { font } from '../theme/type'

// The app's one header. A large title on UVA Blue, carried across every
// screen, so the dark anchors the warm ground beneath it.
//
// Every screen defined its own band before, which is how the padding drifted.
// This exists so a spacing change happens once.

// Pairs with the header: the hairline only appears once content has scrolled
// under it, so a short screen has no stray rule across it.
export function useHeaderScroll() {
  const [scrolled, setScrolled] = useState(false)
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = event.nativeEvent.contentOffset.y > 4
    if (next !== scrolled) setScrolled(next)
  }
  return { scrolled, scrollProps: { onScroll, scrollEventThrottle: 16 } }
}

type ButtonProps = {
  icon: keyof typeof Ionicons.glyphMap
  onPress: () => void
  label: string
  // Unread count. Omitted or zero renders nothing.
  badge?: number
}

export function HeaderButton({ icon, onPress, label, badge }: ButtonProps) {
  return (
    <TouchableOpacity
      style={styles.iconButton}
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label}, ${badge} unread` : label}
    >
      <Ionicons name={icon} size={22} color={colors.surface} />
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge > 99 ? '99+' : badge}</Text>
        </View>
      ) : null}
    </TouchableOpacity>
  )
}

type Props = {
  title: string
  subtitle?: string
  scrolled?: boolean
  // Renders a back button to the left of the title.
  onBack?: () => void
  // Right-hand controls. Use HeaderButton so they match.
  actions?: ReactNode
}

const ScreenHeader = ({ title, subtitle, scrolled, onBack, actions }: Props) => (
  <View style={[styles.header, scrolled && styles.headerScrolled]}>
    <View style={styles.inner}>
      {onBack ? (
        <TouchableOpacity
          style={styles.iconButton}
          onPress={onBack}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="chevron-back" size={22} color={colors.surface} />
        </TouchableOpacity>
      ) : null}

      <View style={styles.titleWrap}>
        <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text>
        ) : null}
      </View>

      {actions}
    </View>
  </View>
)

export default ScreenHeader

const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.ink,
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'transparent',
  },
  headerScrolled: { borderBottomColor: 'rgba(255,255,255,0.16)' },
  inner: {
    width: '100%',
    maxWidth: layout.maxWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  titleWrap: { flex: 1 },
  title: { ...font.bold, fontSize: 28, color: colors.surface, letterSpacing: -0.6 },
  subtitle: { ...font.medium, fontSize: 13, color: '#9AA3BA', marginTop: 1 },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    borderRadius: 8,
    backgroundColor: colors.alert,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { ...font.bold, fontSize: 10, color: colors.surface },
})
