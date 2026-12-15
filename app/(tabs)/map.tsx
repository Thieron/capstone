import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Animated,
  Easing,
  PanResponder,
  Image,
  Keyboard,
  RefreshControl,
  FlatList,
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
import * as Location from 'expo-location'
import { cameraForPins, SEARCH_RADIUS_M, type Coordinate, type MapPin } from '../../lib/campus'
import { formatRadius } from '../../lib/searchRadius'
import { useToast } from '../../context/ToastContext'
import { searchReports } from '../../lib/search'
import { colors, layout, shadow } from '../../theme/colors'
import { font } from '../../theme/type'
import { tapLight, tapWarning } from '../../lib/haptics'

// The map is the screen, not a card on it. The list of pinned reports rides
// over it in a sheet, which is the pattern the UI kit uses and the reason the
// old boxed map felt disconnected from the list underneath it.

// AI Use: Updated with Claude on 2026-11-20 so each search zone's circle uses
// the radius picked for that report, instead of one fixed radius for all.

// How much of the sheet stays on screen when it is collapsed.
const PEEK = 232

const MapScreen = () => {
  const router = useRouter()
  const { activeReports, refreshReports } = useReports()
  useFocusEffect(useCallback(() => { void refreshReports() }, [refreshReports]))
  const [menuOpen, setMenuOpen] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [activeId, setActiveId] = useState<string>()
  const [nearbyIds, setNearbyIds] = useState<string[]>([])
  const [groupQuery, setGroupQuery] = useState('')
  const [query, setQuery] = useState('')
  // Measured rather than taken from the window, because the header and the
  // tab bar both eat into it.
  const [area, setArea] = useState({ width: 0, height: 0 })
  const areaHeight = area.height
  const [camera, setCamera] = useState<ReturnType<typeof cameraForPins>>()
  const slide = useRef(new Animated.Value(0)).current
  const { showToast } = useToast()
  const [me, setMe] = useState<Coordinate | null>(null)
  const [locating, setLocating] = useState(false)
  // Bumped on every press so a second tap recentres after panning away.
  const [recenterKey, setRecenterKey] = useState(0)

  const locate = async () => {
    if (locating) return
    tapLight()
    setLocating(true)
    try {
      const { status } = await Location.requestForegroundPermissionsAsync()
      if (status !== Location.PermissionStatus.GRANTED) {
        tapWarning()
        showToast('Location permission is off')
        return
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      })
      setCamera(undefined)
      setMe({ latitude: pos.coords.latitude, longitude: pos.coords.longitude })
      setRecenterKey((n) => n + 1)
    } catch {
      tapWarning()
      showToast('Could not get your location')
    } finally {
      setLocating(false)
    }
  }

  const sheetHeight = areaHeight ? Math.max(300, Math.round(areaHeight * 0.72)) : 340
  const hidden = Math.max(0, sheetHeight - PEEK)

  // PanResponder.create runs once, so the handlers would capture the first
  // height and the first settle for the life of the screen. These refs are
  // how they see the current ones.
  const hiddenRef = useRef(0)
  const settleRef = useRef<(open: boolean) => void>(() => { })
  hiddenRef.current = hidden

  // Where the sheet is right now, kept outside React so the drag handlers can
  // read it without re-rendering on every frame.
  const offset = useRef(0)
  const dragStart = useRef(0)
  useEffect(() => {
    const id = slide.addListener(({ value }) => { offset.current = value })
    return () => slide.removeListener(id)
  }, [slide])

  const settle = useCallback((open: boolean) => {
    // A tick as the sheet commits to an end, the way a real sheet detents.
    tapLight()
    setSheetOpen(open)
    Animated.timing(slide, {
      toValue: open ? 0 : hidden,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start()
  }, [hidden, slide])
  settleRef.current = settle

  // Keeps the sheet in step when something other than a drag changes it, such
  // as focusing the search field, or the height changing on rotation.
  useEffect(() => {
    Animated.timing(slide, {
      toValue: sheetOpen ? 0 : hidden,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start()
  }, [sheetOpen, hidden, slide])

  // Drag the handle to move the sheet, rather than only tapping to toggle.
  // A short press with almost no movement still counts as a tap, so the old
  // behaviour survives inside the new one.
  const drag = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dy) > 3,
      onPanResponderGrant: () => {
        // stopAnimation takes a callback with the stopped value, but under the
        // native driver that callback arrives a frame or two later, which can
        // be after the first move. The listener above keeps offset current, so
        // read that instead and let the callback go.
        slide.stopAnimation()
        dragStart.current = offset.current
      },
      onPanResponderMove: (_e, g) => {
        // 0 is fully open and `hidden` is collapsed, so the sheet cannot be
        // dragged past either end.
        const next = Math.min(Math.max(dragStart.current + g.dy, 0), hiddenRef.current)
        slide.setValue(next)
      },
      onPanResponderRelease: (_e, g) => {
        const travelled = Math.abs(g.dy)
        if (travelled < 5) {
          settleRef.current(offset.current > hiddenRef.current / 2)
          return
        }
        // A fast flick wins over where the sheet happens to have landed.
        if (Math.abs(g.vy) > 0.5) {
          settleRef.current(g.vy < 0)
          return
        }
        settleRef.current(offset.current < hiddenRef.current / 2)
      },
    })
  ).current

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
        radius: report.searchRadius,
      }]
      : []
  )

  const activePin = pins.find(pin => pin.id === activeId)
  const groupIds = new Set(nearbyIds)
  const nearby = live.filter(report => groupIds.has(report.id))
  const choosing = !activePin && nearby.length > 0
  const searchValue = choosing ? groupQuery : query
  const updateSearch = choosing ? setGroupQuery : setQuery
  const needle = searchValue.trim()
  const matches = activePin
    ? live.filter(report => report.id === activePin.id)
    : searchReports(choosing ? nearby : live, searchValue)
  const searchLabel = choosing ? 'Search these reports' : 'Search pinned reports'

  const focusPins = (points: Coordinate[]) => {
    setCamera(cameraForPins(points, area.width, areaHeight - PEEK))
    setRecenterKey(n => n + 1)
  }

  const clearSelection = () => {
    Keyboard.dismiss()
    setGroupQuery('')
    setSheetOpen(false)
    setActiveId(undefined)
    setNearbyIds([])
  }

  const pressMarker = (group: MapPin[]) => {
    Keyboard.dismiss()
    tapLight()
    if (group.length === 1 && group[0].id === activePin?.id) {
      router.push(`/item/${group[0].id}`)
      return
    }
    setGroupQuery('')
    if (group.length > 1) setNearbyIds(group.map(pin => pin.id))
    else if (!nearbyIds.includes(group[0].id)) setNearbyIds([])
    if (group.length > 1 || choosing) focusPins(group)
    setActiveId(group.length === 1 ? group[0].id : undefined)
    setSheetOpen(false)
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title="Map"
        subtitle={`${pins.length} ${pins.length === 1 ? 'search zone' : 'search zones'} on Grounds`}
        actions={<HeaderButton icon="menu" label="Open menu" onPress={() => setMenuOpen(true)} />}
      />

      <View
        style={styles.area}
        onLayout={({ nativeEvent: { layout } }) => setArea({ width: layout.width, height: layout.height })}
      >
        <View style={styles.mapViewport}>
          <CampusMap
            pins={pins}
            activePinId={activePin?.id}
            onMarkerPress={pressMarker}
            onBackgroundPress={activePin || choosing ? clearSelection : undefined}
            userLocation={me}
            recenterTo={camera?.center}
            recenterZoom={camera?.zoom}
            recenterKey={recenterKey}
          />
        </View>

        {activePin ? (
          <View style={styles.radiusChip} pointerEvents="none">
            <Text style={styles.radiusChipText}>Search radius {formatRadius(activePin.radius ?? SEARCH_RADIUS_M)}</Text>
          </View>
        ) : null}

        {/* Rides on the lip of the sheet, where the kit puts it. The sheet
            animates from `hidden` down to 0, so subtracting `hidden` gives a
            button that sits still while collapsed and travels up with the
            sheet as it opens, instead of being swallowed by it. */}
        <Animated.View
          style={[
            styles.locate,
            { bottom: PEEK + 14, transform: [{ translateY: Animated.subtract(slide, hidden) }] },
          ]}
        >
          <TouchableOpacity
            style={styles.locateHit}
            onPress={() => void locate()}
            disabled={locating}
            accessibilityRole="button"
            accessibilityLabel="Centre the map on me"
          >
            <Ionicons
              name={locating ? 'ellipsis-horizontal' : 'locate'}
              size={20}
              color={colors.ink}
            />
          </TouchableOpacity>
        </Animated.View>

        <Animated.View
          style={[styles.sheet, { height: sheetHeight, transform: [{ translateY: slide }] }]}
        >
          <View
            style={styles.grabArea}
            {...drag.panHandlers}
            accessibilityRole="adjustable"
            accessibilityLabel={sheetOpen ? 'Collapse the list' : 'Expand the list'}
          >
            <View style={styles.grab} />
          </View>

          {activePin || choosing ? (
            <View style={styles.selectionHeader}>
              <Text style={styles.selectionTitle}>
                {activePin ? 'Selected report' : `${nearby.length} nearby reports`}
              </Text>
              {activePin && nearby.length > 1 && (
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => {
                    setActiveId(undefined)
                    setSheetOpen(true)
                  }}
                  style={styles.backButton}
                >
                  <Text style={styles.backLabel}>Nearby reports</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Clear map selection"
                onPress={clearSelection}
                style={styles.backButton}
              >
                <Text style={styles.backLabel}>Clear</Text>
              </TouchableOpacity>
            </View>
          ) : null}
          {!activePin && <View style={styles.searchRow}>
            <Ionicons name="search" size={16} color={colors.inkSoft} />
            <TextInput
              style={styles.searchInput}
              value={searchValue}
              onChangeText={updateSearch}
              placeholder={searchLabel}
              placeholderTextColor={colors.inkSoft}
              // Typing in a collapsed sheet would hide the results.
              onFocus={() => setSheetOpen(true)}
              returnKeyType="search"
              accessibilityLabel={searchLabel}
            />
            {searchValue ? (
              <TouchableOpacity
                onPress={() => updateSearch('')}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
              >
                <Ionicons name="close-circle" size={16} color={colors.inkSoft} />
              </TouchableOpacity>
            ) : null}
          </View>}

          <Text style={styles.legend}>
            {activePin ? 'The circle shows the notification area.' : choosing
              ? 'Choose a report to see its pin.' : 'Tap a dot to select a report, or a number to see nearby reports.'}
          </Text>

          <FlatList
            key={activePin?.id ?? (choosing ? nearbyIds.join(',') : 'browse')}
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={colors.marker}
                colors={[colors.marker]}
              />
            }
            data={matches}
            keyExtractor={report => report.id}
            ListEmptyComponent={(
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
            )}
            renderItem={({ item: report }) => {
              const unplotted = report.latitude == null
              return (
                <TouchableOpacity
                  activeOpacity={0.7}
                  style={[styles.pinRow, activePin && styles.activeRow]}
                  accessibilityRole="button"
                  accessibilityLabel={`${choosing ? 'Select' : 'Open'} ${report.title}`}
                  onPress={() => {
                    if (choosing) {
                      tapLight()
                      Keyboard.dismiss()
                      if (report.latitude != null && report.longitude != null) {
                        focusPins([{ latitude: report.latitude, longitude: report.longitude }])
                      }
                      setActiveId(report.id)
                      setSheetOpen(false)
                    } else router.push(`/item/${report.id}`)
                  }}
                >
                  {choosing && report.imageUri ? (
                    <Image source={{ uri: report.imageUri }} style={styles.thumbnail} />
                  ) : <Ionicons
                    name={unplotted ? 'help-circle-outline' : 'location'}
                    size={20}
                    color={unplotted ? colors.inkSoft : colors.marker}
                  />}
                  <View style={styles.pinBody}>
                    <Text style={styles.pinRowTitle} numberOfLines={1}>{report.title}</Text>
                    <Text style={styles.pinRowMeta} numberOfLines={1}>
                      {report.building?.trim() || report.location || 'No location given'}
                      {choosing ? '' : unplotted ? ' · no pin dropped' : ` · ${formatRadius(report.searchRadius)} radius`}
                    </Text>
                    {choosing && <Text style={styles.pinRowMeta}>
                      Reported {report.createdAt.toLocaleString(undefined, {
                        month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
                      })}
                    </Text>}
                  </View>
                  {activePin && <Text style={styles.backLabel}>Open report</Text>}
                  <Ionicons name="chevron-forward" size={16} color={colors.inkSoft} />
                </TouchableOpacity>
              )
            }}
          />
        </Animated.View>
      </View>

      <NavDrawer visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </SafeAreaView>
  )
}

export default MapScreen

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.ink },
  mapViewport: { ...StyleSheet.absoluteFill, bottom: PEEK },
  thumbnail: { width: 40, height: 40, borderRadius: 7, backgroundColor: colors.background },
  area: { flex: 1, backgroundColor: colors.background, overflow: 'hidden' },
  // Leaflet's panes sit high on web, so anything floating over the map has to
  // clear them.
  radiusChip: {
    ...shadow.raised,
    position: 'absolute',
    top: 12,
    alignSelf: 'center',
    zIndex: 1000,
    backgroundColor: colors.surface,
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  radiusChipText: { ...font.semibold, fontSize: 12, color: colors.inkMid },
  locate: {
    ...shadow.raised,
    position: 'absolute',
    right: 16,
    zIndex: 1000,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
  },
  locateHit: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
    ...shadow.raised,
    backgroundColor: colors.surface,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: 16,
  },
  grabArea: { alignItems: 'center', paddingTop: 10, paddingBottom: 12, marginBottom: -4 },
  grab: { width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border },
  selectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectionTitle: { flex: 1, ...font.semibold, color: colors.ink, fontSize: 17 },
  backButton: { minWidth: 44, alignItems: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  backLabel: { ...font.semibold, color: colors.markerText, fontSize: 13 },
  activeRow: { backgroundColor: colors.markerSoft },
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
    ...shadow.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    padding: 12,
    marginBottom: 8,
  },
  pinBody: { flex: 1 },
  pinRowTitle: { ...font.semibold, fontSize: 15, color: colors.ink },
  pinRowMeta: { ...font.regular, fontSize: 12, color: colors.inkSoft, marginTop: 2 },
})