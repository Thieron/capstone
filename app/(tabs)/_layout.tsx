import { Ionicons } from '@expo/vector-icons'
import { Tabs } from 'expo-router/js-tabs'
import { colors } from '../../theme/colors'

// Bottom tab shell for the five main PinIt screens.
// Ranks is no longer a tab; it slides over from the XP card on Profile.
// Icon names come from icons.expo.fyi
// Labels are hidden because five of them crowd a phone width. The drawer
// behind the hamburger carries the same destinations with names.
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
        tabBarShowLabel: false,
        // Without labels the icon keeps sitting in the space reserved for one,
        // so nudge it down into the middle of the bar.
        tabBarIconStyle: { marginTop: 7 },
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
            // Not "list": that is three stacked lines, same as the menu
          // button in the top right of this very screen, so the two read
          // as the same control. The feed is a grid of tiles anyway.
          <Ionicons name="grid" color={(color ?? colors.faint) as string} size={size} />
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