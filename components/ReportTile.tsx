import { Image, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import type { Report } from '../context/ReportsContext'
import { STATE_COLOR, STATE_LABEL, STATE_TINT, stateOf, timeLeft } from '../lib/reportState'
import { colors, layout } from '../theme/colors'
import { font } from '../theme/type'

type Props = {
  report: Report
}

// Photo-first tile for the two-column feed. In a lost and found the photo is
// the identifying information, so it leads rather than sitting in a 64px
// thumbnail beside the text.
const ReportTile = ({ report }: Props) => {
  const state = stateOf(report)
  const dimmed = state === 'recovered' || state === 'expired'
  // Building is more useful than the free-text location when both exist.
  const place = report.building?.trim() || report.location

  return (
    <View style={styles.tile}>
      {report.imageUri ? (
        <Image
          source={{ uri: report.imageUri }}
          style={[styles.photo, dimmed && styles.dimmed]}
          resizeMode="cover"
        />
      ) : (
        // A photoless report would leave a hole in the grid, so the title's
        // initial stands in for one.
        <View style={[styles.photo, styles.photoEmpty]}>
          <Text style={styles.photoLetter}>{report.title.charAt(0).toUpperCase()}</Text>
        </View>
      )}

      <View style={styles.body}>
        <Text style={[styles.title, dimmed && styles.titleDimmed]} numberOfLines={2}>
          {report.title}
        </Text>
        {place ? (
          <View style={styles.placeRow}>
            <Ionicons name="location-outline" size={12} color={colors.inkSoft} />
            <Text style={styles.place} numberOfLines={1}>{place}</Text>
          </View>
        ) : null}
      </View>

      {/* The kit puts a Share bar across the bottom of each card. Status is
          more useful here and needs no new feature, so the strip carries
          state and, while a search is live, how long is left. */}
      <View style={[styles.strip, { backgroundColor: STATE_TINT[state] }]}>
        <Text style={[styles.stripText, { color: STATE_COLOR[state] }]} numberOfLines={1}>
          {state === 'active' || state === 'urgent'
            ? `${STATE_LABEL[state]} · ${timeLeft(report.expiresAt)}`
            : STATE_LABEL[state]}
        </Text>
      </View>
    </View>
  )
}

export default ReportTile

const styles = StyleSheet.create({
  tile: {
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  photo: { width: '100%', aspectRatio: 1, backgroundColor: colors.background },
  dimmed: { opacity: 0.55 },
  photoEmpty: { alignItems: 'center', justifyContent: 'center' },
  photoLetter: { ...font.bold, fontSize: 34, color: colors.inkSoft },
  body: { paddingHorizontal: 10, paddingTop: 9, paddingBottom: 10, gap: 4 },
  title: { ...font.semibold, fontSize: 14, color: colors.ink, lineHeight: 18 },
  titleDimmed: { color: colors.inkMid },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  place: { ...font.regular, fontSize: 11, color: colors.inkSoft, flex: 1 },
  strip: { paddingVertical: 6, paddingHorizontal: 10, alignItems: 'center' },
  stripText: { ...font.bold, fontSize: 10, letterSpacing: 0.3 },
})
