import { StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { TRUST_LABEL, type Trust } from '../lib/trust'
import { colors } from '../theme/colors'
import { font } from '../theme/type'

type Props = {
  trust: Trust
  // Shows the return count beside the label. Use it where the reader is making
  // a decision about this person, not in a dense list.
  detailed?: boolean
}

const TONE = {
  new: { fg: colors.inkSoft, bg: colors.background, icon: 'leaf-outline' },
  known: { fg: colors.inkMid, bg: colors.background, icon: 'person-outline' },
  trusted: { fg: colors.recovered, bg: colors.recoveredSoft, icon: 'shield-checkmark-outline' },
  proven: { fg: colors.marker, bg: colors.markerSoft, icon: 'ribbon-outline' },
} as const

const TrustBadge = ({ trust, detailed = false }: Props) => {
  const tone = TONE[trust.tier]
  return (
    <View style={[styles.pill, { backgroundColor: tone.bg }]}>
      <Ionicons name={tone.icon} size={12} color={tone.fg} />
      <Text style={[styles.text, { color: tone.fg }]} numberOfLines={1}>
        {TRUST_LABEL[trust.tier]}
        {detailed && trust.returns > 0
          ? ` · ${trust.returns} returned`
          : ''}
      </Text>
    </View>
  )
}

export default TrustBadge

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  text: { ...font.semibold, fontSize: 11 },
})