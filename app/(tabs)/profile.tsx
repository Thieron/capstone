import { useEffect, useState } from 'react'
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useLocalSearchParams, useRouter } from 'expo-router'
import * as ImagePicker from 'expo-image-picker'
import googleSignin from '../../lib/googleSignin'
import { supabase } from '../../lib/supabase'
import { useReports } from '../../context/ReportsContext'
import { scoreFrom } from '../../lib/xp'
import { colors, layout } from '../../theme/colors'
import { font } from '../../theme/type'
import { useLocationPoll } from '../../lib/useLocationPoll'
import { useSearchZoneAlerts } from '../../lib/useSearchZoneAlerts'
import AsyncStorage from '@react-native-async-storage/async-storage'
import SlideOver from '../../components/SlideOver'
import Leaderboard from './leaderboard'

const LOCATION_KEY = 'settings.locationAccess'

// Profile page. Sprint 1 deliverable, editable display name and picture.
// Sign out logic carried over from Hanzhe's home screen implementation.
// Sign out sits as the last row of the settings list, matching the pattern
// used by Instagram, X, and Discord.
const Profile = () => {
  const router = useRouter()
  const { guest } = useLocalSearchParams<{ guest?: string }>()
  const isGuest = guest === '1'

  const { myReports: reports, requests, userId } = useReports()

  const [name, setName] = useState(isGuest ? 'Guest' : 'User')
  const [draftName, setDraftName] = useState(isGuest ? 'Guest' : 'User')
  const [editing, setEditing] = useState(false)
  const [avatar, setAvatar] = useState<string | null>(null)
  const [signingOut, setSigningOut] = useState(false)
  // Ranks opens as a slide-over from the XP card instead of its own tab.
  const [ranksOpen, setRanksOpen] = useState(false)
  const { coords, updatedAt, polling, error: locationError, start, stop } = useLocationPoll()
  useSearchZoneAlerts(coords, updatedAt)

  // Remember the Location access switch across app restarts.
  useEffect(() => {
    AsyncStorage.getItem(LOCATION_KEY).then((v) => { if (v === '1') void start() }).catch(() => { })
  }, [start])

  const toggleLocation = (on: boolean) => {
    AsyncStorage.setItem(LOCATION_KEY, on ? '1' : '0').catch(() => { })
    if (on) void start()
    else stop()
  }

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
      const identity = JSON.stringify([user?.id ?? null, accountName])

      // Token refreshes should not overwrite a name being edited locally.
      if (identity === previousIdentity) return
      previousIdentity = identity
      setName(accountName)
      setDraftName(accountName)
      setEditing(false)
      setAvatar(null)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [isGuest])

  const posted = reports.length
  const resolved = reports.filter((r) => r.status === 'resolved').length
  const joined = requests.filter((q) => q.status === 'approved' && q.requesterId === userId).length
  const score = scoreFrom(posted, resolved, joined)

  const pickAvatar = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    })
    if (!result.canceled) setAvatar(result.assets[0].uri)
  }

  const saveName = () => {
    if (draftName.trim()) setName(draftName.trim())
    else setDraftName(name)
    setEditing(false)
  }

  // Sign out follows the same Supabase auth flow used in index.tsx, which
  // listens for auth state and redirects unauthenticated users to '/'
  const handleSignOut = async () => {
    setSigningOut(true)
    try {
      // Clear the native Google session so the account picker shows next time.
      // Skipped on web and in Expo Go; ignore errors if the user never used Google.
      await googleSignin?.GoogleSignin.signOut().catch(() => { })

      const { error } = await supabase.auth.signOut()
      if (error) {
        Alert.alert('Sign out failed', error.message)
        return
      }

      router.replace('/')
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.band}>
        <View style={styles.bandInner}>
          <TouchableOpacity style={styles.avatarWrap} onPress={pickAvatar}>
            {avatar ? (
              <Image source={{ uri: avatar }} style={styles.avatar} resizeMode="cover" />
            ) : (
              <View style={[styles.avatar, styles.avatarEmpty]}>
                <Text style={styles.avatarLetter}>{name.charAt(0).toUpperCase()}</Text>
              </View>
            )}
            <View style={styles.avatarBadge}>
              <Text style={styles.avatarBadgeText}>Edit</Text>
            </View>
          </TouchableOpacity>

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
              <TouchableOpacity style={styles.save} onPress={saveName}>
                <Text style={styles.saveText}>Save</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <Text style={styles.name}>{name}</Text>
              <View style={styles.identityRow}>
                <Text style={styles.affiliation}>
                  {isGuest ? 'Browsing as a guest' : 'University of Virginia'}
                </Text>
                <Text style={styles.dot}>·</Text>
                <TouchableOpacity onPress={() => setEditing(true)}>
                  <Text style={styles.editLink}>Edit name</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          <TouchableOpacity
            style={styles.xpCard}
            activeOpacity={0.8}
            onPress={() => setRanksOpen(true)}
          >
            <View style={styles.xpTop}>
              <Text style={styles.xpLabel}>Level {score.level}</Text>
              <Text style={styles.xpValue}>{score.xp} XP</Text>
            </View>
            <View style={styles.barTrack}>
              <View style={[styles.barFill, { width: `${score.xpIntoLevel}%` }]} />
            </View>
            <Text style={styles.xpLabel}>
              {score.xpToNextLevel} XP to level {score.level + 1} · View ranks
            </Text>
          </TouchableOpacity>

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

          <Text style={styles.sectionHeading}>Settings</Text>

          <View style={styles.settingsCard}>
            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>Push notifications</Text>
              <Text style={styles.settingValue}>On</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>Location access</Text>
              <Switch
                value={polling}
                onValueChange={toggleLocation}
                trackColor={{ true: colors.marker }}
              />
            </View>
            {locationError ? (
              <Text style={[styles.note, styles.locationError]}>{locationError}</Text>
            ) : null}
            <View style={styles.divider} />
            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>Search radius</Text>
              <Text style={styles.settingValue}>150m</Text>
            </View>
            <View style={styles.divider} />
            {isGuest ? (
              <TouchableOpacity style={styles.settingRow} onPress={() => router.replace('/')}>
                <Text style={styles.settingSignIn}>Sign in</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.settingRow}
                onPress={handleSignOut}
                disabled={signingOut}
              >
                <Text style={[styles.settingSignOut, signingOut && styles.disabled]}>
                  {signingOut ? 'Signing out…' : 'Sign out'}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Source / AI Citation
              Temporary GPS test card for the lost-item proximity feature
              AI Use: Generated with Claude on 2026-11-01
              Prompt: create a ui component that retrieves the users gps location as a test */}
          {/* <Text style={styles.sectionHeading}>Location test</Text>
          <LocationTest /> */}
        </View>
      </ScrollView>

      <SlideOver visible={ranksOpen} onClose={() => setRanksOpen(false)}>
        <Leaderboard onClose={() => setRanksOpen(false)} />
      </SlideOver>
    </SafeAreaView>
  )
}

export default Profile

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.ink },
  band: {
    backgroundColor: colors.ink,
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 26,
  },
  bandInner: { width: '100%', maxWidth: layout.maxWidth, alignItems: 'center' },
  avatarWrap: { alignItems: 'center' },
  avatar: { width: 78, height: 78, borderRadius: 39, backgroundColor: '#2A3350' },
  avatarEmpty: { alignItems: 'center', justifyContent: 'center' },
  avatarLetter: { ...font.bold, fontSize: 30, color: colors.marker },
  avatarBadge: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 3,
    marginTop: 10,
  },
  avatarBadgeText: { ...font.bold, fontSize: 10, color: '#C7CEE0', letterSpacing: 0.3 },
  name: { ...font.bold, fontSize: 23, color: colors.surface, marginTop: 12, letterSpacing: -0.4 },
  identityRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 5 },
  affiliation: { ...font.regular, fontSize: 13, color: '#9AA3BA' },
  dot: { ...font.regular, fontSize: 13, color: '#6E7893' },
  editLink: { ...font.semibold, fontSize: 13, color: colors.marker },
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
    backgroundColor: colors.surface,
    borderRadius: layout.radiusLg,
    borderWidth: 1,
    borderColor: colors.border,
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
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 16,
    alignItems: 'center',
  },
  statValue: { ...font.bold, fontSize: 22, color: colors.ink },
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
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
  },
  settingLabel: { ...font.regular, fontSize: 14, color: colors.ink },
  settingValue: { ...font.regular, fontSize: 14, color: colors.inkSoft },
  settingSignOut: { ...font.semibold, fontSize: 14, color: colors.alert },
  settingSignIn: { ...font.semibold, fontSize: 14, color: colors.marker },
  divider: { height: 1, backgroundColor: colors.border },
  note: { ...font.regular, fontSize: 12, color: colors.inkSoft, marginTop: 12, lineHeight: 18 },
  disabled: { opacity: 0.5 },
  locationError: { color: colors.alert, marginTop: 0, marginBottom: 10 },
})