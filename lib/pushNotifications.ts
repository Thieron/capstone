// Source / AI Citation
// Registers this device for push notifications and saves its Expo push token in Supabase
// AI Use: Generated with Claude on 2026-11-16
// Prompt: using the existing notification system which only notifies in app, implement functionality that pushes a notification to the mobile device
import { Platform } from 'react-native'
import Constants from 'expo-constants'
import * as Notifications from 'expo-notifications'
import { supabase } from './supabase'
import { reportError } from './reports'

// Must match the channelId the push_notification() database trigger sends.
const ANDROID_CHANNEL_ID = 'default'

const pushSupported = Platform.OS === 'ios' || Platform.OS === 'android'

// Show pushes as banners even while the app is open (the in-app list updates too).
if (pushSupported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  })
}

async function hasPermission() {
  const isAllowed = (p: Notifications.NotificationPermissionsStatus) =>
    p.granted || p.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
  const existing = await Notifications.getPermissionsAsync()
  if (isAllowed(existing)) return true
  if (!existing.canAskAgain) return false
  return isAllowed(await Notifications.requestPermissionsAsync())
}

// Asks for permission, gets the Expo push token, and links it to the signed-in user.
// Returns the token, or null when push is unavailable (web, simulator, permission denied).
// Never throws, so a push problem can't break sign-in.
export async function registerForPushAsync(): Promise<string | null> {
  if (!pushSupported) return null
  try {
    // Android 13+ won't show the permission prompt until a channel exists.
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
        name: 'Default',
        importance: Notifications.AndroidImportance.HIGH,
      })
    }
    if (!(await hasPermission())) return null

    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId
    if (!projectId) throw new Error('Missing EAS projectId in app.json.')
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId })

    const { error } = await supabase.rpc('register_push_token', {
      p_token: token,
      p_platform: Platform.OS,
    })
    if (error) throw error
    return token
  } catch (error) {
    console.warn('Push registration failed:', reportError(error))
    return null
  }
}

// Stops pushes to this device for the signed-in user. Call before signing out,
// since the database only lets a user remove their own tokens.
export async function unregisterPushAsync(token: string | null) {
  if (!token) return
  try {
    const { error } = await supabase.rpc('unregister_push_token', { p_token: token })
    if (error) throw error
  } catch (error) {
    console.warn('Push unregister failed:', reportError(error))
  }
}
