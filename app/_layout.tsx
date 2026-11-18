import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { Platform, StyleSheet, View } from 'react-native'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import {
  useFonts,
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
} from '@expo-google-fonts/poppins'
import { ReportsProvider } from '../context/ReportsContext'
import { NotificationsProvider } from '../context/NotificationsContext'
import { ToastProvider } from '../context/ToastContext'
import ProgressWatcher from '../components/ProgressWatcher'
import { colors } from '../theme/colors'

SplashScreen.preventAutoHideAsync().catch(() => {})

// On web the app is a phone-width column on a dark backdrop, so it reads as a
// product rather than a narrow page floating in a browser window.
function Frame({ children }: { children: ReactNode }) {
  if (Platform.OS !== 'web') return <>{children}</>
  return (
    <View style={styles.backdrop}>
      <View style={styles.device}>{children}</View>
    </View>
  )
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  })

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync().catch(() => {})
  }, [fontsLoaded])

  if (!fontsLoaded) return null

  return (
    <ReportsProvider>
      <NotificationsProvider>
        <ToastProvider>
          {/* Renders nothing; announces level and trust promotions. */}
          <ProgressWatcher />
          <Frame>
            <Stack screenOptions={{ headerShown: false }} />
          </Frame>
        </ToastProvider>
      </NotificationsProvider>
    </ReportsProvider>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: '#0E1324',
    alignItems: 'center',
  },
  device: {
    flex: 1,
    width: '100%',
    maxWidth: 430,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
})