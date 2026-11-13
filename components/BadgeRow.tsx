import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import type { Badge } from '../lib/badges'
import { colors, layout } from '../theme/colors'
import { font } from '../theme/type'

type Props = {
  badges: Badge[]
  // Unearned badges are shown faded on your own profile so there is something
  // to aim at, and hidden on someone else's where they would just be noise.
  showLocked?: boolean
}

const BadgeRow = ({ badges, showLocked = false }: Props) => {
  const visible = showLocked ? badges : badges.filter((b) => b.earned)
  if (visible.length === 0) return null

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {visible.map((badge) => (
        <View key={badge.id} style={[styles.chip, !badge.earned && styles.chipLocked]}>
          <Ionicons
            name={badge.icon}
            size={15}
            color={badge.earned ? colors.marker : colors.inkSoft}
          />
          <View>
            <Text style={[styles.label, !badge.earned && styles.labelLocked]}>{badge.label}</Text>
            {!badge.earned ? <Text style={styles.hint}>{badge.hint}</Text> : null}
          </View>
        </View>
      ))}
    </ScrollView>
  )
}

export default BadgeRow

const styles = StyleSheet.create({
  row: { gap: 8, paddingVertical: 2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  chipLocked: { backgroundColor: colors.background },
  label: { ...font.semibold, fontSize: 13, color: colors.ink },
  labelLocked: { color: colors.inkSoft },
  hint: { ...font.regular, fontSize: 11, color: colors.inkSoft, marginTop: 1 },
})
