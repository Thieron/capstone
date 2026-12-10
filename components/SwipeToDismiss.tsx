// Source / AI Citation
// Wraps a row so it can be swiped left or right to dismiss it
// AI Use: Generated with Claude on 2026-12-10
// Prompt: swipe to dismiss a single notification, with an undo toast
//
// Built on React Native's own PanResponder and Animated so it works on
// iOS, Android and web without adding a gesture library.
import { ReactNode, useMemo, useRef } from 'react'
import { Animated, PanResponder, Platform, StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, layout } from '../theme/colors'

type Props = {
  onDismiss: () => void
  children: ReactNode
}

// How far (as a share of the row) or how fast a swipe must go to count.
const DISTANCE = 0.35
const VELOCITY = 0.8
const useNativeDriver = Platform.OS !== 'web'

const SwipeToDismiss = ({ onDismiss, children }: Props) => {
  const x = useRef(new Animated.Value(0)).current
  const width = useRef(0)
  // Read through a ref so the responder, made once, always calls the latest one.
  const dismissRef = useRef(onDismiss)
  dismissRef.current = onDismiss

  const responder = useMemo(() => {
    const settle = () =>
      Animated.spring(x, { toValue: 0, damping: 18, stiffness: 220, useNativeDriver }).start()
    return PanResponder.create({
      // Only claim clearly sideways drags, so vertical scrolling and taps still work.
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      // Once sideways, keep the gesture so the list doesn't take it over mid-swipe.
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => x.setValue(g.dx),
      onPanResponderRelease: (_, g) => {
        const far = width.current > 0 && Math.abs(g.dx) > width.current * DISTANCE
        const fast = Math.abs(g.vx) > VELOCITY && Math.sign(g.vx) === Math.sign(g.dx)
        if (!far && !fast) return settle()
        const toValue = Math.sign(g.dx || g.vx) * (width.current || 500)
        Animated.timing(x, { toValue, duration: 160, useNativeDriver }).start(() => dismissRef.current())
      },
      onPanResponderTerminate: settle,
    })
  }, [x])

  const opacity = x.interpolate({
    inputRange: [-300, 0, 300],
    outputRange: [0.3, 1, 0.3],
    extrapolate: 'clamp',
  })

  return (
    <View onLayout={(e) => { width.current = e.nativeEvent.layout.width }}>
      {/* Revealed behind the row as it slides away. */}
      <View style={styles.behind} pointerEvents="none">
        <Ionicons name="trash-outline" size={20} color={colors.alert} />
        <Ionicons name="trash-outline" size={20} color={colors.alert} />
      </View>
      <Animated.View style={{ transform: [{ translateX: x }], opacity }} {...responder.panHandlers}>
        {children}
      </Animated.View>
    </View>
  )
}

export default SwipeToDismiss

const styles = StyleSheet.create({
  behind: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    backgroundColor: colors.alertSoft,
    borderRadius: layout.radius,
  },
})
