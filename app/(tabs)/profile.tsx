import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import * as ImagePicker from 'expo-image-picker'
import { useReports } from '../../context/ReportsContext'
import { colors, layout } from '../../theme/colors'

// Profile page. Sprint 1 deliverable, editable display name and picture.
// Currently local state. Swap in Kevin's Account.tsx once Supabase profiles exist.
const Profile = () => {
  const { reports, requests } = useReports()
  const router = useRouter()  
  const [name, setName] = useState('Matt Vu')
  const [draftName, setDraftName] = useState('Matt Vu')
  const [editing, setEditing] = useState(false)
  const [avatar, setAvatar] = useState<string | null>(null)

  const posted = reports.length
  const resolved = reports.filter((r) => r.status === 'resolved').length
  const joined = requests.filter((q) => q.status === 'approved').length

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

            <Text style={styles.affiliation}>University of Virginia</Text>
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

          <TouchableOpacity style={styles.signOut} onPress={() => router.replace('/')}>
            <Text style={styles.signOutText}>Sign out</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

export default Profile

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scroll: { alignItems: 'center', paddingVertical: 24, paddingHorizontal: 16 },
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
  note: {
    fontSize: 12,
    color: colors.faint,
    marginTop: 12,
    lineHeight: 18,
  },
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
})