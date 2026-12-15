import { useEffect, useRef } from 'react'
import { Animated, Easing, StyleSheet, View } from 'react-native'
import { colors, layout, shadow } from '../theme/colors'

// Grey shapes in the layout the real content will take, instead of a line of
// text that is replaced by cards a moment later. Nothing moves when the data
// lands, which is the whole point: a loading message makes the page jump, a
// skeleton makes it fill in.

// One shared pulse, so every bar on screen breathes together rather than each
// starting its own timer at a slightly different moment.
function usePulse() {
  const pulse = useRef(new Animated.Value(0)).current
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: true,
        }),
      ])
    )
    loop.start()
    return () => loop.stop()
  }, [pulse])
  return pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0.9] })
}

type BarProps = { width?: number | `${number}%`; height?: number; radius?: number }

export function SkeletonBar({ width = '100%', height = 12, radius = 6 }: BarProps) {
  const opacity = usePulse()
  return <Animated.View style={[styles.bar, { width, height, borderRadius: radius, opacity }]} />
}

// Matches ReportTile: square photo, title row, place row, status strip.
export function SkeletonTile() {
  const opacity = usePulse()
  return (
    <View style={styles.tile}>
      <Animated.View style={[styles.photo, { opacity }]} />
      <View style={styles.tileBody}>
        <SkeletonBar height={13} />
        <SkeletonBar width="60%" height={10} />
      </View>
      <Animated.View style={[styles.strip, { opacity }]} />
    </View>
  )
}

// Matches the two column feed on Home and Favorites.
export function SkeletonGrid({ count = 4 }: { count?: number }) {
  return (
    <View style={styles.grid} accessibilityLabel="Loading reports">
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={styles.gridItem}><SkeletonTile /></View>
      ))}
    </View>
  )
}

// Matches ReportCard, the full width row My reports uses.
export function SkeletonCard() {
  return (
    <View style={styles.card}>
      <SkeletonBar width="55%" height={15} />
      <SkeletonBar width="80%" height={11} />
      <SkeletonBar width="35%" height={11} />
    </View>
  )
}

export function SkeletonList({ count = 3 }: { count?: number }) {
  return (
    <View accessibilityLabel="Loading reports">
      {Array.from({ length: count }, (_, i) => <SkeletonCard key={i} />)}
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { backgroundColor: colors.border },
  tile: {
    ...shadow.card,
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    overflow: 'hidden',
  },
  photo: { width: '100%', aspectRatio: 1, backgroundColor: colors.border },
  tileBody: { paddingHorizontal: 10, paddingTop: 11, paddingBottom: 12, gap: 7 },
  strip: { height: 22, backgroundColor: colors.border, opacity: 0.5 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  gridItem: { width: '48.5%', marginBottom: 12 },
  card: {
    ...shadow.card,
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    padding: 14,
    marginBottom: 10,
    gap: 9,
  },
})
