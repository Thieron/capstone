// Defines the background location task. Must load before anything else so the
// task exists when Android wakes the app with no screens mounted.
import '../lib/backgroundLocation'
import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { Platform, StyleSheet, View } from 'react-native'
import { Stack } from 'expo-router'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import * as SplashScreen from 'expo-splash-screen'
import {
  useFonts,
  IBMPlexSans_400Regular,
  IBMPlexSans_500Medium,
  IBMPlexSans_600SemiBold,
  IBMPlexSans_700Bold,
} from '@expo-google-fonts/ibm-plex-sans'
import { ReportsProvider } from '../context/ReportsContext'
import { FavoritesProvider } from '../context/FavoritesContext'
import { NotificationsProvider } from '../context/NotificationsContext'
import { LocationProvider } from '../context/LocationContext'
import { ToastProvider } from '../context/ToastContext'
import ProgressWatcher from '../components/ProgressWatcher'
import PushResponseHandler from '../components/PushResponseHandler'
import LocationDebugOverlay from '../components/LocationDebugOverlay' // TEMP DEBUG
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
    IBMPlexSans_400Regular,
    IBMPlexSans_500Medium,
    IBMPlexSans_600SemiBold,
    IBMPlexSans_700Bold,
  })

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync().catch(() => {})
  }, [fontsLoaded])

  if (!fontsLoaded) return null

  return (
    // Nothing provided safe area insets before, so useSafeAreaInsets read
    // zeros and every SafeAreaView measured itself. Inside a Modal that
    // measurement starts at zero and corrects a frame later, which is what
    // made the drawer's header jump. Measured once out here, it is stable.
    <SafeAreaProvider>
      {/* Every screen puts a near-black band at the top. Nothing set the
          status bar style before, so it kept the platform default of dark
          icons, which on that band are invisible. It was already wrong on
          the old navy header and only got worse on graphite. Screens that
          need dark icons for a moment, like the report map, push their own
          entry on top of this. */}
      <StatusBar style="light" />
      <ReportsProvider>
        <NotificationsProvider>
          {/* Inside Reports and Notifications: the zone check reads both. */}
          <LocationProvider>
          <ToastProvider>
            {/* Innermost: it reads the signed in user from Reports and reports
                a failed save through Toast, so it sits inside both. */}
            <FavoritesProvider>
              {/* Renders nothing; announces level and trust promotions. */}
              <ProgressWatcher />
              {/* Renders nothing; opens the right screen when a push is tapped. */}
              {Platform.OS !== 'web' && <PushResponseHandler />}
              <Frame>
                <Stack screenOptions={{ headerShown: false }} />
              </Frame>
              {/* TEMP DEBUG: remove once location alerts are confirmed working. */}
              <LocationDebugOverlay />
            </FavoritesProvider>
          </ToastProvider>
          </LocationProvider>
        </NotificationsProvider>
      </ReportsProvider>
    </SafeAreaProvider>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.ink,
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