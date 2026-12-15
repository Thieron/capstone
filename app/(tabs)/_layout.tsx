import { Ionicons } from '@expo/vector-icons'
import { Tabs } from 'expo-router/js-tabs'
import { colors } from '../../theme/colors'
import { font } from '../../theme/type'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

// Bottom tab shell for the five main PinIt screens.
// Ranks is no longer a tab; it slides over from the XP card on Profile.
// Icon names come from icons.expo.fyi
// Labels are shown. They were hidden on the grounds that five crowd a
// phone width, but the drawer is behind a hamburger and a bare folder
// icon is not something a first-time user can read. They fit at 11px.
// SDK 58 widened tabBarIcon's color to include null and number, which the icon
// components reject. The tab bar always passes the hex we set above, so the
// fallback plus cast is safe.
export default function TabsLayout() {
  // The default bar is 49px, the height for icons alone, so turning labels
  // on inside it just clips them: the label's own wrapper collapses under
  // overflow hidden. 64 is the smallest height that measured clean, and it
  // is more slack than icon plus label arithmetic suggests, because the
  // navigator's own row layout wants room of its own. 52 looked like it
  // should work and halved the label.
  //
  // The height includes the gesture inset rather than replacing it, or the
  // bar sits under the home indicator on a notched phone.
  const insets = useSafeAreaInsets()
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.blue,
        tabBarInactiveTintColor: colors.faint,
        // Labels on. Five bare icons asks someone to guess that a folder
        // means "my reports" and a grid means "the feed", and the only
        // people who can guess are the ones who already know. A naked icon
        // bar looks cleaner in a screenshot and costs a first-time user
        // real time.
        tabBarShowLabel: true,
        // The icon box otherwise takes the whole row and the label's own
        // wrapper collapses to a few pixels with overflow hidden, which is
        // why turning labels on alone just clipped them.
        tabBarIconStyle: { height: 24, marginTop: 1 },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 64 + insets.bottom,
          paddingBottom: insets.bottom + 8,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          // fontWeight alone does nothing here: React Native picks a face
          // by family name, not by weight, which is why the rest of the
          // app goes through these helpers too.
          ...font.semibold,
          fontSize: 11,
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
          title: 'My reports',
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