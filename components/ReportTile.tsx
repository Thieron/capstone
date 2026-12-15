import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import Photo from './Photo'
import PopOnChange from './PopOnChange'
import type { Report } from '../context/ReportsContext'
import { useFavorites } from '../context/FavoritesContext'
import { useToast } from '../context/ToastContext'
import { shareReport } from '../lib/share'
import { STATE_COLOR, STATE_LABEL, STATE_TINT, labelOf, stateOf, timeLeft } from '../lib/reportState'
import { tapLight, tapSuccess } from '../lib/haptics'
import RewardBadge from './RewardBadge'
import { colors, layout, shadow } from '../theme/colors'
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
  const { isFavorite, toggleFavorite } = useFavorites()
  const saved = isFavorite(report.id)
  const { showToast } = useToast()

  const onShare = async () => {
    const outcome = await shareReport(report.id, report.title)
    if (outcome === 'copied') showToast('Link copied')
    if (outcome === 'failed') showToast('Could not share that')
  }

  return (
    <View style={styles.tile}>
      {/* The photo and the reward share one box, so the badge can sit on
          the photo's corner and stay clear of the title. */}
      <View>
      {report.imageUri ? (
        <Photo uri={report.imageUri} style={styles.photo} dimmed={dimmed} />
      ) : (
        // A photoless report would leave a hole in the grid. This used to
        // be the title's initial set at 40px, which filled the hole but
        // shouted a letter that means nothing, and four of them in a grid
        // was the loudest thing on the screen. A flat tint reads as an
        // empty slot, and a small icon says why it is empty.
        <View style={[styles.photo, styles.photoEmpty]}>
          <Ionicons name="image-outline" size={22} color={colors.inkSoft} style={styles.photoIcon} />
        </View>
      )}
        <RewardBadge cents={report.rewardCents} style={styles.reward} />
      </View>

      {/* The kit's heart sits beside the title, where a two line title would
          squeeze it. Over the photo it keeps a full tap target and reads the
          same on every tile. Nested in the tile's own Touchable: this one
          wins the tap, so saving never opens the item. */}
      <TouchableOpacity
        style={styles.heart}
        onPress={() => { toggleFavorite(report.id); saved ? tapLight() : tapSuccess() }}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityState={{ selected: saved }}
        accessibilityLabel={saved ? `Remove ${report.title} from favorites` : `Save ${report.title}`}
      >
        {/* Filled red once saved and it stays that way: the list is read off
            the device on launch, so it survives a refresh and a restart. */}
        <PopOnChange active={saved}>
          <Ionicons
            name={saved ? 'heart' : 'heart-outline'}
            size={18}
            color={saved ? colors.alert : colors.ink}
          />
        </PopOnChange>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.share}
        onPress={() => { tapLight(); void onShare() }}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`Share ${report.title}`}
      >
        <Ionicons name="share-social-outline" size={17} color={colors.ink} />
      </TouchableOpacity>

      <View style={styles.body}>
        {/* Every tile in the grid must be the same height, so nothing in
            the body may add or drop a line: the title is held to one line,
            and the place row keeps its height even when the report has no
            place. The reward sits on the photo, not here. */}
        <Text style={[styles.title, dimmed && styles.titleDimmed]} numberOfLines={1}>
          {report.title}
        </Text>
        <View style={styles.placeRow}>
          {place ? (
            <>
              <Ionicons name="location-outline" size={12} color={colors.inkSoft} />
              <Text style={styles.place} numberOfLines={1}>{place}</Text>
            </>
          ) : null}
        </View>
      </View>

      {/* The kit puts a Share bar across the bottom of each card. Status is
          more useful here and needs no new feature, so the strip carries
          state and, while a search is live, how long is left. */}
      <View style={[styles.strip, { backgroundColor: STATE_TINT[state] }]}>
        <Text style={[styles.stripText, { color: STATE_COLOR[state] }]} numberOfLines={1}>
          {state === 'active' || state === 'urgent'
            ? `${STATE_LABEL[state]} · ${timeLeft(report.expiresAt)}`
            : labelOf(report)}
        </Text>
      </View>
    </View>
  )
}

export default ReportTile

const styles = StyleSheet.create({
  tile: {
    ...shadow.card,
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    overflow: 'hidden',
  },
  photo: { width: '100%', aspectRatio: 1, backgroundColor: colors.background },
  dimmed: { opacity: 0.55 },
  photoEmpty: {
    // The ground colour rather than the card's own white, so the slot
    // reads as empty instead of as a blank patch of card.
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Decorative. The status strip underneath carries the actual meaning,
  // so this can sit quietly below text contrast.
  photoIcon: { opacity: 0.4 },
  // Translucent white rather than solid, so a photo still shows through and
  // the button does not read as a sticker on top of the picture.
  share: {
    position: 'absolute',
    top: 8,
    left: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heart: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { paddingHorizontal: 10, paddingTop: 9, paddingBottom: 10, gap: 4 },
  title: { ...font.semibold, fontSize: 14, color: colors.ink, lineHeight: 18 },
  // Bottom right of the photo, clear of the share and heart buttons above.
  reward: { position: 'absolute', right: 8, bottom: 8 },
  titleDimmed: { color: colors.inkMid },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 15 },
  place: { ...font.regular, fontSize: 11, lineHeight: 14, color: colors.inkSoft, flex: 1 },
  strip: { paddingVertical: 6, paddingHorizontal: 10, alignItems: 'center' },
  stripText: { ...font.bold, fontSize: 10, letterSpacing: 0.3 },
})
