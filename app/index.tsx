import { useEffect } from 'react'
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { supabase } from '../lib/supabase'
import { colors, layout } from '../theme/colors'
import { font } from '../theme/type'

// Landing screen. It only chooses between the two ways in; the forms live on
// their own routes so neither has to share a card with the other.
const Landing = () => {
  const router = useRouter()

  useEffect(() => {
    // Any session is a session. The domain rule belongs to the sign-up form,
    // not to sessions arriving here, or a Google login would be bounced.
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace('/home')
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) router.replace('/home')
    })

    return () => listener.subscription.unsubscribe()
  }, [router])

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          <View style={styles.brand}>
            {/* The real app icon, not a stand-in. Showing the same mark
                here as on the home screen is the point, so someone who
                installs it recognises what they opened. */}
            <Image source={require('../assets/icon.png')} style={styles.mark} />
            <Text style={styles.title}>PinIt</Text>
            <Text style={styles.tagline}>
              Drop a pin where you lost it. People nearby get notified.
            </Text>
          </View>

          <TouchableOpacity
            style={styles.primary}
            onPress={() => router.push('/login')}
            accessibilityRole="button"
          >
            <Text style={styles.primaryText}>Log in</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondary}
            onPress={() => router.push('/signup')}
            accessibilityRole="button"
          >
            <Text style={styles.secondaryText}>Sign up</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.replace({ pathname: '/home', params: { guest: '1' } })}
            style={styles.guest}
            accessibilityRole="button"
          >
            <Text style={styles.guestText}>Browse without signing in</Text>
          </TouchableOpacity>

          <Text style={styles.footnote}>
            PinIt is limited to the University of Virginia community.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

export default Landing

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.ink },
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
  },
  column: { width: '100%', maxWidth: 400 },
  brand: { alignItems: 'center', marginBottom: 40 },
  // Sized and rounded like an installed icon. The artwork carries its own
  // stone background, which is what makes it legible on the navy.
  mark: {
    width: 76,
    height: 76,
    borderRadius: 18,
    marginBottom: 18,
  },
  title: { ...font.bold, fontSize: 42, color: colors.surface, letterSpacing: -1.2 },
  tagline: {
    ...font.regular,
    fontSize: 15,
    color: colors.headerMuted,
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 21,
    maxWidth: 290,
  },
  primary: {
    backgroundColor: colors.marker,
    borderRadius: layout.radius,
    paddingVertical: 16,
    alignItems: 'center',
  },
  primaryText: { ...font.semibold, fontSize: 16, color: colors.surface },
  secondary: {
    borderRadius: layout.radius,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.28)',
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 12,
  },
  secondaryText: { ...font.semibold, fontSize: 16, color: colors.surface },
  guest: { alignItems: 'center', marginTop: 24 },
  guestText: {
    ...font.medium,
    fontSize: 14,
    color: colors.headerMuted,
    textDecorationLine: 'underline',
  },
  footnote: {
    ...font.regular,
    fontSize: 12,
    color: colors.inkMid,
    textAlign: 'center',
    marginTop: 26,
    lineHeight: 18,
  },
})
