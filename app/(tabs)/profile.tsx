import { useEffect, useRef, useState } from 'react'
import type { ComponentRef } from 'react'
import {
  ActivityIndicator,
  Alert,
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
import { useLocalSearchParams, useRouter, useScrollToTop } from 'expo-router'
import * as ImagePicker from 'expo-image-picker'
import { supabase } from '../../lib/supabase'
import { signOut } from '../../lib/auth'
import { useReports } from '../../context/ReportsContext'
import { useNotifications } from '../../context/NotificationsContext'
import { useToast } from '../../context/ToastContext'
import { avatarUrlFrom, removeAvatar, uploadAvatar } from '../../lib/avatar'
import Avatar from '../../components/Avatar'
import { fetchPayoutHandle, savePayoutHandle } from '../../lib/payoutHandle'
import { parseHandle } from '../../lib/venmo'
import { endDeadSession, isSessionGone, SESSION_GONE_MESSAGE } from '../../lib/authError'
import { tapSuccess, tapWarning } from '../../lib/haptics'
import { scoreFrom, XP_PER_LEVEL } from '../../lib/xp'
import TrustBadge from '../../components/TrustBadge'
import { TRUST_LABEL, nextTier, trustForUser } from '../../lib/trust'
import { badgesFor } from '../../lib/badges'
import BadgeRow from '../../components/BadgeRow'
import { colors, layout, shadow } from '../../theme/colors'
import { font } from '../../theme/type'
import { useLocationAccess } from '../../context/LocationContext'
import NavDrawer from '../../components/NavDrawer'
import ScreenHeader, { HeaderButton, useHeaderScroll } from '../../components/ScreenHeader'
import FriendsSection from '../../components/FriendsSection'
import { PUSH_LEVELS, fetchPushLevel, savePushLevel, type PushLevel } from '../../lib/notificationSettings'

// Profile page. Sprint 1 deliverable, editable display name and picture.
// Sign out logic carried over from Hanzhe's home screen implementation.
// Sign out sits as the last row of the settings list, matching the pattern
// used by Instagram, X, and Discord.
// AI Use: Friends section (friend code, add by code, friends list) added with
// Claude on 2026-11-14; see components/FriendsSection.tsx.
// Search radius row removed with Claude on 2026-11-20: the radius is now picked
// per report with the slider on the Report screen.
// Notifications setting (All on / Messages only / All off) added with Claude on
// 2026-11-21; see lib/notificationSettings.ts.
const Profile = () => {
  const router = useRouter()
  const { guest } = useLocalSearchParams<{ guest?: string }>()
  const { myReports: reports, reports: allReports, requests, userId, leaderboard } = useReports()
  const { unregisterPush } = useNotifications()

  // The guest param only exists when someone arrives from the sign-in screen.
  // Reaching Profile from the tab bar or the drawer carries no param, so the
  // session is the real signal and the param is just an explicit override.
  const isGuest = guest === '1' || !userId

  const [name, setName] = useState(isGuest ? 'Guest' : 'User')
  const [draftName, setDraftName] = useState(isGuest ? 'Guest' : 'User')
  const [editing, setEditing] = useState(false)
  const [savingName, setSavingName] = useState(false)
  const { showToast } = useToast()
  const [avatar, setAvatar] = useState<string | null>(null)
  const [signingOut, setSigningOut] = useState(false)
  const [savingAvatar, setSavingAvatar] = useState(false)
  // Ranks opens as a slide-over from the XP card instead of its own tab.
  const [menuOpen, setMenuOpen] = useState(false)
  const { scrolled, scrollProps } = useHeaderScroll()
  // Tapping the tab you are already on scrolls back to the top, the way it
  // does in every other phone app. expo-router re-exports the hook, so this
  // needs no navigation dependency of its own.
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
  useScrollToTop(scrollRef)
  // Polling and zone alerts run in LocationProvider at the app root, so they
  // keep working on every screen; this switch only turns them on and off.
  const {
    enabled: polling,
    error: locationError,
    setEnabled: toggleLocation,
    showDebug, // TEMP DEBUG
    setShowDebug, // TEMP DEBUG
  } = useLocationAccess()

  useEffect(() => {
    let active = true
    let previousIdentity: string | undefined

    // INITIAL_SESSION loads an existing login; later events handle account changes.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return

      const user = isGuest ? null : session?.user
      const metadata = user?.user_metadata
      const accountName = [metadata?.full_name, metadata?.name, user?.email]
        .find((value): value is string => typeof value === 'string' && value.trim().length > 0)
        ?.trim() ?? (isGuest ? 'Guest' : 'User')
      // One rule for which key holds the photo, shared with the SQL side.
      // pinit_avatar_url is ours; avatar_url and picture belong to the
      // identity provider and are rewritten on every sign-in.
      const avatarUrl = avatarUrlFrom(metadata)
      const identity = JSON.stringify([user?.id ?? null, accountName, avatarUrl])

      // Token refreshes should not overwrite a name being edited locally.
      if (identity === previousIdentity) return
      previousIdentity = identity
      setName(accountName)
      setDraftName(accountName)
      setEditing(false)
      setAvatar(avatarUrl)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [isGuest])

  const posted = reports.length
  const resolved = reports.filter((r) => r.status === 'resolved').length
  const joined = requests.filter((q) => q.status === 'approved' && q.requesterId === userId).length
  // Use the same ranking function the Ranks screen uses, so the two screens can
  // never report different XP for the same person.
  // From the ledger, so it matches what Ranks shows and does not drop
  // when an old report is deleted.
  const score = leaderboard.find((r) => r.ownerId === userId) ?? scoreFrom(0, 0, 0)
  const nextTrust = userId ? nextTier(trustForUser(allReports, userId)) : null
  const badges = badgesFor(allReports, userId, score.level)

  // A revoked session reads fine and only fails on a write, so every save on
  // this screen ends here rather than showing the auth library's own wording.
  const reportSaveError = async (error: unknown, fallback: string) => {
    if (isSessionGone(error)) {
      await endDeadSession()
      showToast(SESSION_GONE_MESSAGE)
      return
    }
    showToast(error instanceof Error ? error.message : fallback)
  }

  // Uploads to storage and points the account at it, rather than setting
  // React state and losing the photo on the next reload.
  const pickAvatar = async () => {
    if (savingAvatar || isGuest || !userId) return
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
      base64: true,
    })
    if (result.canceled) return

    const picked = result.assets[0]
    if (!picked.base64) {
      tapWarning()
      showToast('Could not read that photo')
      return
    }

    // Shown straight away from the local file, then replaced by the hosted
    // URL once the upload lands. A spinner over an empty circle would be a
    // worse wait than seeing the photo you just chose.
    const previous = avatar
    setAvatar(picked.uri)
    setSavingAvatar(true)
    try {
      const url = await uploadAvatar(userId, picked.base64)
      setAvatar(url)
      tapSuccess()
      showToast('Photo updated')
    } catch (error) {
      setAvatar(previous)
      tapWarning()
      await reportSaveError(error, 'Could not save that photo')
    } finally {
      setSavingAvatar(false)
    }
  }

  const clearAvatar = async () => {
    if (savingAvatar || !userId) return
    const previous = avatar
    setAvatar(null)
    setSavingAvatar(true)
    try {
      await removeAvatar(userId)
      showToast('Photo removed')
    } catch (error) {
      setAvatar(previous)
      tapWarning()
      await reportSaveError(error, 'Could not remove that photo')
    } finally {
      setSavingAvatar(false)
    }
  }

  // Writes the name to the account, not just to this screen. It used to set
  // React state and stop there, so the old name came back on the next auth
  // event or app launch. full_name is also what the owner_name triggers copy
  // onto reports, so this is the field that has to change.
  const saveName = async () => {
    const next = draftName.trim()
    if (!next) {
      setDraftName(name)
      setEditing(false)
      return
    }
    if (next === name) {
      setEditing(false)
      return
    }

    setSavingName(true)
    try {
      const { error } = await supabase.auth.updateUser({ data: { full_name: next } })
      if (error) throw error
      setName(next)
      setEditing(false)
      showToast('Name updated')
    } catch (error) {
      await reportSaveError(error, 'Could not save your name')
    } finally {
      setSavingName(false)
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

  // Which notifications reach this phone. Saved to the account and checked by
  // the database before each push, so it applies on every device.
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

  // Sign out follows the same Supabase auth flow used in index.tsx, which
  // listens for auth state and redirects unauthenticated users to '/'
  const handleSignOut = async () => {
    setSigningOut(true)
    try {
      // Remove this device's push token while still signed in (the database
      // only lets users delete their own). Never throws.
      // AI Use: Added with Claude on 2026-11-16 for push notifications.
      await unregisterPush()

      await signOut()
      router.replace('/')
    } catch (error) {
      Alert.alert(
        'Log out failed',
        error instanceof Error ? error.message : 'Please try again.'
      )
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title="Profile"
        scrolled={scrolled}
        actions={<HeaderButton icon="menu" label="Open menu" onPress={() => setMenuOpen(true)} />}
      />

      <ScrollView ref={scrollRef} {...scrollProps} contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          {/* The avatar block lived in the navy band. With the band gone
              it is content, centred at the top of the page. */}
          <View style={styles.identity}>
            <TouchableOpacity
              style={styles.avatarWrap}
              onPress={() => void pickAvatar()}
              disabled={savingAvatar || isGuest}
              accessibilityRole="button"
              accessibilityLabel={avatar ? 'Change profile photo' : 'Add a profile photo'}
            >
              <Avatar uri={avatar} name={name} size={78} />
              {/* A camera pip reads as "tap to change" on touch, where a hover
                  state cannot exist. It needs no label of its own. */}
              {/* A camera pip reads as "tap to change" on touch, where a
                  hover state cannot exist. A spinner replaces it while the
                  upload is in flight, over the photo already on screen. */}
              <View style={styles.cameraPip}>
                {savingAvatar ? (
                  <ActivityIndicator size="small" color={colors.surface} />
                ) : (
                  <Ionicons name="camera" size={13} color={colors.surface} />
                )}
              </View>
            </TouchableOpacity>

            {/* Only once there is one to remove, and never for a guest, who
                has no account to store it on. */}
            {avatar && !isGuest ? (
              <TouchableOpacity
                onPress={() => void clearAvatar()}
                disabled={savingAvatar}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Remove profile photo"
              >
                <Text style={styles.removePhoto}>Remove photo</Text>
              </TouchableOpacity>
            ) : null}

            {editing ? (
              <View style={styles.editRow}>
                <TextInput
                  style={styles.input}
                  value={draftName}
                  onChangeText={setDraftName}
                  autoFocus
                  placeholder="Display name"
                  placeholderTextColor={colors.inkSoft}
                />
                <TouchableOpacity
                  style={[styles.save, savingName && styles.disabled]}
                  onPress={() => void saveName()}
                  disabled={savingName}
                  accessibilityRole="button"
                >
                  <Text style={styles.saveText}>{savingName ? 'Saving…' : 'Save'}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                {/* The name is its own edit control, so nothing generic competes
                    with the avatar's pip. */}
                <TouchableOpacity
                  style={styles.nameRow}
                  onPress={() => setEditing(true)}
                  disabled={isGuest}
                  accessibilityRole="button"
                  accessibilityLabel={isGuest ? 'Display name' : 'Edit display name'}
                >
                  {/* A spacer the same width as the pencil, so the name sits
                      on the centre line rather than being pushed left by half
                      the icon. The row centres its contents as a group, which
                      is not the same thing, and the offset shows against the
                      avatar and the line below it. */}
                  {isGuest ? null : <View style={styles.namePencilSpacer} />}
                  <Text style={styles.name}>{name}</Text>
                  {isGuest ? null : (
                    <Ionicons name="pencil" size={14} color={colors.inkSoft} />
                  )}
                </TouchableOpacity>
                <Text style={styles.affiliation}>
                  {isGuest ? 'Browsing as a guest' : 'University of Virginia'}
                </Text>
                {!isGuest && userId ? (
                  <View style={styles.bandTrust}>
                    <TrustBadge trust={trustForUser(allReports, userId)} detailed />
                  </View>
                ) : null}
              </>
            )}
          </View>

          <TouchableOpacity
            style={styles.xpCard}
            activeOpacity={0.8}
            onPress={() => router.push('/leaderboard')}
          >
            <View style={styles.xpTop}>
              <Text style={styles.xpLabel}>Level {score.level}</Text>
              <Text style={styles.xpValue}>{score.xp} XP</Text>
            </View>
            <View style={styles.barTrack}>
              <View style={[styles.barFill, { width: `${(score.xpIntoLevel / XP_PER_LEVEL) * 100}%` }]} />
            </View>
            <Text style={styles.xpLabel}>
              {score.xpToNextLevel} XP to level {score.level + 1} · View ranks
            </Text>
          </TouchableOpacity>

          {posted === 0 && resolved === 0 && joined === 0 ? (
            // Three zeros in a row read as broken rather than empty.
            <TouchableOpacity
              style={styles.startCard}
              activeOpacity={0.8}
              onPress={() => router.push('/report')}
            >
              <Ionicons name="add-circle-outline" size={22} color={colors.marker} />
              <View style={styles.startBody}>
                <Text style={styles.startTitle}>Nothing here yet</Text>
                <Text style={styles.startText}>
                  Post a report or join a search to start earning XP.
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.inkSoft} />
            </TouchableOpacity>
          ) : (
            <View style={styles.stats}>
              <View style={styles.stat}>
                <Text style={styles.statValue}>{posted}</Text>
                <Text style={styles.statLabel}>Posted</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statValue}>{resolved}</Text>
                <Text style={styles.statLabel}>Recovered</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statValue}>{joined}</Text>
                <Text style={styles.statLabel}>Searches joined</Text>
              </View>
            </View>
          )}

          {!isGuest && userId ? (
            <>
              <Text style={styles.sectionHeading}>Progress</Text>
              <View style={styles.progressCard}>
                <Text style={styles.progressText}>
                  {nextTrust
                    ? `${nextTrust.returnsNeeded} more ${nextTrust.returnsNeeded === 1 ? 'return' : 'returns'} to ${TRUST_LABEL[nextTrust.tier]}`
                    : 'Highest trust tier reached'}
                </Text>
                <Text style={styles.progressHint}>
                  Returning someone else's item counts most.
                </Text>
              </View>
              <View style={styles.badgeWrap}>
                <BadgeRow badges={badges} showLocked />
              </View>
            </>
          ) : null}

          <Text style={styles.sectionHeading}>Friends</Text>
          <FriendsSection
            userId={isGuest ? null : userId}
            onSignIn={() => router.replace('/')}
          />

          <Text style={styles.sectionHeading}>Settings</Text>

          <View style={styles.settingsCard}>
            <View style={[styles.settingRow, styles.settingRowTight]}>
              <View style={styles.settingIcon}>
                <Ionicons
                  name={pushLevel === 'off' ? 'notifications-off-outline' : 'notifications-outline'}
                  size={17}
                  color={colors.marker}
                />
              </View>
              <View style={styles.settingBody}>
                <Text style={styles.settingLabel}>Notifications</Text>
                <Text style={styles.settingHint}>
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

            <View style={[styles.settingRow, styles.settingRowTight]}>
              <View style={styles.settingIcon}>
                <Ionicons name="logo-venmo" size={17} color={colors.marker} />
              </View>
              <View style={styles.settingBody}>
                <Text style={styles.settingLabel}>Venmo</Text>
                <Text style={styles.settingHint}>
                  {isGuest
                    ? 'Log in to set a Venmo username.'
                    : 'For rewards. Only someone you are searching with on a report that has a reward can see it.'}
                </Text>
              </View>
            </View>
            <View style={styles.venmoRow}>
              <TextInput
                style={[styles.input, styles.venmoInput, !!venmoParsed.error && styles.inputInvalid]}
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

            <View style={styles.settingRow}>
              <View style={styles.settingIcon}>
                <Ionicons name="location-outline" size={17} color={colors.marker} />
              </View>
              <View style={styles.settingBody}>
                <Text style={styles.settingLabel}>Location access</Text>
                <Text style={styles.settingHint}>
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
              <Text style={[styles.note, styles.locationError]}>{locationError}</Text>
            ) : null}

            {/* TEMP DEBUG: remove with components/LocationDebugOverlay.tsx. */}
            <View style={styles.divider} />

            <View style={styles.settingRow}>
              <View style={styles.settingIcon}>
                <Ionicons name="bug-outline" size={17} color={colors.marker} />
              </View>
              <View style={styles.settingBody}>
                <Text style={styles.settingLabel}>Show location debug</Text>
                <Text style={styles.settingHint}>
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

          {/* Signing out is its own row, not the last line of a settings list,
              so it is never tapped by accident while scanning. */}
          {isGuest ? (
            <TouchableOpacity style={styles.accountRow} onPress={() => router.replace('/')}>
              <Ionicons name="log-in-outline" size={17} color={colors.marker} />
              <Text style={styles.settingSignIn}>Log in</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.accountRow}
              onPress={handleSignOut}
              disabled={signingOut}
            >
              <Ionicons name="log-out-outline" size={17} color={colors.alert} />
              <Text style={[styles.settingSignOut, signingOut && styles.disabled]}>
                {signingOut ? 'Logging out…' : 'Log out'}
              </Text>
            </TouchableOpacity>
          )}

          {/* Source / AI Citation
              Temporary GPS test card for the lost-item proximity feature
              AI Use: Generated with Claude on 2026-11-01
              Prompt: create a ui component that retrieves the users gps location as a test */}
          {/* <Text style={styles.sectionHeading}>Location test</Text>
          <LocationTest /> */}
        </View>
      </ScrollView>

      <NavDrawer visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </SafeAreaView>
  )
}

export default Profile

const styles = StyleSheet.create({
  identity: { width: '100%', alignItems: 'center', marginBottom: 20 },
  safeArea: { flex: 1, backgroundColor: colors.ink },
  avatarWrap: { alignItems: 'center' },
  removePhoto: {
    ...font.semibold,
    fontSize: 13,
    color: colors.inkSoft,
    marginTop: 10,
  },
  name: { ...font.bold, fontSize: 23, color: colors.ink, letterSpacing: -0.4 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 12 },
  namePencilSpacer: { width: 14 },
  cameraPip: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.marker,
    alignItems: 'center',
    justifyContent: 'center',
    // Ring in the band colour so the pip reads as separate from the avatar.
    borderWidth: 2,
    borderColor: colors.surface,
  },
  bandTrust: { marginTop: 8 },
  affiliation: { ...font.regular, fontSize: 13, color: colors.inkSoft },
  editRow: { flexDirection: 'row', gap: 10, marginTop: 14, width: '100%' },
  input: {
    ...font.regular,
    flex: 1,
    borderWidth: 1,
    borderColor: '#2A3350',
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.surface,
    backgroundColor: '#1F2742',
  },
  save: {
    backgroundColor: colors.marker,
    borderRadius: 9,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
  saveText: { ...font.semibold, color: colors.surface, fontSize: 14 },
  // The shared input above is styled for the navy header. This row sits in
  // the settings card on the light surface, so it borrows the shape and
  // replaces the colours rather than inventing a second input.
  venmoRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  venmoInput: {
    color: colors.ink,
    backgroundColor: colors.background,
    borderColor: colors.border,
  },
  inputInvalid: { borderColor: colors.alert, borderWidth: 1.5 },
  venmoError: { ...font.medium, fontSize: 12, color: colors.alert, marginTop: 7 },
  scroll: {
    alignItems: 'center',
    paddingTop: 18,
    paddingBottom: 110,
    paddingHorizontal: 16,
    backgroundColor: colors.background,
    flexGrow: 1,
  },
  column: { width: '100%', maxWidth: layout.maxWidth },
  xpCard: {
    ...shadow.card,
    backgroundColor: colors.surface,
    borderRadius: layout.radiusLg,
    padding: 18,
  },
  xpTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  xpLabel: { ...font.medium, fontSize: 12, color: colors.inkSoft },
  xpValue: { ...font.bold, fontSize: 20, color: colors.ink },
  barTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.background,
    marginTop: 12,
    marginBottom: 8,
    overflow: 'hidden',
  },
  barFill: { height: '100%', borderRadius: 3, backgroundColor: colors.marker },
  stats: { flexDirection: 'row', gap: 9, marginTop: 10 },
  stat: {
    ...shadow.card,
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    paddingVertical: 16,
    alignItems: 'center',
  },
  statValue: { ...font.bold, fontSize: 22, color: colors.ink },
  startCard: {
    ...shadow.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    paddingHorizontal: 14,
    paddingVertical: 15,
    marginTop: 12,
  },
  startBody: { flex: 1 },
  progressCard: {
    ...shadow.card,
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  progressText: { ...font.semibold, fontSize: 14, color: colors.ink },
  progressHint: { ...font.regular, fontSize: 12, color: colors.inkSoft, marginTop: 3 },
  badgeWrap: { marginTop: 10 },
  startTitle: { ...font.semibold, fontSize: 15, color: colors.ink },
  startText: { ...font.regular, fontSize: 12, color: colors.inkSoft, marginTop: 2, lineHeight: 17 },
  statLabel: {
    ...font.medium,
    fontSize: 11,
    color: colors.inkSoft,
    marginTop: 4,
    textAlign: 'center',
  },
  sectionHeading: {
    ...font.bold,
    fontSize: 13,
    color: colors.inkSoft,
    letterSpacing: 0.4,
    marginTop: 26,
    marginBottom: 10,
  },
  settingsCard: {
    ...shadow.card,
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    paddingHorizontal: 16,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
  },
  settingIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.markerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingBody: { flex: 1 },
  settingHint: {
    ...font.regular,
    fontSize: 12,
    color: colors.inkSoft,
    marginTop: 2,
    lineHeight: 16,
  },
  accountRow: {
    ...shadow.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    paddingHorizontal: 16,
    paddingVertical: 15,
    marginTop: 10,
  },
  settingLabel: { ...font.semibold, fontSize: 14, color: colors.ink },
  settingValue: { ...font.regular, fontSize: 14, color: colors.inkSoft },
  settingSignOut: { ...font.semibold, fontSize: 14, color: colors.alert },
  settingSignIn: { ...font.semibold, fontSize: 14, color: colors.marker },
  divider: { height: 1, backgroundColor: colors.border },
  // Notifications setting: the pill switch sits under its row.
  settingRowTight: { paddingBottom: 10 },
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
  note: { ...font.regular, fontSize: 12, color: colors.inkSoft, marginTop: 12, lineHeight: 18 },
  disabled: { opacity: 0.5 },
  locationError: { color: colors.alert, marginTop: 0, marginBottom: 10 },
})