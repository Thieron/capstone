import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View, type ColorValue } from 'react-native'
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
// Icon and label are both drawn in the icon slot, and the bar's own label
// is switched off.
//
// The tabs implementation gives its label a box the height of the font
// with overflow hidden, which slices the descender off the y in "My
// reports". tabBarLabelStyle, lineHeight, an explicit height and even a
// Text of our own inside tabBarLabel all get clamped the same way. The
// icon slot takes the style it is given, so the pair lives there instead.
const tabItem = (icon: keyof typeof Ionicons.glyphMap, text: string) =>
  ({ color }: { color: ColorValue }) => {
    const tint = (color ?? colors.faint) as string
    return (
      <View style={styles.tabItem}>
        <Ionicons name={icon} color={tint} size={23} />
        <Text style={[styles.tabLabel, { color: tint }]} numberOfLines={1}>{text}</Text>
      </View>
    )
  }

const styles = StyleSheet.create({
  tabItem: { alignItems: 'center', justifyContent: 'flex-start', width: 72, gap: 3 },
  tabLabel: { ...font.semibold, fontSize: 11, lineHeight: 14, textAlign: 'center' },
})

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
        tabBarShowLabel: false,
        // The icon box otherwise takes the whole row and the label's own
        // wrapper collapses to a few pixels with overflow hidden, which is
        // why turning labels on alone just clipped them.
        tabBarIconStyle: { height: 42, width: 72 },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 64 + insets.bottom,
          paddingBottom: insets.bottom + 8,
          paddingTop: 8,
        },

      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Feed',
          // Not "list": that is three stacked lines, same as the menu
          // button in the top right of this very screen, so the two read
          // as the same control. The feed is a grid of tiles anyway.
          tabBarIcon: tabItem('grid', 'Feed'),
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: 'Map',
          tabBarIcon: tabItem('map', 'Map'),
        }}
      />
      <Tabs.Screen
        name="report"
        options={{
          title: 'Report',
          tabBarIcon: tabItem('add-circle', 'Report'),
        }}
      />
      <Tabs.Screen
        name="mine"
        options={{
          title: 'My reports',
          tabBarIcon: tabItem('folder-open', 'My reports'),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: tabItem('person', 'Profile'),
        }}
      />
    </Tabs>
  )
}