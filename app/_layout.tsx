import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { Platform, StyleSheet, View } from 'react-native'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import {
  useFonts,
  Archivo_400Regular,
  Archivo_500Medium,
  Archivo_600SemiBold,
  Archivo_700Bold,
} from '@expo-google-fonts/archivo'
import { ReportsProvider } from '../context/ReportsContext'
import { NotificationsProvider } from '../context/NotificationsContext'
import { ToastProvider } from '../context/ToastContext'
import ProgressWatcher from '../components/ProgressWatcher'
import PushResponseHandler from '../components/PushResponseHandler'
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
    Archivo_400Regular,
    Archivo_500Medium,
    Archivo_600SemiBold,
    Archivo_700Bold,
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
          {/* Renders nothing; opens the right screen when a push is tapped. */}
          {Platform.OS !== 'web' && <PushResponseHandler />}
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