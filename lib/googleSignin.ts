import { Platform } from 'react-native'
import Constants, { ExecutionEnvironment } from 'expo-constants'

type GoogleSigninModule = typeof import('@react-native-google-signin/google-signin')
export const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient

let googleSignin: GoogleSigninModule | null = null

if (Platform.OS !== 'web' && !isExpoGo) {
  googleSignin = require('@react-native-google-signin/google-signin') as GoogleSigninModule
  googleSignin.GoogleSignin.configure({
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  })
}

export default googleSignin
