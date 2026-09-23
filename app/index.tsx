import { useEffect } from 'react'
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { supabase } from '../lib/supabase'
import Auth from '../components/Auth'
import { colors, layout } from '../theme/colors'

// AI Citation
// Description: Boilerplate mobile application login screen
// AI Use: Generated with Claude Code on 2026-09-20, restyled 2026-09-23.

const Login = () => {
  const router = useRouter()

  //User login boilerplate from Supabase
  //Description: creating user login state and email state to manage user authentication
  //Source: https://supabase.com/docs/guides/getting-started/tutorials/with-expo-react-native

  useEffect(() => {
    supabase.auth.getClaims().then(({ data }) => {
      if (data?.claims) {
        router.replace('/home')
      }
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        router.replace('/home')
      }
    })

    return () => listener.subscription.unsubscribe()
  }, [router])

  const handleGuestContinue = () => {
    router.replace({ pathname: '/home', params: { guest: '1' } })
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          <View style={styles.brand}>
            <View style={styles.mark}>
              <Text style={styles.markText}>📍</Text>
            </View>
            <Text style={styles.title}>PinIt</Text>
            <Text style={styles.tagline}>Pin it. Find it.</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardHeading}>Sign in</Text>
            <Text style={styles.cardSub}>Use your UVA email to get started.</Text>

            <Auth />

            <View style={styles.divider}>
              <View style={styles.line} />
              <Text style={styles.dividerText}>or</Text>
              <View style={styles.line} />
            </View>

            <TouchableOpacity style={styles.google} disabled>
              <Text style={styles.googleText}>Continue with Google</Text>
            </TouchableOpacity>
            <Text style={styles.soon}>Google sign in arrives with Sprint 1 auth work.</Text>
          </View>

          <TouchableOpacity onPress={handleGuestContinue} style={styles.guest}>
            <Text style={styles.guestText}>Continue as guest</Text>
          </TouchableOpacity>

          <Text style={styles.footnote}>
            PinIt is limited to the University of Virginia community.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

export default Login

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    paddingHorizontal: 20,
  },
  column: { width: '100%', maxWidth: 420 },
  brand: { alignItems: 'center', marginBottom: 28 },
  mark: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  markText: { fontSize: 32 },
  title: { fontSize: 42, fontWeight: '700', color: colors.navy, letterSpacing: -0.5 },
  tagline: { fontSize: 15, color: colors.muted, marginTop: 6 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: layout.radiusLg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 20,
  },
  cardHeading: { fontSize: 19, fontWeight: '700', color: colors.navy },
  cardSub: { fontSize: 13, color: colors.muted, marginTop: 4 },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 20,
    marginBottom: 16,
  },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { fontSize: 12, color: colors.faint, fontWeight: '600' },
  google: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    backgroundColor: '#FBFCFE',
    opacity: 0.6,
  },
  googleText: { fontSize: 15, fontWeight: '600', color: colors.navy },
  soon: { fontSize: 11, color: colors.faint, textAlign: 'center', marginTop: 8 },
  guest: { alignItems: 'center', marginTop: 20 },
  guestText: {
    fontSize: 14,
    color: colors.muted,
    textDecorationLine: 'underline',
  },
  footnote: {
    fontSize: 12,
    color: colors.faint,
    textAlign: 'center',
    marginTop: 24,
    lineHeight: 18,
  },
})