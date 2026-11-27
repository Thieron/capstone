import { useEffect, useRef } from 'react'
import { Animated, Easing, PanResponder, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { tapLight } from '../lib/haptics'
import { colors, layout } from '../theme/colors'
import { font } from '../theme/type'

export type SwipeAction = {
  label: string
  icon: keyof typeof Ionicons.glyphMap
  color: string
  tint: string
  onPress: () => void
}

type Props = {
  actions: SwipeAction[]
  // How much of the bottom to leave alone. The child's own marginBottom sits
  // inside this wrapper, so without it the actions stretch past the visible
  // card and show as a coloured sliver underneath.
  bottomInset?: number
  children: React.ReactNode
}

const WIDTH = 78

// Drag a row left to uncover its actions. Built on PanResponder rather than
// react-native-gesture-handler, because the app has neither that nor
// reanimated installed and a swipe is not worth two native dependencies and
// a rebuild.
const SwipeRow = ({ actions, bottomInset = 0, children }: Props) => {
  const open = WIDTH * actions.length
  const slide = useRef(new Animated.Value(0)).current
  const offset = useRef(0)
  const start = useRef(0)
  const ticked = useRef(false)

  // Keeps offset in step with the animation so the release handler knows
  // where the row actually is. Removed on unmount: a list re-renders often
  // and leaked listeners pile up fast.
  useEffect(() => {
    const id = slide.addListener(({ value }) => { offset.current = value })
    return () => slide.removeListener(id)
  }, [slide])

  const settle = (toValue: number) => {
    Animated.timing(slide, {
      toValue, duration: 180, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    }).start()
  }

  const pan = useRef(
    PanResponder.create({
      // Only claim the gesture once it is clearly sideways. Anything more
      // vertical belongs to the list, which still has to scroll.
      onMoveShouldSetPanResponder: (_e, g) =>
        Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderGrant: () => {
        slide.stopAnimation()
        start.current = offset.current
        ticked.current = false
      },
      onPanResponderMove: (_e, g) => {
        // Negative is open, and the row cannot be dragged past either end.
        const next = Math.min(Math.max(start.current + g.dx, -open), 0)
        if (!ticked.current && next <= -open + 4) {
          // One tick as the actions come fully into view.
          tapLight()
          ticked.current = true
        }
        slide.setValue(next)
      },
      onPanResponderRelease: (_e, g) => {
        const past = offset.current < -open / 2
        const flicked = g.vx < -0.4
        settle(past || flicked ? -open : 0)
      },
      onPanResponderTerminate: () => settle(0),
    })
  ).current

  return (
    <View style={styles.wrap}>
      {/* Sits underneath and does not move, so the row slides off it. */}
      <View style={[styles.actions, { bottom: bottomInset }]} pointerEvents="box-none">
        {actions.map((action) => (
          <TouchableOpacity
            key={action.label}
            style={[styles.action, { backgroundColor: action.tint }]}
            onPress={() => { settle(0); action.onPress() }}
            accessibilityRole="button"
            accessibilityLabel={action.label}
          >
            <Ionicons name={action.icon} size={19} color={action.color} />
            <Text style={[styles.actionText, { color: action.color }]} numberOfLines={1}>
              {action.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Animated.View style={{ transform: [{ translateX: slide }] }} {...pan.panHandlers}>
        {children}
      </Animated.View>
    </View>
  )
}

export default SwipeRow

const styles = StyleSheet.create({
  wrap: { position: 'relative' },
  actions: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    borderRadius: layout.radius,
    overflow: 'hidden',
  },
  action: { width: WIDTH, alignItems: 'center', justifyContent: 'center', gap: 5 },
  actionText: { ...font.bold, fontSize: 11 },
})
