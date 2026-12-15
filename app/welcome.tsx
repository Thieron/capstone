import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { colors, layout } from '../theme/colors'
import { font } from '../theme/type'

// Confetti. Fixed positions rather than random ones, so the screen looks the
// same every time instead of occasionally landing badly.
const DOTS: { top: number; left: number; size: number; color: string }[] = [
  { top: 10, left: 24, size: 7, color: colors.marker },
  { top: 38, left: 186, size: 9, color: colors.recovered },
  { top: 74, left: 6, size: 5, color: colors.info },
  { top: 150, left: 202, size: 6, color: colors.marker },
  { top: 196, left: 34, size: 8, color: colors.info },
  { top: 18, left: 128, size: 5, color: colors.surface },
  { top: 210, left: 150, size: 5, color: colors.recovered },
]

// Shown once, straight after creating an account. Two states, because an
// account that still needs its email confirmed is not actually usable yet and
// saying "you're in" would be a lie.
const Welcome = () => {
  const router = useRouter()
  const { confirm } = useLocalSearchParams<{ confirm?: string }>()
  const pending = confirm === '1'

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.body}>
        <View style={styles.column}>
          <Text style={styles.title}>
            {pending ? 'Almost there.' : 'You’re in.'}
          </Text>
          <Text style={styles.subtitle}>
            {pending
              ? 'Check your inbox and confirm your email to finish signing up.'
              : 'Your account is ready. Drop a pin the moment you lose something.'}
          </Text>

          <View style={styles.art}>
            {DOTS.map((dot, index) => (
              <View
                key={index}
                style={[
                  styles.dot,
                  {
                    top: dot.top,
                    left: dot.left,
                    width: dot.size,
                    height: dot.size,
                    borderRadius: dot.size / 2,
                    backgroundColor: dot.color,
                  },
                ]}
              />
            ))}

            {/* A magnifying glass out of two shapes: a thick ring for the lens
                and a rotated bar for the handle. */}
            <View style={styles.glass}>
              <Ionicons name="location" size={54} color={colors.marker} />
            </View>
            <View style={styles.handle} />
          </View>
        </View>
      </View>

      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.primary}
          onPress={() => router.replace(pending ? '/login' : '/home')}
          accessibilityRole="button"
        >
          <Text style={styles.primaryText}>
            {pending ? 'Back to log in' : 'Start searching'}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  )
}

export default Welcome

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.ink },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  column: { width: '100%', maxWidth: 400, alignItems: 'center' },
  title: {
    ...font.bold,
    fontSize: 32,
    color: colors.surface,
    letterSpacing: -0.8,
    textAlign: 'center',
  },
  subtitle: {
    ...font.regular,
    fontSize: 15,
    color: colors.headerMuted,
    textAlign: 'center',
    lineHeight: 22,
    marginTop: 10,
    maxWidth: 300,
  },
  art: {
    width: 240,
    height: 240,
    marginTop: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { position: 'absolute' },
  glass: {
    width: 148,
    height: 148,
    borderRadius: 74,
    borderWidth: 11,
    borderColor: colors.marker,
    backgroundColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  handle: {
    position: 'absolute',
    right: 26,
    bottom: 16,
    width: 20,
    height: 62,
    borderRadius: 10,
    backgroundColor: colors.marker,
    // Flip the sign if the handle points the wrong way on your device.
    transform: [{ rotate: '-45deg' }],
  },
  footer: { paddingHorizontal: 28, paddingBottom: 28 },
  primary: {
    backgroundColor: colors.marker,
    borderRadius: layout.radius,
    paddingVertical: 16,
    alignItems: 'center',
  },
  primaryText: { ...font.semibold, fontSize: 16, color: colors.surface },
})
