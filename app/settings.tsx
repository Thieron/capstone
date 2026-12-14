import { useEffect, useState } from 'react'
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import ScreenHeader, { useHeaderScroll } from '../components/ScreenHeader'
import { useReports } from '../context/ReportsContext'
import { useToast } from '../context/ToastContext'
import { useLocationAccess } from '../context/LocationContext'
import { endDeadSession, isSessionGone, SESSION_GONE_MESSAGE } from '../lib/authError'
import { fetchPayoutHandle, savePayoutHandle } from '../lib/payoutHandle'
import { parseHandle } from '../lib/venmo'
import { PUSH_LEVELS, fetchPushLevel, savePushLevel, type PushLevel } from '../lib/notificationSettings'
import { colors, layout, shadow } from '../theme/colors'
import { font } from '../theme/type'

// Settings used to be the tail of the Profile screen, below the identity,
// the XP card, the badges and the whole friends list. Everything here is
// about how the app behaves rather than about who you are, and it was the
// one thing on that screen you would go looking for on purpose, so it has
// its own page reached from the drawer.
//
// Logging out is deliberately not here any more. It lives in the drawer,
// in one place, rather than hiding at the bottom of a list of switches.
const Settings = () => {
  const router = useRouter()
  const { userId } = useReports()
  const { showToast } = useToast()
  const { scrolled, scrollProps } = useHeaderScroll()
  const isGuest = !userId

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'))

  // A revoked session reads fine and only fails on a write, so every save
  // here ends up in this rather than in the auth library's own wording.
  const reportSaveError = async (error: unknown, fallback: string) => {
    if (isSessionGone(error)) {
      await endDeadSession()
      showToast(SESSION_GONE_MESSAGE)
      return
    }
    showToast(error instanceof Error ? error.message : fallback)
  }

  // Polling and zone alerts run in LocationProvider at the app root, so they
  // keep working on every screen; this switch only turns them on and off.
  const {
    enabled: polling,
    error: locationError,
    setEnabled: toggleLocation,
    showDebug, // TEMP DEBUG
    setShowDebug, // TEMP DEBUG
  } = useLocationAccess()

  // Which notifications reach this phone. Saved to the account and checked
  // by the database before each push, so it applies on every device.
  const [pushLevel, setPushLevel] = useState<PushLevel>('all')
  const [savingPushLevel, setSavingPushLevel] = useState(false)

  useEffect(() => {
    if (isGuest) {
      setPushLevel('all')
      return
    }
    let active = true
    // If this fails, the switch keeps showing All on, which is the default.
    fetchPushLevel()
      .then((level) => { if (active) setPushLevel(level) })
      .catch(() => { })
    return () => { active = false }
  }, [isGuest, userId])

  const changePushLevel = async (next: PushLevel) => {
    if (next === pushLevel || savingPushLevel) return
    const previous = pushLevel
    // Move the switch straight away; put it back if saving fails.
    setPushLevel(next)
    setSavingPushLevel(true)
    try {
      await savePushLevel(next)
      showToast(
        next === 'off'
          ? 'Phone notifications off'
          : next === 'messages'
            ? 'Only messages will notify you'
            : 'All notifications on'
      )
    } catch (error) {
      setPushLevel(previous)
      showToast(error instanceof Error ? error.message : 'Could not save that setting')
    } finally {
      setSavingPushLevel(false)
    }
  }

  // The Venmo username, for rewards. Kept on the account rather than on a
  // report, because both sides of a reward need one: the owner pays, or the
  // searcher asks. Only somebody on the other side of a rewarded report
  // from you can read it, which the user_payouts policy enforces.
  const [venmo, setVenmo] = useState('')
  const [savedVenmo, setSavedVenmo] = useState('')
  const [savingVenmo, setSavingVenmo] = useState(false)

  useEffect(() => {
    let active = true
    if (!userId || isGuest) return
    void fetchPayoutHandle(userId).then((handle) => {
      if (!active) return
      setVenmo(handle ?? '')
      setSavedVenmo(handle ?? '')
    })
    return () => { active = false }
  }, [userId, isGuest])

  const venmoParsed = parseHandle(venmo)
  const venmoDirty = venmoParsed.handle !== (savedVenmo || null) && !venmoParsed.error

  const saveVenmo = async () => {
    if (!userId || savingVenmo || venmoParsed.error) return
    setSavingVenmo(true)
    try {
      await savePayoutHandle(userId, venmoParsed.handle)
      setVenmo(venmoParsed.handle ?? '')
      setSavedVenmo(venmoParsed.handle ?? '')
      showToast(venmoParsed.handle ? 'Venmo saved' : 'Venmo removed')
    } catch (error) {
      await reportSaveError(error, 'Could not save your Venmo')
    } finally {
      setSavingVenmo(false)
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader title="Settings" scrolled={scrolled} onBack={goBack} />

      <ScrollView {...scrollProps} contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          <View style={styles.card}>
            <View style={[styles.row, styles.rowTight]}>
              <View style={styles.icon}>
                <Ionicons
                  name={pushLevel === 'off' ? 'notifications-off-outline' : 'notifications-outline'}
                  size={17}
                  color={colors.marker}
                />
              </View>
              <View style={styles.rowBody}>
                <Text style={styles.label}>Notifications</Text>
                <Text style={styles.hint}>
                  {isGuest
                    ? 'Log in to get notifications on your phone.'
                    : PUSH_LEVELS.find((level) => level.key === pushLevel)?.hint}
                </Text>
              </View>
            </View>
            {/* Three choices, so a pill switch rather than an on/off toggle. */}
            <View
              style={[styles.levelSwitch, isGuest && styles.disabled]}
              accessibilityRole="radiogroup"
              accessibilityLabel="Phone notifications"
            >
              {PUSH_LEVELS.map((level) => {
                const active = pushLevel === level.key
                return (
                  <TouchableOpacity
                    key={level.key}
                    style={[styles.levelOption, active && styles.levelOptionActive]}
                    disabled={isGuest || savingPushLevel}
                    onPress={() => void changePushLevel(level.key)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active, disabled: isGuest || savingPushLevel }}
                  >
                    <Text style={[styles.levelText, active && styles.levelTextActive]} numberOfLines={1}>
                      {level.label}
                    </Text>
                  </TouchableOpacity>
                )
              })}
            </View>

            <View style={styles.divider} />

            <View style={[styles.row, styles.rowTight]}>
              <View style={styles.icon}>
                <Ionicons name="logo-venmo" size={17} color={colors.marker} />
              </View>
              <View style={styles.rowBody}>
                <Text style={styles.label}>Venmo</Text>
                <Text style={styles.hint}>
                  {isGuest
                    ? 'Log in to set a Venmo username.'
                    : 'For rewards. Only someone you are searching with on a report that has a reward can see it.'}
                </Text>
              </View>
            </View>
            <View style={styles.venmoRow}>
              <TextInput
                style={[styles.input, !!venmoParsed.error && styles.inputInvalid]}
                value={venmo}
                onChangeText={setVenmo}
                editable={!isGuest && !savingVenmo}
                placeholder="your-venmo-username"
                placeholderTextColor={colors.inkSoft}
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel="Your Venmo username"
              />
              <TouchableOpacity
                style={[styles.save, (!venmoDirty || savingVenmo) && styles.disabled]}
                onPress={() => void saveVenmo()}
                disabled={!venmoDirty || savingVenmo || isGuest}
                accessibilityRole="button"
              >
                <Text style={styles.saveText}>{savingVenmo ? 'Saving…' : 'Save'}</Text>
              </TouchableOpacity>
            </View>
            {venmoParsed.error ? (
              <Text style={styles.venmoError} accessibilityRole="alert">{venmoParsed.error}</Text>
            ) : null}

            <View style={styles.divider} />

            <View style={styles.row}>
              <View style={styles.icon}>
                <Ionicons name="location-outline" size={17} color={colors.marker} />
              </View>
              <View style={styles.rowBody}>
                <Text style={styles.label}>Location access</Text>
                <Text style={styles.hint}>
                  Lets the app alert you when you walk near a search zone.
                </Text>
              </View>
              <Switch
                value={polling}
                onValueChange={toggleLocation}
                trackColor={{ true: colors.marker }}
              />
            </View>
            {locationError ? (
              <Text style={styles.locationError}>{locationError}</Text>
            ) : null}

            {/* TEMP DEBUG: remove with components/LocationDebugOverlay.tsx. */}
            <View style={styles.divider} />

            <View style={styles.row}>
              <View style={styles.icon}>
                <Ionicons name="bug-outline" size={17} color={colors.marker} />
              </View>
              <View style={styles.rowBody}>
                <Text style={styles.label}>Show location debug</Text>
                <Text style={styles.hint}>
                  Temporary panel showing each GPS reading and the zone check.
                </Text>
              </View>
              <Switch
                value={showDebug}
                onValueChange={setShowDebug}
                trackColor={{ true: colors.marker }}
              />
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.ink },
  scroll: {
    alignItems: 'center',
    paddingTop: 18,
    paddingBottom: 60,
    paddingHorizontal: 16,
    backgroundColor: colors.background,
    flexGrow: 1,
  },
  column: { width: '100%', maxWidth: layout.maxWidth },
  card: {
    ...shadow.card,
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    paddingHorizontal: 16,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  rowTight: { paddingBottom: 10 },
  rowBody: { flex: 1 },
  icon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.markerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { ...font.semibold, fontSize: 14, color: colors.ink },
  hint: { ...font.regular, fontSize: 12, color: colors.inkSoft, marginTop: 2, lineHeight: 16 },
  levelSwitch: {
    flexDirection: 'row',
    padding: 3,
    gap: 3,
    borderRadius: 10,
    backgroundColor: colors.background,
    marginBottom: 14,
  },
  levelOption: {
    flex: 1,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  levelOptionActive: {
    backgroundColor: colors.surface,
    boxShadow: '0 1px 3px rgba(17, 24, 39, 0.12)',
  },
  levelText: { ...font.medium, fontSize: 13, color: colors.inkMid },
  levelTextActive: { ...font.semibold, color: colors.ink },
  divider: { height: 1, backgroundColor: colors.border },
  venmoRow: { flexDirection: 'row', gap: 10, marginTop: 12, marginBottom: 14 },
  // Written for the light card rather than borrowed from the Profile
  // header's navy input, which is what the old copy of this row had to
  // override colour by colour.
  input: {
    ...font.regular,
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.ink,
    backgroundColor: colors.background,
  },
  inputInvalid: { borderColor: colors.alert, borderWidth: 1.5 },
  save: {
    backgroundColor: colors.marker,
    borderRadius: 9,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
  saveText: { ...font.semibold, color: colors.surface, fontSize: 14 },
  venmoError: { ...font.medium, fontSize: 12, color: colors.alert, marginTop: -4, marginBottom: 12 },
  locationError: { ...font.regular, fontSize: 12, color: colors.alert, marginBottom: 10, lineHeight: 18 },
  disabled: { opacity: 0.5 },
})

export default Settings
