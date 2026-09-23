import { Stack } from 'expo-router'
import { ReportsProvider } from '../context/ReportsContext'
import { ToastProvider } from '../context/ToastContext'

export default function RootLayout() {
  return (
    <ReportsProvider>
      <ToastProvider>
        <Stack screenOptions={{ headerShown: false }} />
      </ToastProvider>
    </ReportsProvider>
  )
}