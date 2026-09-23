import { Platform } from 'react-native'
import * as Haptics from 'expo-haptics'

const enabled = Platform.OS !== 'web'

export const tapSuccess = () => {
  if (!enabled) return
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
}

export const tapWarning = () => {
  if (!enabled) return
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {})
}

export const tapLight = () => {
  if (!enabled) return
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
}