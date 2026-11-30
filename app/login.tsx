import { useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import FormField from '../components/FormField'
import ScreenHeader from '../components/ScreenHeader'
import googleSignin from '../lib/googleSignin'
import { sendPasswordReset, signInWithEmail, signInWithGoogle } from '../lib/auth'
import { colors, layout } from '../theme/colors'
import { font } from '../theme/type'

// Signing in. The landing screen's auth listener handles the redirect once a
// session exists, so nothing here navigates on success.
const LogIn = () => {
  const router = useRouter()
  // Opened directly, there is no history to pop, and router.back()
  // warns that GO_BACK was not handled and does nothing.
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.')

  const submit = async () => {
    if (!email.trim() || !password) {
      setError('Enter your email and password.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await signInWithEmail(email, password)
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }

  const google = async () => {
    setBusy(true)
    setError(null)
    try {
      await signInWithGoogle()
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }

  const forgot = async () => {
    if (!email.trim()) {
      setError('Enter your email first, then tap Forgot password.')
      return
    }
    try {
      await sendPasswordReset(email)
      Alert.alert('Check your inbox', 'We sent you a link to reset your password.')
    } catch (e) {
      setError(message(e))
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader title="Log in" onBack={goBack} />

      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        // iOS insets the scroll view by the keyboard's height, so the field
        // being typed in is never underneath it. Android resizes the window
        // instead, which this scroll view already handles, so wrapping all of
        // this in a KeyboardAvoidingView would only fight that.
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag"
      >
        <View style={styles.column}>
          <FormField
            label="EMAIL"
            value={email}
            onChangeText={setEmail}
            placeholder="you@virginia.edu"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            editable={!busy}
          />

          <FormField
            label="PASSWORD"
            value={password}
            onChangeText={setPassword}
            placeholder="Your password"
            secureTextEntry
            autoCapitalize="none"
            autoComplete="current-password"
            editable={!busy}
          />

          <TouchableOpacity onPress={forgot} style={styles.forgot} accessibilityRole="button">
            <Text style={styles.forgotText}>Forgot password?</Text>
          </TouchableOpacity>

          {error ? (
            <Text style={styles.error} accessibilityRole="alert">{error}</Text>
          ) : null}

          <TouchableOpacity
            style={[styles.primary, busy && styles.disabled]}
            onPress={submit}
            disabled={busy}
            accessibilityRole="button"
          >
            {busy ? <ActivityIndicator size="small" color={colors.surface} /> : null}
            <Text style={styles.primaryText}>{busy ? 'Signing in…' : 'Log in'}</Text>
          </TouchableOpacity>

          <View style={styles.dividerRow}>
            <View style={styles.rule} />
            <Text style={styles.dividerText}>OR SIGN IN WITH</Text>
            <View style={styles.rule} />
          </View>

          {Platform.OS === 'web' || googleSignin ? (
            <TouchableOpacity
              style={[styles.google, busy && styles.disabled]}
              onPress={google}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="Continue with Google"
            >
              <Ionicons name="logo-google" size={18} color={colors.ink} />
              <Text style={styles.googleText}>Google</Text>
            </TouchableOpacity>
          ) : (
            <Text style={styles.note}>
              Google sign-in needs a development build, not Expo Go.
            </Text>
          )}

          <View style={styles.swap}>
            <Text style={styles.swapText}>Don&apos;t have an account?</Text>
            <TouchableOpacity onPress={() => router.replace('/signup')} accessibilityRole="button">
              <Text style={styles.swapLink}>Sign up</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

export default LogIn

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.ink },
  body: { flex: 1, backgroundColor: colors.surface },
  scroll: { alignItems: 'center', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 40 },
  column: { width: '100%', maxWidth: layout.maxWidth, gap: 16 },
  forgot: { alignSelf: 'flex-end', marginTop: -4 },
  forgotText: { ...font.semibold, fontSize: 13, color: colors.marker },
  error: { ...font.medium, fontSize: 13, color: colors.alert },
  primary: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.marker,
    borderRadius: layout.radius,
    paddingVertical: 16,
  },
  primaryText: { ...font.semibold, fontSize: 16, color: colors.surface },
  disabled: { opacity: 0.6 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  rule: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { ...font.bold, fontSize: 10, color: colors.inkSoft, letterSpacing: 0.8 },
  google: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    borderRadius: layout.radius,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingVertical: 15,
  },
  googleText: { ...font.semibold, fontSize: 15, color: colors.ink },
  note: { ...font.regular, fontSize: 13, color: colors.inkSoft, textAlign: 'center' },
  swap: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 10 },
  swapText: { ...font.regular, fontSize: 14, color: colors.inkMid },
  swapLink: { ...font.semibold, fontSize: 14, color: colors.marker },
})
