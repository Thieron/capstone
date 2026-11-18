import { useRef, useState } from 'react'
import { Animated, Easing, Image, StyleSheet, View } from 'react-native'
import type { ImageStyle, StyleProp } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors } from '../theme/colors'

type Props = {
  uri: string
  style: StyleProp<ImageStyle>
  // Dimmed reports keep their photo dimmed once it has arrived.
  dimmed?: boolean
}

// A report photo that fades up over a placeholder rather than popping in when
// the bytes land. The placeholder is the same shape as the photo, so nothing
// on the page moves either way.
const Photo = ({ uri, style, dimmed }: Props) => {
  const fade = useRef(new Animated.Value(0)).current
  const [failed, setFailed] = useState(false)

  const appear = () => {
    Animated.timing(fade, {
      toValue: dimmed ? 0.55 : 1,
      duration: 260,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start()
  }

  if (failed) {
    return (
      <View style={[style, styles.fallback]}>
        <Ionicons name="image-outline" size={22} color={colors.inkSoft} />
      </View>
    )
  }

  return (
    <View style={[style, styles.well]}>
      <Animated.Image
        source={{ uri }}
        style={[StyleSheet.absoluteFill, { opacity: fade }]}
        resizeMode="cover"
        onLoad={appear}
        // A cached image can report an error after a successful load on some
        // Android builds, so the fallback only shows when nothing faded in.
        onError={() => setFailed(true)}
      />
    </View>
  )
}

export default Photo

const styles = StyleSheet.create({
  // Warm grey rather than white: an empty white square beside a loaded photo
  // looks like a bug, a tinted one looks like a photo still arriving.
  well: { backgroundColor: colors.border, overflow: 'hidden' },
  fallback: {
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
