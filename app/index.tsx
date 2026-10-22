import { useEffect } from 'react'
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { supabase } from '../lib/supabase'
import Auth from '../components/Auth'
import { colors, layout } from '../theme/colors'
import { font } from '../theme/type'

// AI Citation
// Description: Boilerplate mobile application login screen
// AI Use: Generated with Claude Code on 2026-09-20, restyled 2026-10-21.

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
              <Ionicons name="location" size={28} color={colors.surface} />
            </View>
            <Text style={styles.title}>PinIt</Text>
            <Text style={styles.tagline}>
              Drop a pin where you lost it. People nearby get notified.
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardHeading}>Sign in</Text>
            <Text style={styles.cardSub}>Use your UVA email to get started.</Text>

            <Auth />
          </View>

          <TouchableOpacity onPress={handleGuestContinue} style={styles.guest}>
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

export default Login

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.ink },
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  column: { width: '100%', maxWidth: 400 },
  brand: { alignItems: 'center', marginBottom: 30 },
  mark: {
    width: 60,
    height: 60,
    borderRadius: 17,
    backgroundColor: colors.marker,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  title: {
    ...font.bold,
    fontSize: 42,
    color: colors.surface,
    letterSpacing: -1.2,
  },
  tagline: {
    ...font.regular,
    fontSize: 15,
    color: '#9AA3BA',
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 21,
    maxWidth: 290,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: layout.radiusLg,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 20,
  },
  cardHeading: { ...font.bold, fontSize: 20, color: colors.ink, letterSpacing: -0.4 },
  cardSub: { ...font.regular, fontSize: 13, color: colors.inkMid, marginTop: 4 },
  guest: { alignItems: 'center', marginTop: 22 },
  guestText: {
    ...font.medium,
    fontSize: 14,
    color: '#9AA3BA',
    textDecorationLine: 'underline',
  },
  footnote: {
    ...font.regular,
    fontSize: 12,
    color: '#6E7893',
    textAlign: 'center',
    marginTop: 24,
    lineHeight: 18,
  },
})