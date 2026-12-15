import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { formatReward } from '../lib/reward'
import { colors } from '../theme/colors'
import { font } from '../theme/type'

// One reward badge for the feed tile, the card and the item page, so the
// three cannot drift apart the way the avatars and the names once did.
//
// Navy rather than orange or green. Orange already means an active search
// and green already means recovered, and a third meaning for either would
// blunt the status language the rest of the app depends on.

type Props = {
  cents: number | null | undefined
  /** large is for the item page, where it sits under the title. */
  size?: 'small' | 'large'
  /** Amount only, for the feed tile where it shares a line with the title. */
  compact?: boolean
  /** Spacing only. The card has no gap of its own to sit in. */
  style?: StyleProp<ViewStyle>
}

const RewardBadge = ({ cents, size = 'small', compact = false, style }: Props) => {
  const label = formatReward(cents)
  // No reward is the common case, and an empty pill would be worse than none.
  if (!label) return null
  const large = size === 'large'

  return (
    <View
      style={[styles.pill, large && styles.pillLarge, compact && styles.pillCompact, style]}
      accessibilityRole="text"
      accessibilityLabel={`${label} reward offered`}
    >
      <Ionicons name="pricetag" size={large ? 13 : 11} color={colors.surface} />
      <Text style={[styles.text, large && styles.textLarge]} numberOfLines={1}>
        {compact ? label : `${label} reward`}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: colors.ink,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  // Never squeezed by a long title: the title gives way instead.
  pillCompact: { flexShrink: 0, alignSelf: 'center', paddingHorizontal: 7, paddingVertical: 2, gap: 4 },
  pillLarge: { paddingHorizontal: 11, paddingVertical: 6, gap: 6 },
  text: { ...font.bold, fontSize: 11, color: colors.surface, letterSpacing: -0.1 },
  textLarge: { fontSize: 13 },
})

export default RewardBadge
