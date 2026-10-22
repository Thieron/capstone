import React, { useState } from 'react'
import { Alert, Platform, Text, TextInput, TouchableOpacity, View } from 'react-native'
import googleSignin from '../lib/googleSignin'
import { supabase } from '../lib/supabase'
import { appStyles } from '../styles/styles'

//Auth boilerplate for user login and signup with email and password
//Source: https://supabase.com/docs/guides/getting-started/tutorials/with-expo-react-native?utm_source=youtube&utm_medium=social&utm_term=expo-react-native&utm_content=AE7dKIKMJy4&queryGroups=database-method&database-method=dashboard

export default function Auth() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const styles = appStyles

  async function signInWithEmail() {
    setLoading(true)
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email,
        password: password,
      })

      if (error) Alert.alert(error.message)
    } catch (error) {
      Alert.alert('Sign in failed', error instanceof Error ? error.message : String(error))
    } finally {
      setLoading(false)
    }
  }

  async function signUpWithEmail() {
    setLoading(true)
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email,
        password: password,
      })

      if (error) Alert.alert(error.message)
      else if (!data.session) Alert.alert('Check your inbox', 'Confirm your email to finish signing up.')
    } catch (error) {
      Alert.alert('Sign up failed', error instanceof Error ? error.message : String(error))
    } finally {
      setLoading(false)
    }
  }

  async function signInWithGoogle() {
    setLoading(true)
    try {
      // Web: redirect to Google through Supabase, then back to this page.
      if (Platform.OS === 'web') {
        const { error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: window.location.origin },
        })
        if (error) Alert.alert('Google sign in failed', error.message)
        return
      }

      // Android/iOS: native account picker, then hand the ID token to Supabase.
      // googleSignin is null in Expo Go; the button isn't shown there.
      if (!googleSignin) return
      const { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } = googleSignin
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true })
      const response = await GoogleSignin.signIn()

      // If the user closes the account picker, response.type is 'cancelled'. Do nothing.
      if (!isSuccessResponse(response)) return

      const idToken = response.data.idToken
      if (!idToken) throw new Error('Google did not return an ID token.')

      const { error } = await supabase.auth.signInWithIdToken({
        provider: 'google',
        token: idToken,
      })

      if (error) Alert.alert('Google sign in failed', error.message)
      // On success, your onAuthStateChange listener picks up the new session.
    } catch (error) {
      if (googleSignin?.isErrorWithCode(error)) {
        switch (error.code) {
          case googleSignin.statusCodes.IN_PROGRESS:
            return // a sign-in is already running
          case googleSignin.statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
            Alert.alert('Google Play Services is unavailable or out of date on this device.')
            return
        }
      }
      Alert.alert('Google sign in failed', error instanceof Error ? error.message : String(error))
    } finally {
      setLoading(false)
    }
  }

  return (
    <View style={styles.container}>
      <View style={[styles.verticallySpaced, styles.mt20]}>
        <Text style={styles.label}>Email</Text>
        <TextInput
          onChangeText={(text) => setEmail(text)}
          value={email}
          placeholder="email@address.com"
          autoCapitalize="none"
          style={styles.input}
        />
      </View>
      <View style={styles.verticallySpaced}>
        <Text style={styles.label}>Password</Text>
        <TextInput
          onChangeText={(text) => setPassword(text)}
          value={password}
          secureTextEntry={true}
          placeholder="Password"
          autoCapitalize="none"
          style={styles.input}
        />
      </View>
      <View style={[styles.verticallySpaced, styles.mt20]}>
        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={() => signInWithEmail()}
          disabled={loading}
        >
          <Text style={styles.buttonText}>Sign in</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.verticallySpaced}>
        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={() => signUpWithEmail()}
          disabled={loading}
        >
          <Text style={styles.buttonText}>Sign up</Text>
        </TouchableOpacity>
      </View>

      <Text style={{ textAlign: 'center', marginVertical: 12, opacity: 0.6 }}>or</Text>

      <View style={styles.verticallySpaced}>
        {Platform.OS === 'web' ? (
          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={() => signInWithGoogle()}
            disabled={loading}
          >
            <Text style={styles.buttonText}>Continue with Google</Text>
          </TouchableOpacity>
        ) : googleSignin ? (
          <googleSignin.GoogleSigninButton
            size={googleSignin.GoogleSigninButton.Size.Wide}
            color={googleSignin.GoogleSigninButton.Color.Dark}
            onPress={() => signInWithGoogle()}
            disabled={loading}
            style={{ width: '100%', height: 48 }}
          />
        ) : (
          <Text style={{ textAlign: 'center', opacity: 0.6 }}>
            Google sign-in requires a development build (not available in Expo Go).
          </Text>
        )}
      </View>

    </View>
  )
}