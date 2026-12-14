import { useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, Animated, Pressable, type StyleProp, type ViewStyle } from 'react-native'

// A feed tile that arrives rather than appears, and answers a touch.
//
// Two small things, both of which a native app does and a web page usually
// does not. The entrance is a short fade and rise, staggered by position so
// a grid lands like a hand of cards instead of snapping into place. The
// press is a scale, which is the only way a flat rectangle can feel like a
// physical thing.
//
// Both are on the built-in Animated, no new dependency, and both run on the
// native driver because opacity and transform are the two properties that
// can. Anyone who has asked their phone to reduce motion gets neither.

type Props = {
  index: number
  onPress: () => void
  style?: StyleProp<ViewStyle>
  children: React.ReactNode
}

// Past about half a second of total stagger it stops reading as polish and
// starts reading as a slow app, so the delay caps out after a few tiles.
const STEP_MS = 45
const MAX_STEPS = 6

// No accessibilityRole on the Pressable below, deliberately. The tile
// already contains its own share and favourite buttons, and giving the
// wrapper a button role makes react-native-web render it as a real
// <button>, which then cannot legally contain them. The inner controls
// carry the labels instead.
const AnimatedTile = ({ index, onPress, style, children }: Props) => {
  const [reduceMotion, setReduceMotion] = useState(false)
  useEffect(() => {
    let active = true
    void AccessibilityInfo.isReduceMotionEnabled().then((on) => {
      if (active) setReduceMotion(on)
    })
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion)
    return () => { active = false; sub.remove() }
  }, [])

  // Starts hidden, so the entrance has somewhere to come from. Skipped
  // entirely under reduce motion, which is why the initial value is read
  // once rather than animated to.
  const enter = useRef(new Animated.Value(0)).current
  const scale = useRef(new Animated.Value(1)).current

  useEffect(() => {
    if (reduceMotion) {
      enter.setValue(1)
      return
    }
    const run = Animated.timing(enter, {
      toValue: 1,
      duration: 220,
      delay: Math.min(index, MAX_STEPS) * STEP_MS,
      useNativeDriver: true,
    })
    run.start()
    return () => run.stop()
  }, [enter, index, reduceMotion])

  const press = (to: number) => {
    if (reduceMotion) return
    Animated.spring(scale, {
      toValue: to,
      useNativeDriver: true,
      speed: 40,
      bounciness: 0,
    }).start()
  }

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: enter,
          transform: [
            { scale },
            { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) },
          ],
        },
      ]}
    >
      <Pressable
        onPress={onPress}
        onPressIn={() => press(0.97)}
        onPressOut={() => press(1)}
      >
        {children}
      </Pressable>
    </Animated.View>
  )
}

export default AnimatedTile
