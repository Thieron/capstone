import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { colors } from '../theme/colors'
import { font } from '../theme/type'

const Notifications = () => {
  const router = useRouter()
  // No history after a web refresh or deep link, so default back to home.
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'))

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backRow} onPress={goBack}>
          <Ionicons name="chevron-back" size={18} color="#9AA3BA" />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Notifications</Text>
      </View>

      <View style={styles.body}>
        <Text style={styles.empty}>No notifications yet</Text>
      </View>
    </SafeAreaView>
  )
}

export default Notifications

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.ink },
  header: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 22,
  },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  backText: { ...font.medium, fontSize: 15, color: '#9AA3BA' },
  title: {
    ...font.bold,
    fontSize: 25,
    color: colors.surface,
    marginTop: 10,
  },
  body: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { ...font.semibold, fontSize: 17, color: colors.inkSoft },
})