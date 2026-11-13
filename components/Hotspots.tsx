import { StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import type { Report } from '../context/ReportsContext'
import { buildHotspots } from '../lib/hotspots'
import { colors, layout } from '../theme/colors'
import { font } from '../theme/type'

type Props = {
  reports: Report[]
  limit?: number
}

// Where items go missing most often, with how often they come back.
const Hotspots = ({ reports, limit = 5 }: Props) => {
  const spots = buildHotspots(reports, limit)
  // Bars are relative to the worst building, not to the total, so the shape of
  // the list stays readable whether there are 3 reports or 300.
  const busiest = spots[0]?.total ?? 0
  // Every building tied at one report draws every bar full width, which encodes
  // nothing. Only draw bars once there is an actual spread to show.
  const hasSpread = busiest > (spots[spots.length - 1]?.total ?? 0)

  if (spots.length === 0) {
    return (
      <View style={styles.emptyCard}>
        <Ionicons name="location-outline" size={24} color={colors.inkSoft} />
        <Text style={styles.emptyText}>
          Hotspots appear once reports include a building.
        </Text>
      </View>
    )
  }

  return (
    <View>
      {spots.map((spot) => (
        <View key={spot.building} style={styles.row}>
          <View style={styles.rowTop}>
            <Text style={styles.name} numberOfLines={1}>
              {spot.building}
              {spot.topFloor ? <Text style={styles.floor}>  ·  {spot.topFloor} most</Text> : null}
            </Text>
            <Text style={styles.count}>{spot.total}</Text>
          </View>

          {hasSpread ? (
            <View style={styles.barTrack}>
              <View
                style={[styles.barFill, { width: `${(spot.total / busiest) * 100}%` }]}
              />
            </View>
          ) : null}

          <Text style={[styles.meta, hasSpread ? null : styles.metaTight]}>
            {spot.recovered} of {spot.total} recovered · {spot.recoveryRate}%
          </Text>
        </View>
      ))}
    </View>
  )
}

export default Hotspots

const styles = StyleSheet.create({
  row: {
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    marginBottom: 9,
  },
  rowTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 },
  name: { ...font.semibold, fontSize: 15, color: colors.ink, flex: 1 },
  floor: { ...font.regular, fontSize: 12, color: colors.inkSoft },
  count: { ...font.bold, fontSize: 16, color: colors.ink },
  barTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.background,
    marginTop: 9,
    marginBottom: 7,
    overflow: 'hidden',
  },
  barFill: { height: '100%', borderRadius: 3, backgroundColor: colors.marker },
  meta: { ...font.regular, fontSize: 12, color: colors.inkSoft },
  metaTight: { marginTop: 7 },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: layout.radiusLg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 26,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  emptyText: {
    ...font.regular,
    fontSize: 13,
    color: colors.inkMid,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 19,
  },
})