import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ComponentRef,
  type ReactNode,
} from 'react'
import {
  ActivityIndicator,
  Image,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect, useRouter, useScrollToTop } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import * as ImagePicker from 'expo-image-picker'
import CampusMap from '../../components/CampusMap'
import { useReports } from '../../context/ReportsContext'
import type { Coordinate } from '../../lib/campus'
import { reportError } from '../../lib/reports'
import { useToast } from '../../context/ToastContext'
import { tapLight, tapSuccess, tapWarning } from '../../lib/haptics'
import { colors, layout } from '../../theme/colors'
import { font } from '../../theme/type'
import { knownBuildings, suggestBuildings } from '../../lib/hotspots'
import NavDrawer from '../../components/NavDrawer'
import ScreenHeader, { HeaderButton, useHeaderScroll } from '../../components/ScreenHeader'
import { useFriends } from '../../lib/friends'
import Slider from '../../components/Slider'
import { SEARCH_RADIUS, formatRadius } from '../../lib/searchRadius'

// AI Citation
// Description: Lost item report creation screen
// AI Use: Generated with Claude on 2026-09-21, updated 2026-09-23 to write
// into the shared reports context and confirm posting with a toast.
// Updated with Claude on 2026-10-20 to add a tap-to-place map pin and
// optional building, floor, and room fields. Restyled 2026-10-21.
// Redesigned with Claude on 2026-11-14 for a cleaner layout: light header,
// map first, a "General area" / "Exact spot" location switch, item details,
// photo last, inline field errors, and a sticky Post button.
// Updated with Claude on 2026-11-14 to add an "Everyone / Friends only"
// visibility choice (enforced by row-level security on lost_reports).
// Updated with Claude on 2026-11-20 to add a search radius slider under the
// map (50-200 m, saved per report; replaces the fixed radius in Settings).
// Updated with Claude on 2026-11-20 so "Who can see this?" has three options:
// Everyone, Request to Join (owner approves helpers), and Friends Only.

type IconName = ComponentProps<typeof Ionicons>['name']

const RADIUS = 12

// The user describes the spot one of two ways: a free-text area, or building/floor/room.
const LOCATION_MODES = [
  { key: 'area', label: 'General area', icon: 'location-outline' },
  { key: 'exact', label: 'Exact spot', icon: 'business-outline' },
] as const satisfies readonly { key: string; label: string; icon: IconName }[]

type LocationMode = (typeof LOCATION_MODES)[number]['key']

// Who can see the search, and whether joining it needs the owner's approval.
// 'request' is the search that used to be called Everyone: public, and the
// owner approves each helper. 'friends' is enforced server-side by row-level
// security and also needs approval, as before. 'public' (the new Everyone)
// is the only one where people who join are approved automatically
// (requires_approval on lost_reports).
const VISIBILITY_OPTIONS = [
  {
    key: 'public',
    label: 'Everyone',
    icon: 'globe-outline',
    detail: 'Anyone can see it and join right away.',
  },
  {
    key: 'request',
    label: 'Request to Join',
    icon: 'hand-left-outline',
    detail: 'Anyone can see it. You approve who joins.',
  },
  {
    key: 'friends',
    label: 'Friends Only',
    icon: 'people-outline',
    detail: 'Only your friends can see it. You approve who joins.',
  },
] as const satisfies readonly { key: string; label: string; icon: IconName; detail: string }[]

type Visibility = (typeof VISIBILITY_OPTIONS)[number]['key']

type SegmentOption<T extends string> = { key: T; label: string; icon: IconName }

type ChoiceOption<T extends string> = SegmentOption<T> & { detail: string }

type ChoiceListProps<T extends string> = {
  options: readonly ChoiceOption<T>[]
  value: T
  onChange: (key: T) => void
  disabled?: boolean
}

// Stacked version of the pill switch for choices that need a line of
// explanation each. Three labels like "Request to Join" do not fit side by
// side on a phone. Same grey track and white raised selection as Segmented.
const ChoiceList = <T extends string>({ options, value, onChange, disabled }: ChoiceListProps<T>) => (
  <View style={styles.choiceList} accessibilityRole="radiogroup">
    {options.map((option) => {
      const active = value === option.key
      return (
        <TouchableOpacity
          key={option.key}
          style={[styles.choice, active && styles.choiceActive]}
          disabled={disabled}
          onPress={() => onChange(option.key)}
          accessibilityRole="radio"
          accessibilityState={{ checked: active, disabled: !!disabled }}
          accessibilityHint={option.detail}
        >
          <Ionicons name={option.icon} size={18} color={active ? colors.marker : colors.inkMid} />
          <View style={styles.choiceBody}>
            <Text style={[styles.choiceLabel, active && styles.choiceLabelActive]}>{option.label}</Text>
            <Text style={styles.choiceDetail}>{option.detail}</Text>
          </View>
          <Ionicons
            name={active ? 'radio-button-on' : 'radio-button-off'}
            size={20}
            color={active ? colors.marker : colors.inkSoft}
          />
        </TouchableOpacity>
      )
    })}
  </View>
)

type SegmentedProps<T extends string> = {
  options: readonly SegmentOption<T>[]
  value: T
  onChange: (key: T) => void
  disabled?: boolean
}

// Two-option pill switch, used for the location style.
const Segmented = <T extends string>({ options, value, onChange, disabled }: SegmentedProps<T>) => (
  <View style={styles.segmented} accessibilityRole="tablist">
    {options.map((option) => {
      const active = value === option.key
      return (
        <TouchableOpacity
          key={option.key}
          style={[styles.segment, active && styles.segmentActive]}
          disabled={disabled}
          onPress={() => onChange(option.key)}
          accessibilityRole="tab"
          accessibilityState={{ selected: active }}
        >
          <Ionicons name={option.icon} size={16} color={active ? colors.ink : colors.inkMid} />
          <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
            {option.label}
          </Text>
        </TouchableOpacity>
      )
    })}
  </View>
)

type FieldProps = {
  label: string
  optional?: boolean
  // Persistent guidance. A placeholder disappears the moment someone types,
  // which is exactly when they still need to know what a good answer is.
  hint?: string
  error?: string
  style?: StyleProp<ViewStyle>
  children: ReactNode
}

// Label row (with an "Optional" tag) above one input, then a hint or, once
// something is wrong, the error in its place.
const Field = ({ label, optional, hint, error, style, children }: FieldProps) => (
  <View style={[styles.field, style]}>
    <View style={styles.labelRow}>
      <Text style={styles.label}>{label}</Text>
      {optional ? <Text style={styles.optional}>Optional</Text> : null}
    </View>
    {children}
    {error ? (
      <View style={styles.fieldErrorRow}>
        <Ionicons name="alert-circle" size={14} color={colors.alert} />
        <Text style={styles.fieldError}>{error}</Text>
      </View>
    ) : hint ? (
      <Text style={styles.fieldHint}>{hint}</Text>
    ) : null}
  </View>
)

type InputProps = TextInputProps & {
  icon?: IconName
  invalid?: boolean
}

// Filled input: soft gray at rest, outlined in ink while focused, alert when invalid.
const Input = ({ icon, invalid, multiline, style, onFocus, onBlur, ...rest }: InputProps) => {
  const [focused, setFocused] = useState(false)

  return (
    <View
      style={[
        styles.inputWrap,
        multiline && styles.inputWrapMultiline,
        focused && styles.inputFocused,
        invalid && styles.inputInvalid,
      ]}
    >
      {icon ? (
        <Ionicons
          name={icon}
          size={18}
          color={focused ? colors.ink : colors.inkSoft}
          style={styles.inputIcon}
        />
      ) : null}
      <TextInput
        {...rest}
        multiline={multiline}
        placeholderTextColor={colors.inkSoft}
        style={[styles.input, multiline && styles.inputMultiline, style]}
        onFocus={(e) => {
          setFocused(true)
          onFocus?.(e)
        }}
        onBlur={(e) => {
          setFocused(false)
          onBlur?.(e)
        }}
      />
    </View>
  )
}

const ReportScreen = () => {
  const router = useRouter()
  const { addReport, reports, userId } = useReports()
  const { showToast } = useToast()
  // ComponentRef reads the ref type off ScrollView's props, so this works whether
  // the installed React Native types ScrollView as a class or a function component.
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
  // Reuses the ref the form already keeps for jumping to an invalid field.
  useScrollToTop(scrollRef)
  // Y offset of the "What did you lose?" section, so validation can scroll to it.
  const detailsY = useRef(0)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [location, setLocation] = useState('')
  const [pin, setPin] = useState<Coordinate | null>(null)
  const [locationMode, setLocationMode] = useState<LocationMode>('area')
  const [building, setBuilding] = useState('')
  const [floor, setFloor] = useState('')
  const [room, setRoom] = useState('')
  const [imageUri, setImageUri] = useState<string | null>(null)
  const [imageBase64, setImageBase64] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [attempted, setAttempted] = useState(false)
  const { scrolled, scrollProps } = useHeaderScroll()
  // Request to Join is the default, matching how every search worked before.
  const [visibility, setVisibility] = useState<Visibility>('request')
  const [radius, setRadius] = useState<number>(SEARCH_RADIUS.default)
  const {
    friends,
    loaded: friendsLoaded,
    refresh: refreshFriends,
  } = useFriends(userId, { includeCode: false })
  // Recomputed only when the reports list changes, not on every keystroke.
  const buildings = useMemo(() => knownBuildings(reports), [reports])
  const suggestions = suggestBuildings(buildings, building)
  const submitting = useRef(false)
  const [error, setError] = useState('')

  // The header is white, so this tab needs dark status bar icons.
  // The entry is popped on blur, which restores whatever the other tabs use.
  // Pattern: https://reactnative.dev/docs/statusbar#pushstackentry
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'web') return undefined
      const entry = StatusBar.pushStackEntry({ barStyle: 'dark-content', animated: true })
      return () => StatusBar.popStackEntry(entry)
    }, []),
  )

  // Friends may have been added on the Profile tab since this one was last open.
  useFocusEffect(
    useCallback(() => {
      void refreshFriends()
    }, [refreshFriends]),
  )

  const titleMissing = attempted && !title.trim()
  const descriptionMissing = attempted && !description.trim()

  const friendCount = friends.length
  const friendsOnlyWithNoFriends = visibility === 'friends' && friendsLoaded && friendCount === 0
  // Each option explains itself in the list, so the hint underneath is only
  // for Friends Only, where the friend count changes what it means.
  const visibilityHint =
    visibility !== 'friends'
      ? null
      : friendsOnlyWithNoFriends
        ? "You haven't added any friends yet, so nobody else would see this."
        : friendsLoaded
          ? `Only you and your ${friendCount} ${friendCount === 1 ? 'friend' : 'friends'} can see this search.`
          : 'Only you and your friends can see this search.'

  // Image selection follows the Expo SDK 57 ImagePicker API
  // Source: https://docs.expo.dev/versions/v57.0.0/sdk/imagepicker/
  const options = (): ImagePicker.ImagePickerOptions => ({
    mediaTypes: ['images'],
    allowsEditing: true,
    quality: 0.7,
    base64: true,
  })

  const keep = (result: ImagePicker.ImagePickerResult) => {
    if (result.canceled) return
    setImageUri(result.assets[0].uri)
    setImageBase64(result.assets[0].base64 ?? null)
    setError('')
  }

  const pickImage = async () => {
    keep(await ImagePicker.launchImageLibraryAsync(options()))
  }

  // Most lost items are photographed on the spot, so the camera matters more
  // than the library here. Its permission is separate from the library's and
  // is only asked for the first time this is pressed.
  const takePhoto = async () => {
    const { granted, canAskAgain } = await ImagePicker.requestCameraPermissionsAsync()
    if (!granted) {
      tapWarning()
      showToast(
        canAskAgain
          ? 'Camera access is needed to take a photo'
          : 'Turn on camera access for PinIt in Settings'
      )
      return
    }
    tapLight()
    keep(await ImagePicker.launchCameraAsync(options()))
  }

  const removePhoto = () => {
    setImageUri(null)
    setImageBase64(null)
  }

  const resetForm = () => {
    setTitle('')
    setDescription('')
    setLocation('')
    setPin(null)
    setLocationMode('area')
    setBuilding('')
    setFloor('')
    setRoom('')
    setImageUri(null)
    setImageBase64(null)
    setVisibility('request')
    setRadius(SEARCH_RADIUS.default)
    setAttempted(false)
    setError('')
  }

  const submitReport = async () => {
    if (submitting.current) return
    if (!title.trim() || !description.trim()) {
      // Flag the required fields inline and bring them into view.
      tapWarning()
      setAttempted(true)
      setError('')
      scrollRef.current?.scrollTo({ y: Math.max(0, detailsY.current - 8), animated: true })
      return
    }
    if (friendsOnlyWithNoFriends) {
      tapWarning()
      setError('Add a friend first, or switch to Everyone.')
      return
    }

    // Only the location style the user picked is sent. An exact spot also fills
    // `location`, so screens that only display that field still show something.
    const exact = locationMode === 'exact'
    const exactSummary = [
      building.trim(),
      floor.trim() && `Floor ${floor.trim()}`,
      room.trim() && `Room ${room.trim()}`,
    ]
      .filter(Boolean)
      .join(', ')

    submitting.current = true
    setSaving(true)
    setError('')
    try {
      await addReport({
        title: title.trim(),
        description: description.trim(),
        location: exact ? exactSummary : location.trim(),
        latitude: pin?.latitude ?? null,
        longitude: pin?.longitude ?? null,
        building: exact ? building.trim() : '',
        floor: exact ? floor.trim() : '',
        room: exact ? room.trim() : '',
        imageUri,
        imageBase64,
        // Request to Join is a public search that needs approval to join, the
        // way public searches always worked. Only the new Everyone skips it.
        visibility: visibility === 'friends' ? 'friends' : 'public',
        requiresApproval: visibility !== 'public',
        searchRadius: radius,
      })

      tapSuccess()
      showToast('Report posted')
      resetForm()
      router.push('/home')
    } catch (error) {
      setError(reportError(error))
    } finally {
      submitting.current = false
      setSaving(false)
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title="Report a lost item"
        scrolled={scrolled}
        actions={<HeaderButton icon="menu" label="Open menu" onPress={() => setMenuOpen(true)} />}
      />

      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag"
        {...scrollProps}
      >
        <View style={styles.column}>
          {/* 1. Where: map, then a general area OR an exact spot */}
          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle} accessibilityRole="header">
                Where did you lose it?
              </Text>
              <Text style={styles.sectionSub}>
                {visibility === 'friends' ? 'Only friends' : 'People'} within{' '}
                {formatRadius(radius)} of your pin get notified.
              </Text>
            </View>

            <View style={styles.mapCard} pointerEvents={saving ? 'none' : 'auto'}>
              <View style={styles.map}>
                <CampusMap
                  pins={[]}
                  selected={pin}
                  // The circle around the dropped pin grows and shrinks with the slider.
                  radiusMeters={radius}
                  onMapPress={(coord) => { tapLight(); setPin(coord) }}
                />
              </View>
              <View style={styles.mapFooter}>
                <Ionicons
                  name={pin ? 'pin' : 'pin-outline'}
                  size={16}
                  color={pin ? colors.marker : colors.inkSoft}
                />
                <Text style={styles.mapHint}>
                  {pin ? 'Pin placed. Tap the map to move it.' : 'Tap the map to drop a pin.'}
                </Text>
                {pin ? (
                  <TouchableOpacity
                    onPress={() => setPin(null)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="Clear pin"
                  >
                    <Text style={styles.link}>Clear</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>

            <View style={styles.radiusBlock}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Search radius</Text>
                <Text style={styles.radiusValue}>{formatRadius(radius)}</Text>
              </View>
              <Slider
                value={radius}
                min={SEARCH_RADIUS.min}
                max={SEARCH_RADIUS.max}
                step={SEARCH_RADIUS.step}
                onChange={setRadius}
                formatValue={formatRadius}
                accessibilityLabel="Search radius"
                disabled={saving}
              />
              <View style={styles.radiusScale}>
                <Text style={styles.radiusScaleText}>Closer · {formatRadius(SEARCH_RADIUS.min)}</Text>
                <Text style={styles.radiusScaleText}>{formatRadius(SEARCH_RADIUS.max)} · Wider</Text>
              </View>
            </View>

            <Segmented
              options={LOCATION_MODES}
              value={locationMode}
              onChange={setLocationMode}
              disabled={saving}
            />

            {locationMode === 'area' ? (
              <Field
                label="Describe the area"
                hint="A landmark beats an address. People search on foot."
              >
                <Input
                  icon="location-outline"
                  editable={!saving}
                  placeholder="Outside Clark Library, near the steps"
                  value={location}
                  onChangeText={setLocation}
                  accessibilityLabel="General area"
                />
              </Field>
            ) : (
              <>
                <Field label="Building" optional>
                  <Input
                    icon="business-outline"
                    editable={!saving}
                    placeholder="Rice Hall"
                    value={building}
                    onChangeText={setBuilding}
                    maxLength={100}
                    accessibilityLabel="Building"
                  />
                </Field>
                {suggestions.length > 0 ? (
                  <View style={styles.suggestRow}>
                    {suggestions.map((name) => (
                      <TouchableOpacity
                        key={name}
                        style={styles.suggestChip}
                        onPress={() => setBuilding(name)}
                        accessibilityRole="button"
                        accessibilityLabel={`Use ${name}`}
                      >
                        <Ionicons name="business-outline" size={13} color={colors.marker} />
                        <Text style={styles.suggestText}>{name}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : null}

                <View style={styles.inlineRow}>
                  <Field label="Floor" style={styles.inlineField}>
                    <Input
                      editable={!saving}
                      placeholder="2"
                      value={floor}
                      onChangeText={setFloor}
                      maxLength={20}
                      accessibilityLabel="Floor"
                    />
                  </Field>
                  <Field label="Room" style={styles.inlineField}>
                    <Input
                      editable={!saving}
                      placeholder="120"
                      value={room}
                      onChangeText={setRoom}
                      maxLength={20}
                      accessibilityLabel="Room"
                    />
                  </Field>
                </View>
              </>
            )}
          </View>

          <View style={styles.divider} />

          {/* 2. What: name, description, then the photo last */}
          <View
            style={styles.section}
            onLayout={(e) => {
              detailsY.current = e.nativeEvent.layout.y
            }}
          >
            <Text style={styles.sectionTitle} accessibilityRole="header">
              What did you lose?
            </Text>

            <Field
              label="Item name"
              hint="What someone would call it if they picked it up."
              error={titleMissing ? 'Give the item a name' : undefined}
            >
              <Input
                editable={!saving}
                placeholder="Black AirPods case"
                value={title}
                onChangeText={setTitle}
                invalid={titleMissing}
                accessibilityLabel="Item name"
              />
            </Field>

            <Field
              label="Description"
              hint="Colour, brand, stickers, scratches. Details only the owner would know make it yours."
              error={descriptionMissing ? 'Add a few details so people can recognize it' : undefined}
            >
              <Input
                editable={!saving}
                placeholder="Color, brand, stickers, anything distinctive"
                value={description}
                onChangeText={setDescription}
                multiline
                invalid={descriptionMissing}
                accessibilityLabel="Description"
              />
            </Field>

            <Field label="Photo" optional>
              <View style={styles.photoRow}>
                <View>
                  <TouchableOpacity
                    style={styles.photoTile}
                    disabled={saving}
                    onPress={() => void takePhoto()}
                    accessibilityRole="button"
                    accessibilityLabel={imageUri ? 'Replace with a new photo' : 'Take a photo'}
                  >
                    {imageUri ? (
                      <Image source={{ uri: imageUri }} style={styles.photoImage} resizeMode="cover" />
                    ) : (
                      <Ionicons name="camera-outline" size={26} color={colors.marker} />
                    )}
                  </TouchableOpacity>
                  {imageUri ? (
                    <TouchableOpacity
                      style={styles.photoRemove}
                      disabled={saving}
                      onPress={removePhoto}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel="Remove photo"
                    >
                      <Ionicons name="close" size={14} color={colors.surface} />
                    </TouchableOpacity>
                  ) : null}
                </View>
                {/* Two routes, not one. Tapping a vague "Add a photo" used to
                    open the library, which is the wrong default for something
                    you are standing in front of. */}
                <View style={styles.photoText}>
                  <TouchableOpacity
                    style={styles.photoChoice}
                    disabled={saving}
                    onPress={() => void takePhoto()}
                    accessibilityRole="button"
                    accessibilityLabel="Take a photo"
                  >
                    <Ionicons name="camera" size={17} color={colors.marker} />
                    <Text style={styles.photoChoiceText}>Take photo</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.photoChoice}
                    disabled={saving}
                    onPress={() => { tapLight(); void pickImage() }}
                    accessibilityRole="button"
                    accessibilityLabel="Choose a photo from your library"
                  >
                    <Ionicons name="images-outline" size={17} color={colors.marker} />
                    <Text style={styles.photoChoiceText}>Upload</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </Field>
          </View>

          {/* 3. Who can see it (signed-in users only; guests have no friends list) */}
          {userId ? (
            <>
              <View style={styles.divider} />
              <View style={styles.section}>
                <Text style={styles.sectionTitle} accessibilityRole="header">
                  Who can see this?
                </Text>
                <ChoiceList
                  options={VISIBILITY_OPTIONS}
                  value={visibility}
                  onChange={(next) => {
                    setVisibility(next)
                    setError('')
                  }}
                  disabled={saving}
                />
                {visibilityHint ? (
                  <View style={styles.visibilityHint}>
                    <Ionicons
                      name={friendsOnlyWithNoFriends ? 'alert-circle-outline' : 'information-circle-outline'}
                      size={16}
                      color={friendsOnlyWithNoFriends ? colors.marker : colors.inkSoft}
                    />
                    <Text style={styles.visibilityHintText}>{visibilityHint}</Text>
                  </View>
                ) : null}
                {friendsOnlyWithNoFriends ? (
                  <TouchableOpacity
                    style={styles.addFriendsLink}
                    onPress={() => router.push('/profile')}
                    accessibilityRole="link"
                  >
                    <Ionicons name="person-add-outline" size={15} color={colors.marker} />
                    <Text style={styles.link}>Add friends on your Profile</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </>
          ) : null}

          <Text style={styles.note}>
            Reports stay active for 24 hours. Extend or close yours from My Reports.
          </Text>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.footerInner}>
          {error ? (
            <View style={styles.errorRow}>
              <Ionicons name="alert-circle" size={16} color={colors.alert} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}
          <TouchableOpacity
            style={[styles.button, saving && styles.buttonDisabled]}
            disabled={saving}
            onPress={submitReport}
            accessibilityRole="button"
            accessibilityState={{ busy: saving, disabled: saving }}
          >
            {saving ? <ActivityIndicator size="small" color={colors.surface} /> : null}
            <Text style={styles.buttonText}>{saving ? 'Posting…' : 'Post report'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <NavDrawer visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </SafeAreaView>
  )
}

export default ReportScreen

const styles = StyleSheet.create({
  // Body stays white so the filled inputs keep their contrast against it.
  // Only the inset above the header is navy.
  safeArea: { flex: 1, backgroundColor: colors.ink },


  // Scroll body
  scroll: { flex: 1, backgroundColor: colors.surface },
  scrollContent: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 32,
  },
  column: { width: '100%', maxWidth: layout.maxWidth },
  section: { gap: 18 },
  sectionHead: { gap: 4 },
  sectionTitle: {
    ...font.bold,
    fontSize: 19,
    color: colors.ink,
    letterSpacing: -0.3,
  },
  sectionSub: { ...font.regular, fontSize: 14, color: colors.inkMid },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: 28,
  },

  // Fields
  field: { gap: 8 },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  label: { ...font.semibold, fontSize: 14, color: colors.ink },
  optional: { ...font.regular, fontSize: 13, color: colors.inkSoft },
  fieldErrorRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  fieldError: { ...font.medium, fontSize: 13, color: colors.alert },
  fieldHint: { ...font.regular, fontSize: 12, color: colors.inkSoft, lineHeight: 17 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    paddingHorizontal: 14,
    borderRadius: RADIUS,
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: colors.background,
  },
  inputWrapMultiline: { alignItems: 'flex-start', paddingVertical: 12 },
  inputFocused: { borderColor: colors.ink, backgroundColor: colors.surface },
  inputInvalid: { borderColor: colors.alert },
  inputIcon: { marginRight: 10 },
  input: {
    ...font.regular,
    flex: 1,
    // 16px keeps mobile Safari from zooming into the field on the web build.
    fontSize: 16,
    color: colors.ink,
    paddingVertical: 13,
    // The wrapper draws the focus ring, so drop the browser's own outline.
    outlineWidth: 0,
  },
  inputMultiline: { minHeight: 96, paddingVertical: 0, textAlignVertical: 'top' },

  // Map
  // No shadow on this one. shadow.card carries an elevation, and an elevated
  // view that clips its children stops touches reaching the native map
  // underneath, which killed dragging and dropping a pin. A hairline gives
  // the card its edge back and cannot interfere with the map's gestures.
  mapCard: {
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  map: { height: 240 },
  mapFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  mapHint: { ...font.medium, flex: 1, fontSize: 13, color: colors.inkMid },
  link: { ...font.semibold, fontSize: 14, color: colors.marker },

  // General area / Exact spot switch
  segmented: {
    flexDirection: 'row',
    padding: 4,
    gap: 4,
    borderRadius: RADIUS,
    backgroundColor: colors.background,
  },
  segment: {
    flex: 1,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 9,
  },
  segmentActive: {
    backgroundColor: colors.surface,
    boxShadow: '0 1px 3px rgba(17, 24, 39, 0.12)',
  },
  segmentText: { ...font.medium, fontSize: 14, color: colors.inkMid },
  segmentTextActive: { ...font.semibold, color: colors.ink },

  // Search radius
  radiusBlock: { gap: 2 },
  radiusValue: { ...font.semibold, fontSize: 14, color: colors.marker },
  radiusScale: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -4 },
  radiusScaleText: { ...font.regular, fontSize: 12, color: colors.inkSoft },

  // Who can see this: stacked choices
  choiceList: {
    padding: 4,
    gap: 4,
    borderRadius: RADIUS,
    backgroundColor: colors.background,
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 9,
  },
  choiceActive: {
    backgroundColor: colors.surface,
    boxShadow: '0 1px 3px rgba(17, 24, 39, 0.12)',
  },
  choiceBody: { flex: 1, gap: 2 },
  choiceLabel: { ...font.medium, fontSize: 15, color: colors.inkMid },
  choiceLabelActive: { ...font.semibold, color: colors.ink },
  choiceDetail: { ...font.regular, fontSize: 12, lineHeight: 16, color: colors.inkSoft },

  // Visibility
  visibilityHint: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: -6 },
  visibilityHintText: { ...font.regular, flex: 1, fontSize: 13, lineHeight: 18, color: colors.inkMid },
  addFriendsLink: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -8 },

  // Building suggestions and floor/room
  inlineRow: { flexDirection: 'row', gap: 12 },
  inlineField: { flex: 1 },
  suggestRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: -8 },
  suggestChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.markerSoft,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  suggestText: { ...font.semibold, fontSize: 13, color: colors.marker },

  // Photo
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  photoTile: {
    width: 76,
    height: 76,
    borderRadius: 14,
    backgroundColor: colors.markerSoft,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photoImage: { width: '100%', height: '100%' },
  photoRemove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.ink,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoText: { flex: 1, gap: 8 },
  photoChoice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.markerSoft,
    borderRadius: 9,
    paddingVertical: 11,
    paddingHorizontal: 13,
  },
  photoChoiceText: { ...font.semibold, fontSize: 14, color: colors.marker },
  photoTitle: { ...font.semibold, fontSize: 15, color: colors.ink },
  photoSub: { ...font.regular, fontSize: 13, color: colors.inkMid },

  note: {
    ...font.regular,
    fontSize: 13,
    color: colors.inkSoft,
    textAlign: 'center',
    lineHeight: 19,
    marginTop: 28,
  },

  // Sticky footer
  footer: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  footerInner: { width: '100%', maxWidth: layout.maxWidth, gap: 10 },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  errorText: { ...font.medium, flex: 1, fontSize: 13, color: colors.alert },
  button: {
    height: 52,
    borderRadius: RADIUS,
    backgroundColor: colors.marker,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { ...font.semibold, fontSize: 16, color: colors.surface },
})