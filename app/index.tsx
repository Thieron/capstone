import { useEffect } from 'react'
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { supabase } from '../lib/supabase'
import Auth from '../components/Auth'

// AI Citation
// Description: Boilerplate mobile application login screen
// AI Use: Generated with Claude Code on 2026-09-20.
// Prompt: "Create a basic boilerplate home screen for the PinIt mobile app

const Login = () => {
  const router = useRouter()

  //User login boilerplate from Supabase
  //Description: creating user login state and email state to manage user authentication
  //Source: https://supabase.com/docs/guides/getting-started/tutorials/with-expo-react-native?utm_source=youtube&utm_medium=social&utm_term=expo-react-native&utm_content=AE7dKIKMJy4&queryGroups=database-method&database-method=dashboard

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
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>PinIt</Text>
          <Text style={styles.subtitle}>
            Pin it. Find it.
          </Text>
        </View>

        <View style={styles.actions}>
          <Auth />

          <TouchableOpacity onPress={handleGuestContinue}>
            <Text style={styles.secondaryText}>Continue as guest</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  )
}

export default Login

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
  header: {
    marginTop: 24,
  },
  title: {
    fontSize: 40,
    fontWeight: '700',
    color: '#1A1A2E',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: '#5A5A72',
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 16,
  },
  actions: {
    alignItems: 'center',
    marginBottom: 24,
  },
  primaryButton: {
    backgroundColor: '#2F80ED',
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 10,
    width: '100%',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  secondaryText: {
    marginTop: 16,
    color: '#5A5A72',
    fontSize: 14,
    textDecorationLine: 'underline',
  },
})
