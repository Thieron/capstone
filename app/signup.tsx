import { useState } from 'react'
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import FormField from '../components/FormField'
import ScreenHeader from '../components/ScreenHeader'
import { UVA_DOMAIN, isUvaEmail, signUpWithEmail } from '../lib/auth'
import { colors, layout } from '../theme/colors'
import { font } from '../theme/type'

const MIN_PASSWORD = 6

// Creating an account with an address. Google is on the log in screen, since
// it both creates and signs in, so duplicating it here would be a third door
// to the same place.
const SignUp = () => {
  const router = useRouter()
  // Opened directly, there is no history to pop, and router.back()
  // warns that GO_BACK was not handled and does nothing.
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'))
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Only complain once there is something to complain about, so the field is
  // not red before it has been filled in.
  const badDomain = email.trim().length > 0 && !isUvaEmail(email)
  const shortPassword = password.length > 0 && password.length < MIN_PASSWORD

  const submit = async () => {
    if (!name.trim()) {
      setError('Add your name so people know who posted.')
      return
    }
    if (!isUvaEmail(email)) {
      setError(`Use your ${UVA_DOMAIN} address.`)
      return
    }
    if (password.length < MIN_PASSWORD) {
      setError(`Passwords need at least ${MIN_PASSWORD} characters.`)
      return
    }

    setBusy(true)
    setError(null)
    try {
      const { needsConfirmation } = await signUpWithEmail(name, email, password)
      // Replace rather than push, so Back cannot land on a filled-in form for
      // an account that already exists.
      router.replace(needsConfirmation ? '/welcome?confirm=1' : '/welcome')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader title="Sign up" onBack={goBack} />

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
            label="NAME"
            value={name}
            onChangeText={setName}
            placeholder="Your name"
            autoCapitalize="words"
            autoComplete="name"
            hint="Shown on your reports and in search requests."
            editable={!busy}
          />

          <FormField
            label="EMAIL"
            value={email}
            onChangeText={setEmail}
            placeholder={`you${UVA_DOMAIN}`}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            hint={`PinIt is for the University, so this has to be a ${UVA_DOMAIN} address.`}
            error={badDomain ? `That is not a ${UVA_DOMAIN} address.` : undefined}
            editable={!busy}
          />

          <FormField
            label="PASSWORD"
            value={password}
            onChangeText={setPassword}
            placeholder="At least 6 characters"
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            error={shortPassword ? `At least ${MIN_PASSWORD} characters.` : undefined}
            editable={!busy}
          />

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
            <Text style={styles.primaryText}>{busy ? 'Creating…' : 'Create account'}</Text>
          </TouchableOpacity>

          <View style={styles.swap}>
            <Text style={styles.swapText}>Already have an account?</Text>
            <TouchableOpacity onPress={() => router.replace('/login')} accessibilityRole="button">
              <Text style={styles.swapLink}>Log in</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

export default SignUp

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.ink },
  body: { flex: 1, backgroundColor: colors.surface },
  scroll: { alignItems: 'center', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 40 },
  column: { width: '100%', maxWidth: layout.maxWidth, gap: 16 },
  error: { ...font.medium, fontSize: 13, color: colors.alert },
  primary: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.marker,
    borderRadius: layout.radius,
    paddingVertical: 16,
    marginTop: 4,
  },
  primaryText: { ...font.semibold, fontSize: 16, color: colors.surface },
  disabled: { opacity: 0.6 },
  swap: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 10 },
  swapText: { ...font.regular, fontSize: 14, color: colors.inkMid },
  swapLink: { ...font.semibold, fontSize: 14, color: colors.marker },
})
