import {
  useCallback,
  useEffect,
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
import { DESCRIPTION_MAX, TITLE_MAX, reportError } from '../../lib/reports'
import { useToast } from '../../context/ToastContext'
import { tapLight, tapSuccess, tapWarning } from '../../lib/haptics'
import {
  formatReward,
  parseReward,
  REWARD_MAX_LABEL,
} from '../../lib/reward'
import { colors, layout, shadow } from '../../theme/colors'
import { font } from '../../theme/type'
import { knownBuildings, suggestBuildings } from '../../lib/hotspots'
import NavDrawer from '../../components/NavDrawer'
import ScreenHeader, { HeaderButton, useHeaderScroll } from '../../components/ScreenHeader'
import { useFriends } from '../../lib/friends'
import Slider from '../../components/Slider'
import { SEARCH_RADIUS, formatRadius } from '../../lib/searchRadius'
import { UVA_CENTER } from '../../lib/campus'
import { clearDraft, loadDraft, saveDraft, worthSaving } from '../../lib/reportDraft'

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
// Lost or found. The two sides of a lost and found, and the thing that
// decides what the rest of the form asks for.
const KINDS = [
  { key: 'lost', label: 'I lost something', icon: 'help-buoy-outline' },
  { key: 'found', label: 'I found something', icon: 'hand-left-outline' },
] as const satisfies readonly { key: string; label: string; icon: IconName }[]

type Kind = (typeof KINDS)[number]['key']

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

type ReviewRowProps = {
  label: string
  value: string
  onEdit: () => void
  last?: boolean
}

// One line of the review step. Edit jumps straight back to the step that
// owns the field, so correcting something is one tap rather than a walk
// backwards through the form.
const ReviewRow = ({ label, value, onEdit, last }: ReviewRowProps) => (
  <View style={[styles.reviewRow, last && styles.reviewRowLast]}>
    <View style={styles.reviewBody}>
      <Text style={styles.reviewLabel}>{label}</Text>
      <Text style={styles.reviewValue} numberOfLines={2}>{value}</Text>
    </View>
    <TouchableOpacity
      onPress={onEdit}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={`Edit ${label.toLowerCase()}`}
    >
      <Text style={styles.reviewEdit}>Edit</Text>
    </TouchableOpacity>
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
  prefix?: string
  icon?: IconName
  invalid?: boolean
}

// Filled input: soft gray at rest, outlined in ink while focused, alert when invalid.
const Input = ({ icon, prefix, invalid, multiline, style, onFocus, onBlur, ...rest }: InputProps) => {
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
      {prefix && <Text aria-hidden style={styles.inputPrefix}>{prefix}</Text>}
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
  // Kept as the typed text, not a number, so a half-finished amount is
  // never silently rounded while someone is still typing it.
  const [reward, setReward] = useState('')
  const updateReward = (amount: string) => setReward(amount.replace(/^\s*\$\s*/, ''))
  const [location, setLocation] = useState('')
  const [pin, setPin] = useState<Coordinate | null>(null)
  const [locationMode, setLocationMode] = useState<LocationMode>('area')
  const [kind, setKind] = useState<Kind>('lost')
  const [heldAt, setHeldAt] = useState('')
  const [building, setBuilding] = useState('')
  const [floor, setFloor] = useState('')
  const [room, setRoom] = useState('')
  const [imageUri, setImageUri] = useState<string | null>(null)
  const [imageBase64, setImageBase64] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [attempted, setAttempted] = useState(false)
  const [step, setStep] = useState(0)
  const [restored, setRestored] = useState(false)
  // Bumped to pan the map back. A counter, so pressing it twice still works
  // after panning away again.
  const [recenterKey, setRecenterKey] = useState(0)
  // Nothing is written back until the first read has finished, so an empty
  // form on mount cannot overwrite a draft before it has been restored.
  const draftReady = useRef(false)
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

  // Headings double as the step names, so the two can never disagree.
  const found = kind === 'found'
  // Approval always applies to a found item. Letting anyone claim a found
  // wallet without the finder agreeing would be the wrong default, so the
  // middle option is dropped rather than offered and ignored.
  const visibilityOptions = found
    ? VISIBILITY_OPTIONS.filter((o) => o.key !== 'request').map((o) =>
      o.key === 'public'
        ? { ...o, detail: 'Anyone can see it and say it is theirs. You approve.' }
        : { ...o, detail: 'Only your friends can see it.' })
    : VISIBILITY_OPTIONS
  const STEPS = [
    { title: found ? 'Where did you find it?' : 'Where did you lose it?', short: 'Where' },
    { title: found ? 'What did you find?' : 'What did you lose?', short: 'What' },
    { title: 'Review and post', short: 'Review' },
  ]
  const lastStep = STEPS.length - 1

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
    setKind('lost')
    setHeldAt('')
    setReward('')
    setAttempted(false)
    setError('')
  }

  useEffect(() => {
    let active = true
    loadDraft().then((draft) => {
      if (!active) {
        draftReady.current = true
        return
      }
      if (draft) {
        setStep(draft.step)
        setTitle(draft.title)
        setDescription(draft.description)
        setLocation(draft.location)
        setBuilding(draft.building)
        setFloor(draft.floor)
        setRoom(draft.room)
        setLocationMode(draft.locationMode as LocationMode)
        setKind((draft.kind as Kind) ?? 'lost')
        setHeldAt(draft.heldAt ?? '')
        updateReward(draft.reward ?? '')
        setRadius(draft.radius)
        setVisibility(draft.visibility as Visibility)
        if (draft.latitude != null && draft.longitude != null) {
          setPin({ latitude: draft.latitude, longitude: draft.longitude })
        }
        setRestored(true)
      }
      draftReady.current = true
    })
    return () => { active = false }
  }, [])

  // Saved on every change rather than on leaving, because a backgrounded app
  // does not reliably get a chance to run anything on the way out.
  useEffect(() => {
    if (!draftReady.current) return
    const draft = {
      step,
      kind,
      heldAt,
      title,
      description,
      reward,
      location,
      building,
      floor,
      room,
      locationMode,
      latitude: pin?.latitude ?? null,
      longitude: pin?.longitude ?? null,
      radius,
      visibility,
    }
    if (worthSaving(draft)) void saveDraft(draft)
  }, [step, title, description, reward, location, building, floor, room, locationMode, pin, radius, visibility])

  const discardDraft = () => {
    tapLight()
    void clearDraft()
    resetForm()
    setStep(0)
    setRestored(false)
  }

  // Reads the form back in plain words. Anything the person left blank says
  // so rather than showing an empty row, because a silent gap on a review
  // step looks like the field was lost.
  const placeSummary = () => {
    const parts = locationMode === 'exact'
      ? [building.trim(), floor.trim() && `Floor ${floor.trim()}`, room.trim() && `Room ${room.trim()}`]
      : [location.trim()]
    const written = parts.filter(Boolean).join(', ')
    if (written && pin) return `${written}, pin dropped`
    if (written) return written
    if (pin) return 'Pin dropped on the map'
    return 'Not given'
  }

  // Where used to be optional, which let a report through with no pin and
  // no words. That report cannot do the one thing this app is for: the
  // radius alert needs coordinates, the map tab plots coordinates, and
  // without either the posting is just a line in a list.
  //
  // So step one asks for both, and they do different jobs. The pin is what
  // the software uses. The description is what a person uses, because a
  // 150 m circle is most of a block and "near the steps" is what actually
  // finds a thing.
  const missingPlace = () => {
    if (!pin) return 'pin'
    if (locationMode === 'area' && !location.trim()) return 'area'
    if (locationMode === 'exact' && !building.trim()) return 'building'
    return null
  }

  const stepBlocked = () =>
    (step === 0 && (!!missingPlace() || (found && !heldAt.trim()))) ||
    (step === 1 && (!title.trim() || !description.trim() || !!parseReward(reward).error))

  const goNext = () => {
    if (stepBlocked()) {
      tapWarning()
      setAttempted(true)
      setError('')
      return
    }
    tapLight()
    setAttempted(false)
    setError('')
    setStep((n) => Math.min(n + 1, lastStep))
    scrollRef.current?.scrollTo({ y: 0, animated: false })
  }

  const goBack = () => {
    tapLight()
    setError('')
    setStep((n) => Math.max(n - 1, 0))
    scrollRef.current?.scrollTo({ y: 0, animated: false })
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
        // A found item is always approved by the finder.
        requiresApproval: found ? true : visibility !== 'public',
        searchRadius: radius,
        // Lost reports only. parseReward returns null for an empty field,
        // which is the normal case.
        rewardCents: found ? null : parseReward(reward).cents,
        kind,
        // Only meaningful for a found item, and the database rejects a found
        // report without it.
        returnLocation: found ? heldAt.trim() : undefined,
      })

      tapSuccess()
      showToast('Report posted')
      void clearDraft()
      setRestored(false)
      setStep(0)
      resetForm()
      router.push('/home')
    } catch (error) {
      setError(reportError(error))
    } finally {
      submitting.current = false
      setSaving(false)
    }
  }

  // Posting needs an account, and the database says so on the insert. Until
  // now nothing said so earlier, so a signed-out visitor could drop a pin,
  // write a description, choose who can see it, and only find out on the
  // final tap. Three steps of work thrown away is not a thing to learn at
  // the end.
  if (!userId) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader
          title="Report an item"
          actions={<HeaderButton icon="menu" label="Open menu" onPress={() => setMenuOpen(true)} />}
        />
        <View style={styles.signInWall}>
          <Ionicons name="lock-closed-outline" size={26} color={colors.inkSoft} />
          <Text style={styles.signInTitle}>Log in to post a report</Text>
          <Text style={styles.signInText}>
            Posting needs an account so people can reach you about your item.
            You can keep browsing without one.
          </Text>
          <TouchableOpacity
            style={styles.signInButton}
            onPress={() => router.replace('/')}
            accessibilityRole="button"
          >
            <Text style={styles.signInButtonText}>Log in or sign up</Text>
          </TouchableOpacity>
        </View>
        <NavDrawer visible={menuOpen} onClose={() => setMenuOpen(false)} />
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title={STEPS[step].title}
        subtitle={`Step ${step + 1} of ${STEPS.length}`}
        scrolled={scrolled}
        onBack={step > 0 ? goBack : undefined}
        actions={<HeaderButton icon="menu" label="Open menu" onPress={() => setMenuOpen(true)} />}
      />

      {/* Not in the kit, which just shows Next. A three step form needs to
          say how far along you are, so this is one segment per step. */}
      <View style={styles.progress}>
        {STEPS.map((s, i) => (
          <View
            key={s.short}
            style={[styles.progressSegment, i <= step && styles.progressSegmentOn]}
          />
        ))}
      </View>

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
          {/* Restoring silently looks like a bug when someone expected a
              blank form, so it says so and offers a way to start over. */}
          {restored ? (
            <View style={styles.draftBar}>
              <Ionicons name="document-text-outline" size={16} color={colors.marker} />
              <Text style={styles.draftText}>
                Picked up where you left off. Your photo needs adding again.
              </Text>
              <TouchableOpacity
                onPress={discardDraft}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Discard this draft and start over"
              >
                <Text style={styles.link}>Discard</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {/* Step 1. Where: map, then a general area OR an exact spot */}
          {step === 0 ? (
          <View style={styles.section}>
            <View style={styles.kindRow}>
              {KINDS.map((option) => {
                const on = kind === option.key
                return (
                  <TouchableOpacity
                    key={option.key}
                    style={[styles.kindChip, on && styles.kindChipOn]}
                    disabled={saving}
                    onPress={() => {
                      tapLight()
                      setKind(option.key)
                      if (option.key === 'found' && visibility === 'request') setVisibility('public')
                      setError('')
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                  >
                    <Ionicons
                      name={option.icon}
                      size={17}
                      color={on ? colors.surface : colors.inkMid}
                    />
                    <Text style={[styles.kindText, on && styles.kindTextOn]} numberOfLines={1}>
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                )
              })}
            </View>

            {/* Edge to edge, the way the kit does it. Dropping a pin on a
                240px card wedged inside 20px of padding was the fiddliest
                thing in the form. The negative margin cancels the scroll
                view's own padding so the map can reach both edges. */}
            <View style={styles.mapWrap} pointerEvents={saving ? 'none' : 'auto'}>
              <CampusMap
                pins={[]}
                selected={pin}
                // The circle around the dropped pin grows and shrinks with the slider.
                radiusMeters={radius}
                onMapPress={(coord) => { tapLight(); setPin(coord) }}
                // Back to the pin if there is one, otherwise back to Grounds.
                recenterTo={pin ?? UVA_CENTER}
                recenterZoom={pin ? 17 : 16}
                recenterKey={recenterKey}
              />

              {/* Panning away from Grounds left no way back except pinching.
                  Same circular control the Map tab uses. */}
              <TouchableOpacity
                style={styles.mapRecenter}
                onPress={() => { tapLight(); setRecenterKey((n) => n + 1) }}
                accessibilityRole="button"
                accessibilityLabel={pin ? 'Centre the map on your pin' : 'Centre the map on Grounds'}
              >
                <Ionicons name={pin ? 'locate' : 'school-outline'} size={19} color={colors.ink} />
              </TouchableOpacity>

              {/* Floats on the map rather than sitting under it, so the map
                  keeps its full height. */}
              <View style={styles.mapHintPill} pointerEvents="box-none">
                <Ionicons
                  name={pin ? 'pin' : 'pin-outline'}
                  size={15}
                  color={pin ? colors.marker : attempted ? colors.alert : colors.inkSoft}
                />
                {/* The pill is the only place a missing pin can be called
                    out. A line under the map would sit a screen away from
                    the thing it is complaining about. */}
                <Text
                  style={[styles.mapHint, !pin && attempted && styles.mapHintError]}
                  numberOfLines={1}
                >
                  {pin
                    ? 'Pin placed. Tap to move it.'
                    : attempted
                      ? 'Drop a pin so people nearby get alerted'
                      : 'Tap the map to drop a pin.'}
                </Text>
                {pin ? (
                  <TouchableOpacity
                    onPress={() => { tapLight(); setPin(null) }}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel="Clear pin"
                  >
                    <Text style={styles.link}>Clear</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>

            <View style={styles.sectionHead}>
              <Text style={styles.sectionSub}>
                {found
                  ? 'Drop a pin where you found it. Whoever lost it will recognize the spot.'
                  : `${visibility === 'friends' ? 'Only friends' : 'People'} within ${formatRadius(radius)} of your pin get notified.`}
              </Text>
            </View>

            {/* The one field a found item adds. The database requires it too,
                because a report that is ready for pickup has to say where. */}
            {found ? (
              <Field
                label="Where is it now?"
                hint="A desk, an office, or with you. People need to know where to go."
              >
                <Input
                  icon="cube-outline"
                  editable={!saving}
                  placeholder="Newcomb Hall information desk"
                  value={heldAt}
                  maxLength={200}
                  onChangeText={(text) => { setHeldAt(text); setError('') }}
                  invalid={attempted && !heldAt.trim()}
                  accessibilityLabel="Where the item is now"
                />
                {attempted && !heldAt.trim() ? (
                  <Text style={styles.fieldError}>Say where someone can collect it</Text>
                ) : null}
              </Field>
            ) : null}

            {/* A found item has nobody to notify within a radius, because
                nobody needs to go looking for it. */}
            {found ? null : (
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
            )}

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
                  maxLength={200}
                  onChangeText={(text) => { setLocation(text); setError('') }}
                  invalid={attempted && !location.trim()}
                  accessibilityLabel="General area"
                />
                {attempted && !location.trim() ? (
                  <Text style={styles.fieldError}>
                    Say roughly where. A pin alone covers most of a block.
                  </Text>
                ) : null}
              </Field>
            ) : (
              <>
                <Field label="Building">
                  <Input
                    icon="business-outline"
                    editable={!saving}
                    placeholder="Rice Hall"
                    value={building}
                    onChangeText={(text) => { setBuilding(text); setError('') }}
                    invalid={attempted && !building.trim()}
                    maxLength={100}
                    accessibilityLabel="Building"
                  />
                  {attempted && !building.trim() ? (
                    <Text style={styles.fieldError}>Name the building</Text>
                  ) : null}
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
          ) : null}

          {/* Step 2. What: name, description, then the photo last */}
          {step === 1 ? (
          <View
            style={styles.section}
            onLayout={(e) => {
              detailsY.current = e.nativeEvent.layout.y
            }}
          >
            <Field
              label="Item name"
              hint="What someone would call it if they picked it up."
              error={titleMissing ? 'Give the item a name' : undefined}
            >
              <Input
                editable={!saving}
                placeholder="Black AirPods case"
                value={title}
                maxLength={TITLE_MAX}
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
                maxLength={DESCRIPTION_MAX}
                onChangeText={setDescription}
                multiline
                invalid={descriptionMissing}
                accessibilityLabel="Description"
              />
            </Field>

            {/* A found item is already in someone's hands, so there is
                nothing to offer a reward for. The database refuses one too. */}
            {found ? null : (
              <Field
                label="Reward"
                hint={`Optional. What you would pay to get it back, up to ${REWARD_MAX_LABEL}. PinIt only shows the amount, it does not handle the money.`}
                error={parseReward(reward).error ?? undefined}
              >
                <Input
                  editable={!saving}
                  prefix="$"
                  placeholder="25"
                  value={reward}
                  onChangeText={updateReward}
                  keyboardType="decimal-pad"
                  invalid={!!parseReward(reward).error}
                  accessibilityLabel="Reward amount in dollars"
                />
              </Field>
            )}

            <Field label="Photo" optional>
              {/* One surface, not three. The box is the photo slot: empty it
                  invites a shot, filled it is the preview. Tapping it takes a
                  photo, because the usual case is standing in front of the
                  thing. Uploading an older picture is the quieter case, so it
                  is a text link rather than a third orange block. */}
              <TouchableOpacity
                style={[styles.photoSlot, imageUri && styles.photoSlotFilled]}
                disabled={saving}
                onPress={() => void takePhoto()}
                accessibilityRole="button"
                accessibilityLabel={imageUri ? 'Replace with a new photo' : 'Take a photo'}
              >
                {imageUri ? (
                  <Image source={{ uri: imageUri }} style={styles.photoImage} resizeMode="cover" />
                ) : (
                  <>
                    <View style={styles.photoBadge}>
                      <Ionicons name="camera" size={22} color={colors.marker} />
                    </View>
                    <Text style={styles.photoTitle}>Take a photo</Text>
                    <Text style={styles.photoSub}>Helps people recognize it</Text>
                  </>
                )}
              </TouchableOpacity>

              {imageUri ? (
                <TouchableOpacity
                  style={styles.photoRemove}
                  disabled={saving}
                  onPress={() => { tapLight(); removePhoto() }}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Remove photo"
                >
                  <Ionicons name="close" size={15} color={colors.surface} />
                </TouchableOpacity>
              ) : null}

              <TouchableOpacity
                style={styles.photoLink}
                disabled={saving}
                onPress={() => { tapLight(); void pickImage() }}
                accessibilityRole="button"
                accessibilityLabel="Choose a photo from your library"
              >
                <Ionicons name="images-outline" size={15} color={colors.marker} />
                <Text style={styles.link}>
                  {imageUri ? 'Choose a different one' : 'or upload from your library'}
                </Text>
              </TouchableOpacity>
            </Field>
          </View>
          ) : null}

          {step === 2 ? (
            <View style={styles.review}>
              <ReviewRow
                label={found ? 'Found item' : 'Lost item'}
                value={title.trim() || 'Not given'}
                onEdit={() => setStep(1)}
              />
              <ReviewRow
                label="Description"
                value={description.trim() || 'Not given'}
                onEdit={() => setStep(1)}
              />
              <ReviewRow
                label="Photo"
                value={imageUri ? 'Added' : 'None'}
                onEdit={() => setStep(1)}
              />
              {found ? null : (
                <ReviewRow
                  label="Reward"
                  value={formatReward(parseReward(reward).cents) ?? 'None'}
                  onEdit={() => setStep(1)}
                />
              )}
              <ReviewRow
                label="Where"
                value={placeSummary()}
                onEdit={() => setStep(0)}
              />
              {found ? (
                <ReviewRow
                  label="Where it is now"
                  value={heldAt.trim() || 'Not given'}
                  onEdit={() => setStep(0)}
                  last
                />
              ) : (
                <ReviewRow
                  label="Notify within"
                  value={formatRadius(radius)}
                  onEdit={() => setStep(0)}
                  last
                />
              )}
            </View>
          ) : null}

          {/* Step 3. Who can see it (signed-in users only; guests have no
              friends list, so they only get the summary above) */}
          {step === 2 && userId ? (
            <>
              <View style={styles.section}>
                <Text style={styles.sectionTitle} accessibilityRole="header">
                  Who can see this?
                </Text>
                <ChoiceList
                  options={visibilityOptions}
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

          {step === 2 ? (
            <Text style={styles.note}>
              {found
                ? 'Found items stay up until someone claims them. Close yours from My Reports.'
                : 'Reports stay active for 24 hours. Extend or close yours from My Reports.'}
            </Text>
          ) : null}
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
            onPress={step === lastStep ? submitReport : goNext}
            accessibilityRole="button"
            accessibilityState={{ busy: saving, disabled: saving }}
          >
            {saving ? <ActivityIndicator size="small" color={colors.surface} /> : null}
            <Text style={styles.buttonText}>
              {step === lastStep ? (saving ? 'Posting…' : 'Post report') : 'Next'}
            </Text>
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


  // One segment per step, sitting on the navy so it reads as part of the
  // header rather than as content.
  progress: {
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 16,
    paddingBottom: 10,
    backgroundColor: colors.ink,
  },
  progressSegment: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  progressSegmentOn: { backgroundColor: colors.marker },

  // Review step
  review: {
    ...shadow.card,
    backgroundColor: colors.surface,
    borderRadius: layout.radiusLg,
    paddingHorizontal: 14,
    marginBottom: 20,
  },
  reviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  reviewRowLast: { borderBottomWidth: 0 },
  reviewBody: { flex: 1, gap: 2 },
  reviewLabel: { ...font.medium, fontSize: 11, color: colors.inkSoft, letterSpacing: 0.4 },
  reviewValue: { ...font.semibold, fontSize: 14, color: colors.ink, lineHeight: 19 },
  reviewEdit: { ...font.semibold, fontSize: 13, color: colors.marker },

  draftBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: colors.markerSoft,
    borderRadius: layout.radius,
    paddingHorizontal: 13,
    paddingVertical: 11,
    marginBottom: 16,
  },
  draftText: { ...font.medium, flex: 1, fontSize: 13, color: colors.ink, lineHeight: 18 },

  // Lost or found. Filled when chosen rather than outlined, because this is
  // the one decision on the page that changes every field under it.
  kindRow: { flexDirection: 'row', gap: 9, marginBottom: 16 },
  kindChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: RADIUS,
    backgroundColor: colors.background,
  },
  kindChipOn: { backgroundColor: colors.ink },
  kindText: { ...font.semibold, fontSize: 13, color: colors.inkMid },
  kindTextOn: { color: colors.surface },

  // Photo
  photoSlot: {
    height: 150,
    borderRadius: 14,
    backgroundColor: colors.markerSoft,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    overflow: 'hidden',
  },
  // Taller once there is something to look at, and no tint behind the image.
  photoSlotFilled: { height: 200, backgroundColor: colors.background, gap: 0 },
  photoImage: { width: '100%', height: '100%' },
  photoBadge: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  photoTitle: { ...font.semibold, fontSize: 15, color: colors.ink },
  photoSub: { ...font.regular, fontSize: 13, color: colors.inkMid },
  photoRemove: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(35, 45, 75, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },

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
  signInWall: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
    gap: 10,
  },
  signInTitle: { ...font.bold, fontSize: 18, color: colors.ink, marginTop: 4 },
  signInText: {
    ...font.regular,
    fontSize: 14,
    color: colors.inkMid,
    textAlign: 'center',
    lineHeight: 20,
  },
  signInButton: {
    marginTop: 10,
    backgroundColor: colors.marker,
    borderRadius: layout.radius,
    paddingHorizontal: 22,
    paddingVertical: 13,
  },
  signInButtonText: { ...font.semibold, fontSize: 15, color: colors.surface },
  mapHintError: { ...font.medium, color: colors.alert },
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
  inputPrefix: { ...font.regular, fontSize: 16, color: colors.ink, marginRight: 2 },
  inputMultiline: { minHeight: 96, paddingVertical: 0, textAlignVertical: 'top' },

  // Map
  // No shadow on this one. shadow.card carries an elevation, and an elevated
  // view that clips its children stops touches reaching the native map
  // underneath, which killed dragging and dropping a pin. A hairline gives
  // the card its edge back and cannot interfere with the map's gestures.
  // -20 cancels scrollContent's paddingHorizontal so the map reaches both
  // edges. No border radius and no border: at full width a rounded card
  // would read as a card again. Deliberately no shadow either, because
  // elevation on a view wrapping a native MapView eats its touches.
  mapWrap: {
    height: 380,
    marginHorizontal: -20,
    marginTop: -12,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  mapRecenter: {
    position: 'absolute',
    right: 16,
    bottom: 84,
    zIndex: 1000,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapHintPill: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 26,
    zIndex: 1000,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 11,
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