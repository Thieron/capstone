import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Animated,
  Easing,
  LayoutChangeEvent,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect, useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import CampusMap from '../../components/CampusMap'
import NavDrawer from '../../components/NavDrawer'
import ScreenHeader, { HeaderButton } from '../../components/ScreenHeader'
import { useReports } from '../../context/ReportsContext'
import { SEARCH_RADIUS_M, type MapPin } from '../../lib/campus'
import { colors, layout } from '../../theme/colors'
import { font } from '../../theme/type'

// The map is the screen, not a card on it. The list of pinned reports rides
// over it in a sheet, which is the pattern the UI kit uses and the reason the
// old boxed map felt disconnected from the list underneath it.

// How much of the sheet stays on screen when it is collapsed.
const PEEK = 232

const MapScreen = () => {
  const router = useRouter()
  const { activeReports, refreshReports } = useReports()
  useFocusEffect(useCallback(() => { void refreshReports() }, [refreshReports]))
  const [menuOpen, setMenuOpen] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [query, setQuery] = useState('')
  // Measured rather than taken from the window, because the header and the
  // tab bar both eat into it.
  const [areaHeight, setAreaHeight] = useState(0)
  const slide = useRef(new Animated.Value(0)).current

  const sheetHeight = areaHeight ? Math.max(300, Math.round(areaHeight * 0.72)) : 340
  const hidden = Math.max(0, sheetHeight - PEEK)

  useEffect(() => {
    Animated.timing(slide, {
      toValue: sheetOpen ? 0 : hidden,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start()
  }, [sheetOpen, hidden, slide])

  const onRefresh = async () => {
    setRefreshing(true)
    try {
      await refreshReports()
    } finally {
      setRefreshing(false)
    }
  }

  const live = activeReports.filter((r) => r.expiresAt.getTime() > Date.now())

  const pins: MapPin[] = live.flatMap((report) =>
    report.latitude != null && report.longitude != null
      ? [{
        id: report.id,
        title: report.title,
        subtitle: report.location || undefined,
        latitude: report.latitude,
        longitude: report.longitude,
      }]
      : []
  )

  // The app had no search anywhere. The sheet is where someone is already
  // looking for a specific item, so it starts here.
  const needle = query.trim().toLowerCase()
  const matches = needle
    ? live.filter((r) =>
      [r.title, r.location, r.building].some(
        (value) => !!value && value.toLowerCase().includes(needle)
      )
    )
    : live

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title="Map"
        subtitle={`${pins.length} ${pins.length === 1 ? 'search zone' : 'search zones'} on Grounds`}
        actions={<HeaderButton icon="menu" label="Open menu" onPress={() => setMenuOpen(true)} />}
      />

      <View
        style={styles.area}
        onLayout={(e: LayoutChangeEvent) => setAreaHeight(e.nativeEvent.layout.height)}
      >
        <CampusMap pins={pins} onPinPress={(pin) => router.push(`/item/${pin.id}`)} />

        <View style={styles.radiusChip} pointerEvents="none">
          <Text style={styles.radiusChipText}>Search radius {SEARCH_RADIUS_M}m</Text>
        </View>

        <Animated.View
          style={[styles.sheet, { height: sheetHeight, transform: [{ translateY: slide }] }]}
        >
          <TouchableOpacity
            style={styles.grabArea}
            onPress={() => setSheetOpen((open) => !open)}
            accessibilityRole="button"
            accessibilityLabel={sheetOpen ? 'Collapse the list' : 'Expand the list'}
          >
            <View style={styles.grab} />
          </TouchableOpacity>

          <View style={styles.searchRow}>
            <Ionicons name="search" size={16} color={colors.inkSoft} />
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder="Search pinned reports"
              placeholderTextColor={colors.inkSoft}
              // Typing in a collapsed sheet would hide the results.
              onFocus={() => setSheetOpen(true)}
              returnKeyType="search"
              accessibilityLabel="Search pinned reports"
            />
            {query ? (
              <TouchableOpacity
                onPress={() => setQuery('')}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
              >
                <Ionicons name="close-circle" size={16} color={colors.inkSoft} />
              </TouchableOpacity>
            ) : null}
          </View>

          <Text style={styles.legend}>
            The pin is where it was lost. The circle is who gets notified.
          </Text>

          <ScrollView
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={colors.marker}
              />
            }
          >
            {matches.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="map-outline" size={26} color={colors.inkSoft} />
                <Text style={styles.emptyTitle}>
                  {needle ? 'No matches' : 'Nothing to plot'}
                </Text>
                <Text style={styles.emptyText}>
                  {needle
                    ? 'Try a building name or part of the item.'
                    : 'Active reports with a dropped pin appear here.'}
                </Text>
              </View>
            ) : (
              matches.map((report) => {
                const unplotted = report.latitude == null
                return (
                  <TouchableOpacity
                    key={report.id}
                    activeOpacity={0.7}
                    style={styles.pinRow}
                    onPress={() => router.push(`/item/${report.id}`)}
                  >
                    <Ionicons
                      name={unplotted ? 'help-circle-outline' : 'location'}
                      size={20}
                      color={unplotted ? colors.inkSoft : colors.marker}
                    />
                    <View style={styles.pinBody}>
                      <Text style={styles.pinRowTitle} numberOfLines={1}>{report.title}</Text>
                      <Text style={styles.pinRowMeta} numberOfLines={1}>
                        {report.building?.trim() || report.location || 'No location given'}
                        {unplotted ? ' · no pin dropped' : ''}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={colors.inkSoft} />
                  </TouchableOpacity>
                )
              })
            )}
          </ScrollView>
        </Animated.View>
      </View>

      <NavDrawer visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </SafeAreaView>
  )
}

export default MapScreen

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.ink },
  area: { flex: 1, backgroundColor: colors.background, overflow: 'hidden' },
  // Leaflet's panes sit high on web, so anything floating over the map has to
  // clear them.
  radiusChip: {
    position: 'absolute',
    top: 12,
    alignSelf: 'center',
    zIndex: 1000,
    backgroundColor: colors.surface,
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: colors.border,
  },
  radiusChipText: { ...font.semibold, fontSize: 12, color: colors.inkMid },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
    backgroundColor: colors.surface,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderTopWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
  },
  grabArea: { alignItems: 'center', paddingVertical: 10 },
  grab: { width: 38, height: 4, borderRadius: 2, backgroundColor: colors.border },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.background,
    borderRadius: layout.radius,
    paddingHorizontal: 12,
    minHeight: 42,
  },
  searchInput: {
    ...font.regular,
    flex: 1,
    // 16px stops mobile Safari zooming into the field on the web build.
    fontSize: 16,
    color: colors.ink,
    paddingVertical: 9,
  },
  legend: {
    ...font.regular,
    fontSize: 12,
    color: colors.inkSoft,
    marginTop: 9,
    marginBottom: 4,
  },
  list: { paddingTop: 6, paddingBottom: 24 },
  emptyCard: {
    backgroundColor: colors.background,
    borderRadius: layout.radiusLg,
    paddingVertical: 28,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  emptyTitle: { ...font.semibold, fontSize: 15, color: colors.ink, marginTop: 10 },
  emptyText: {
    ...font.regular,
    fontSize: 13,
    color: colors.inkMid,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 19,
  },
  pinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    marginBottom: 8,
  },
  pinBody: { flex: 1 },
  pinRowTitle: { ...font.semibold, fontSize: 15, color: colors.ink },
  pinRowMeta: { ...font.regular, fontSize: 12, color: colors.inkSoft, marginTop: 2 },
})
