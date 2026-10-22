import { useEffect, useState } from 'react'
import {
  Alert,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { GoogleSignin } from '@react-native-google-signin/google-signin'
import * as ImagePicker from 'expo-image-picker'
import { supabase } from '../../lib/supabase'
import { useReports } from '../../context/ReportsContext'
import { colors, layout } from '../../theme/colors'

// Profile page. Sprint 1 deliverable, editable display name and picture.
// Sign out logic carried over from Hanzhe's home screen implementation.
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
      // Skipped on web; ignore errors if the user never used Google.
      if (Platform.OS !== 'web') {
        await GoogleSignin.signOut().catch(() => {})
      }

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
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          <Text style={styles.heading}>Profile</Text>

          <View style={styles.card}>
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
                  placeholderTextColor={colors.faint}
                />
                <TouchableOpacity style={styles.save} onPress={saveName}>
                  <Text style={styles.saveText}>Save</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <Text style={styles.name}>{name}</Text>
                <TouchableOpacity onPress={() => setEditing(true)}>
                  <Text style={styles.editLink}>Edit display name</Text>
                </TouchableOpacity>
              </>
            )}

            <Text style={styles.affiliation}>
              {isGuest ? 'Browsing as a guest' : 'University of Virginia'}
            </Text>
          </View>

          <View style={styles.stats}>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{posted}</Text>
              <Text style={styles.statLabel}>Reports posted</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{resolved}</Text>
              <Text style={styles.statLabel}>Items recovered</Text>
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
              <Text style={styles.settingValue}>While using app</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>Search radius</Text>
              <Text style={styles.settingValue}>150m</Text>
            </View>
          </View>

          <Text style={styles.note}>
            Settings are display only until Sprint 3 wires up location and notifications.
          </Text>

          {isGuest ? (
            <TouchableOpacity style={styles.signIn} onPress={() => router.replace('/')}>
              <Text style={styles.signInText}>Sign in</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.signOut}
              onPress={handleSignOut}
              disabled={signingOut}
            >
              <Text style={[styles.signOutText, signingOut && styles.disabled]}>
                {signingOut ? 'Signing out…' : 'Sign out'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

export default Profile

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scroll: {
    alignItems: 'center',
    paddingTop: 24,
    paddingBottom: 110,
    paddingHorizontal: 16,
  },
  column: { width: '100%', maxWidth: layout.maxWidth },
  heading: { fontSize: 26, fontWeight: '700', color: colors.navy, marginBottom: 20 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: layout.radiusLg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 26,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  avatarWrap: { alignItems: 'center' },
  avatar: { width: 92, height: 92, borderRadius: 46, backgroundColor: colors.blueSoft },
  avatarEmpty: { alignItems: 'center', justifyContent: 'center' },
  avatarLetter: { fontSize: 36, fontWeight: '700', color: colors.blue },
  avatarBadge: {
    backgroundColor: colors.blueSoft,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginTop: 10,
  },
  avatarBadgeText: { fontSize: 11, fontWeight: '700', color: colors.blue },
  name: { fontSize: 22, fontWeight: '700', color: colors.navy, marginTop: 14 },
  editLink: { fontSize: 13, color: colors.blue, fontWeight: '600', marginTop: 6 },
  affiliation: { fontSize: 13, color: colors.faint, marginTop: 10 },
  editRow: { flexDirection: 'row', gap: 10, marginTop: 16, width: '100%' },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.navy,
    backgroundColor: '#FBFCFE',
  },
  save: {
    backgroundColor: colors.blue,
    borderRadius: 10,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
  saveText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  stats: { flexDirection: 'row', gap: 10, marginTop: 14 },
  stat: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 16,
    alignItems: 'center',
  },
  statValue: { fontSize: 22, fontWeight: '700', color: colors.navy },
  statLabel: { fontSize: 11, color: colors.faint, marginTop: 4, textAlign: 'center' },
  sectionHeading: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.navy,
    marginTop: 30,
    marginBottom: 12,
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
  settingLabel: { fontSize: 14, color: colors.navy },
  settingValue: { fontSize: 14, color: colors.faint },
  divider: { height: 1, backgroundColor: colors.border },
  note: { fontSize: 12, color: colors.faint, marginTop: 12, lineHeight: 18 },
  signOut: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 24,
    backgroundColor: colors.surface,
  },
  signOutText: { fontSize: 15, fontWeight: '600', color: colors.danger },
  signIn: {
    backgroundColor: colors.blue,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 24,
  },
  signInText: { fontSize: 15, fontWeight: '600', color: '#FFFFFF' },
  disabled: { opacity: 0.5 },
})
