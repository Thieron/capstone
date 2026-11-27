import { useEffect, useState } from 'react'
import { Image, StyleSheet, Text, View, type ImageStyle, type StyleProp, type ViewStyle } from 'react-native'
import { colors } from '../theme/colors'
import { font } from '../theme/type'

// One way to draw a person, so the leaderboard, a profile and the drawer
// never disagree about what someone looks like.
//
// The initial is not a placeholder for a missing photo, it is the fallback
// for a photo that fails to load as well. A hosted image can 404 long after
// the URL was stored, and a blank circle reads as a bug.

type Props = {
  uri?: string | null
  name: string
  size?: number
  // Image and View take different style types, so callers pass whatever
  // suits both: a margin, a border. Nothing here needs more than that.
  style?: StyleProp<ViewStyle & ImageStyle>
}

const Avatar = ({ uri, name, size = 40, style }: Props) => {
  const [failed, setFailed] = useState(false)
  // A new photo deserves a fresh attempt, otherwise one failure would stick
  // for as long as the row stayed mounted.
  useEffect(() => { setFailed(false) }, [uri])

  const shape = { width: size, height: size, borderRadius: size / 2 }
  const usable = typeof uri === 'string' && uri.startsWith('https://') && !failed

  if (usable) {
    return (
      <Image
        source={{ uri: uri as string }}
        style={[styles.base, shape, style]}
        resizeMode="cover"
        onError={() => setFailed(true)}
      />
    )
  }

  return (
    <View style={[styles.base, styles.empty, shape, style]}>
      <Text style={[styles.letter, { fontSize: Math.round(size * 0.4) }]}>
        {(name.trim().charAt(0) || '?').toUpperCase()}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  base: { backgroundColor: colors.markerSoft },
  empty: { alignItems: 'center', justifyContent: 'center' },
  letter: { ...font.bold, color: colors.marker },
})

export default Avatar
