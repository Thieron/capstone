import { useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, Animated } from 'react-native'

// A short pop whenever `active` becomes true.
//
// For the favourite heart. Tapping it used to swap one icon for another
// with no acknowledgement, which is the difference between a control that
// works and one that feels like it worked. Scaling past 1 and settling
// back is the whole trick, and it is the one piece of motion in the app
// that exists purely because it is satisfying.
//
// Nothing happens on the way back to false: turning something off should
// not celebrate. Reduce motion skips it entirely.

type Props = {
  active: boolean
  children: React.ReactNode
}

const PopOnChange = ({ active, children }: Props) => {
  const scale = useRef(new Animated.Value(1)).current
  const was = useRef(active)
  const [reduceMotion, setReduceMotion] = useState(false)

  useEffect(() => {
    let alive = true
    void AccessibilityInfo.isReduceMotionEnabled().then((on) => {
      if (alive) setReduceMotion(on)
    })
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion)
    return () => { alive = false; sub.remove() }
  }, [])

  useEffect(() => {
    const turnedOn = active && !was.current
    was.current = active
    if (!turnedOn || reduceMotion) return
    scale.setValue(0.8)
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      friction: 3.5,
      tension: 160,
    }).start()
  }, [active, reduceMotion, scale])

  return <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>
}

export default PopOnChange
