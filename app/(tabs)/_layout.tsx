import { Ionicons } from '@expo/vector-icons'
import FontAwesome from '@expo/vector-icons/FontAwesome'
import { Tabs } from 'expo-router/js-tabs'
import { colors } from '../../theme/colors'

// Bottom tab shell for the six main PinIt screens.
// Icon names come from icons.expo.fyi
// SDK 58 widened tabBarIcon's color to include null and number, which the icon
// components reject. The tab bar always passes the hex we set above, so the
// fallback plus cast is safe.
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.blue,
        tabBarInactiveTintColor: colors.faint,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Feed',
          tabBarIcon: ({ color, size }) => (
            <FontAwesome name="list-alt" color={(color ?? colors.faint) as string} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: 'Map',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="map" color={(color ?? colors.faint) as string} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="report"
        options={{
          title: 'Report',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="add-circle" color={(color ?? colors.faint) as string} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="mine"
        options={{
          title: 'My Reports',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="folder-open" color={(color ?? colors.faint) as string} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="leaderboard"
        options={{
          title: 'Ranks',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="trophy" color={(color ?? colors.faint) as string} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person" color={(color ?? colors.faint) as string} size={size} />
          ),
        }}
      />
    </Tabs>
  )
}