import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { supabase } from '../lib/supabase'

const Home = () => {
  const router = useRouter()

  // Sign out follows the same Supabase auth flow used in index.tsx, which
  // listens for auth state and redirects unauthenticated users to '/'
  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.replace('/')
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.wrapper}>
        <View style={styles.column}>
          <View style={styles.topRow}>
            <TouchableOpacity onPress={handleSignOut}>
              <Text style={styles.signOut}>Sign Out</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.brand}>
            <Text style={styles.title}>PinIt</Text>
            <Text style={styles.subtitle}>Pin it. Find it.</Text>
          </View>

          <TouchableOpacity style={styles.primary} onPress={() => router.push('/report')}>
            <Text style={styles.primaryText}>Report a Lost Item</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.secondary} onPress={() => router.push('/report')}>
            <Text style={styles.secondaryText}>Browse active reports</Text>
          </TouchableOpacity>

          <Text style={styles.footnote}>
            Lost something on Grounds? Post it and people nearby get pinged.
          </Text>
        </View>
      </View>
    </SafeAreaView>
  )
}

export default Home

const NAVY = '#1A1A2E'
const BLUE = '#2F80ED'
const MUTED = '#6B7280'

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F4F6FA',
  },
  wrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  column: {
    width: '100%',
    maxWidth: 400,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 8,
  },
  signOut: {
    color: '#C0392B',
    fontSize: 14,
    fontWeight: '500',
  },
  brand: {
    alignItems: 'center',
    marginBottom: 40,
  },
  mark: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#E6EEFC',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  markText: {
    fontSize: 34,
  },
  title: {
    fontSize: 46,
    fontWeight: '700',
    color: NAVY,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 16,
    color: MUTED,
    marginTop: 8,
  },
  primary: {
    backgroundColor: BLUE,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: BLUE,
    shadowOpacity: 0.28,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
  primaryText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  secondary: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#E3E6ED',
  },
  secondaryText: {
    color: NAVY,
    fontSize: 16,
    fontWeight: '600',
  },
  footnote: {
    fontSize: 13,
    color: '#9AA0AE',
    textAlign: 'center',
    marginTop: 28,
    lineHeight: 19,
  },
})
