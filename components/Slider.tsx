import { useRef, useState } from 'react'
import { StyleSheet, View, type GestureResponderEvent } from 'react-native'
import { colors } from '../theme/colors'

// AI Citation
// Description: Horizontal slider with snapping steps. Plain React Native (the
// gesture responder system), so it needs no native module or new EAS build
// and works the same on iOS, Android, and web. Screen readers get it as an
// adjustable control that swipes up/down one step at a time.
// Source: https://reactnative.dev/docs/gesture-responder-system
// AI Use: Generated with Claude on 2026-11-15.

const THUMB = 26
const HEIGHT = 44 // full-height touch target

type Props = {
  value: number
  min: number
  max: number
  step: number
  onChange: (value: number) => void
  accessibilityLabel: string
  formatValue?: (value: number) => string
  disabled?: boolean
}

const Slider = ({
  value,
  min,
  max,
  step,
  onChange,
  accessibilityLabel,
  formatValue = String,
  disabled,
}: Props) => {
  const [width, setWidth] = useState(0)
  // Page x of the slider's left edge, captured when a drag starts. Moves are
  // measured from it with pageX, which stays consistent even when the finger
  // leaves the slider (locationX does not on every platform).
  const originX = useRef(0)

  const travel = Math.max(1, width - THUMB)
  const clamped = Math.min(max, Math.max(min, value))
  const offset = ((clamped - min) / (max - min)) * travel

  const valueAt = (x: number) => {
    const ratio = Math.min(1, Math.max(0, (x - THUMB / 2) / travel))
    const steps = Math.round((ratio * (max - min)) / step)
    return Math.min(max, min + steps * step)
  }

  const setFromX = (x: number) => {
    const next = valueAt(x)
    if (next !== value) onChange(next)
  }

  const onGrant = (e: GestureResponderEvent) => {
    originX.current = e.nativeEvent.pageX - e.nativeEvent.locationX
    setFromX(e.nativeEvent.locationX)
  }

  const nudge = (direction: 1 | -1) => {
    const next = Math.min(max, Math.max(min, clamped + direction * step))
    if (next !== value) onChange(next)
  }

  return (
    <View
      style={[styles.root, disabled && styles.disabled]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => !disabled}
      // Keep the drag even if the finger drifts vertically over the ScrollView.
      onResponderTerminationRequest={() => false}
      onResponderGrant={onGrant}
      onResponderMove={(e) => setFromX(e.nativeEvent.pageX - originX.current)}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min, max, now: clamped, text: formatValue(clamped) }}
      accessibilityState={{ disabled: !!disabled }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
    >
      <View style={styles.track}>
        <View style={[styles.fill, { width: offset }]} />
      </View>
      <View style={[styles.thumb, { left: offset }]} />
    </View>
  )
}

export default Slider

const styles = StyleSheet.create({
  root: { height: HEIGHT, justifyContent: 'center', cursor: 'pointer' },
  disabled: { opacity: 0.5 },
  // Children ignore touches so every event targets the root, which keeps
  // locationX relative to the slider itself.
  track: {
    height: 6,
    marginHorizontal: THUMB / 2,
    borderRadius: 3,
    backgroundColor: colors.border,
    overflow: 'hidden',
    pointerEvents: 'none',
  },
  fill: { height: '100%', borderRadius: 3, backgroundColor: colors.marker },
  thumb: {
    position: 'absolute',
    top: (HEIGHT - THUMB) / 2,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    boxShadow: '0 1px 4px rgba(17, 24, 39, 0.25)',
    pointerEvents: 'none',
  },
})
