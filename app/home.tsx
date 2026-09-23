import { useState } from 'react'
import { Alert, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { GoogleSignin } from '@react-native-google-signin/google-signin'
import { supabase } from '../lib/supabase'

const Home = () => {
  const router = useRouter()
  const { guest } = useLocalSearchParams<{ guest?: string }>()
  const isGuest = guest === '1'
  const [loading, setLoading] = useState(false)

  async function handleLogOut() {
    setLoading(true)
    try {
      // Clear the native Google session so the account picker shows next time.
      // Skipped on web and for guests; ignore errors if they never used Google.
      if (Platform.OS !== 'web') {
        await GoogleSignin.signOut().catch(() => { })
      }

      const { error } = await supabase.auth.signOut()
      if (error) {
        Alert.alert('Log out failed', error.message)
        return
      }

      router.replace('/')
    } finally {
      setLoading(false)
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>Home Page</Text>

        {isGuest ? (
          <TouchableOpacity style={styles.button} onPress={() => router.replace('/')}>
            <Text style={styles.buttonText}>Sign in</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleLogOut}
            disabled={loading}
          >
            <Text style={styles.buttonText}>{loading ? 'Logging out…' : 'Log out'}</Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  )
}

export default Home

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingVertical: 48,
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1A1A2E',
  },
  button: {
    backgroundColor: '#2F80ED',
    paddingVertical: 14,
    borderRadius: 10,
    width: '100%',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
})