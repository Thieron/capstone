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
  // Renders a back control above the title.
  onBack?: () => void
  // The word beside the chevron. Name the place it returns to where that is
  // predictable, otherwise the default says only that it goes back.
  backLabel?: string
  // Right-hand controls. Use HeaderButton so they match.
  actions?: ReactNode
}

const ScreenHeader = ({ title, subtitle, scrolled, onBack, backLabel, actions }: Props) => (
  <View style={[styles.header, scrolled && styles.headerScrolled]}>
    <View style={styles.inner}>
      {onBack ? (
        <TouchableOpacity
          style={styles.back}
          onPress={onBack}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="chevron-back" size={18} color={colors.headerMuted} />
          <Text style={styles.backText}>{backLabel ?? 'Back'}</Text>
        </TouchableOpacity>
      ) : null}

      <View style={styles.titleRow}>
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
  inner: { width: '100%', maxWidth: layout.maxWidth },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  titleWrap: { flex: 1 },
  // Chevron and word, no pill behind it. Negative left margin pulls the
  // chevron's own padding back so the word lines up with the title below it.
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    alignSelf: 'flex-start',
    marginLeft: -4,
    marginBottom: 6,
    paddingVertical: 2,
  },
  backText: { ...font.medium, fontSize: 14, color: colors.headerMuted },
  title: { ...font.bold, fontSize: 28, color: colors.surface, letterSpacing: -0.6 },
  subtitle: { ...font.medium, fontSize: 13, color: colors.headerMuted, marginTop: 1 },
  // No disc behind the glyph. The circles read as chrome, and on a navy
  // band a white icon is already the only thing there.
  iconButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 6,
    right: 2,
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
