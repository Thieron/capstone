import { useMemo, useRef, useState } from 'react'
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import * as ImagePicker from 'expo-image-picker'
import CampusMap from '../../components/CampusMap'
import { useReports } from '../../context/ReportsContext'
import type { Coordinate } from '../../lib/campus'
import { reportError } from '../../lib/reports'
import { useToast } from '../../context/ToastContext'
import { tapSuccess, tapWarning } from '../../lib/haptics'
import { colors, layout } from '../../theme/colors'
import { font } from '../../theme/type'
import { knownBuildings, suggestBuildings } from '../../lib/hotspots'
import NavDrawer from '../../components/NavDrawer'

// AI Citation
// Description: Lost item report creation screen
// AI Use: Generated with Claude on 2026-09-21, updated 2026-09-23 to write
// into the shared reports context and confirm posting with a toast.
// Updated with Claude on 2026-10-20 to add a tap-to-place map pin and
// optional building, floor, and room fields. Restyled 2026-10-21.

const ReportScreen = () => {
  const router = useRouter()
  const { addReport, reports } = useReports()
  const { showToast } = useToast()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [location, setLocation] = useState('')
  const [pin, setPin] = useState<Coordinate | null>(null)
  const [building, setBuilding] = useState('')
  const [floor, setFloor] = useState('')
  const [room, setRoom] = useState('')
  const [imageUri, setImageUri] = useState<string | null>(null)
  const [imageBase64, setImageBase64] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
    // Recomputed only when the reports list changes, not on every keystroke.
  const buildings = useMemo(() => knownBuildings(reports), [reports])
  const suggestions = suggestBuildings(buildings, building)
  const submitting = useRef(false)
  const [error, setError] = useState('')

  // Image selection follows the Expo SDK 57 ImagePicker API
  // Source: https://docs.expo.dev/versions/v57.0.0/sdk/imagepicker/
  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.7,
      base64: true,
    })

    if (!result.canceled) {
      setImageUri(result.assets[0].uri)
      setImageBase64(result.assets[0].base64 ?? null)
      setError('')
    }
  }

  const submitReport = async () => {
    if (submitting.current) return
    if (!title.trim() || !description.trim()) {
      tapWarning()
      setError('Please add an item name and a description.')
      return
    }

    submitting.current = true
    setSaving(true)
    setError('')
    try {
      await addReport({
        title: title.trim(),
        description: description.trim(),
        location: location.trim(),
        latitude: pin?.latitude ?? null,
        longitude: pin?.longitude ?? null,
        building,
        floor,
        room,
        imageUri,
        imageBase64,
      })

      tapSuccess()
      showToast('Report posted')

      setTitle('')
      setDescription('')
      setLocation('')
      setPin(null)
      setBuilding('')
      setFloor('')
      setRoom('')
      setImageUri(null)
      setError('')
      setImageBase64(null)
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
      <View style={styles.band}>
        <View style={styles.bandInner}>
          <View style={styles.bandText}>
            <Text style={styles.bandTitle}>Report a lost item</Text>
            <Text style={styles.bandSub}>People near your pin get notified</Text>
          </View>
          <TouchableOpacity
            onPress={() => setMenuOpen(true)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Open menu"
          >
            <Ionicons name="menu" size={26} color={colors.surface} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          <View style={styles.card}>
            <TouchableOpacity
              style={[styles.imageBox, imageUri ? styles.imageBoxFilled : null]}
              disabled={saving}
              onPress={pickImage}
            >
              {imageUri ? (
                <Image source={{ uri: imageUri }} style={styles.image} resizeMode="cover" />
              ) : (
                <View style={styles.imagePrompt}>
                  <Ionicons name="camera-outline" size={26} color={colors.marker} />
                  <Text style={styles.imagePlaceholder}>Add a photo</Text>
                </View>
              )}
            </TouchableOpacity>

            {imageUri ? (
              <TouchableOpacity
                disabled={saving}
                onPress={() => { setImageUri(null); setImageBase64(null) }}
              >
                <Text style={styles.removePhoto}>Remove photo</Text>
              </TouchableOpacity>
            ) : null}

            <Text style={styles.label}>Item name</Text>
            <TextInput
              editable={!saving}
              style={styles.input}
              placeholder="Black AirPods case"
              placeholderTextColor={colors.inkSoft}
              value={title}
              onChangeText={setTitle}
            />

            <Text style={styles.label}>Description</Text>
            <TextInput
              editable={!saving}
              style={[styles.input, styles.multiline]}
              placeholder="Color, brand, stickers, anything distinctive"
              placeholderTextColor={colors.inkSoft}
              value={description}
              onChangeText={setDescription}
              multiline
            />

            <Text style={styles.label}>Last known location</Text>
            <TextInput
              editable={!saving}
              style={styles.input}
              placeholder="Rice Hall, second floor lounge"
              placeholderTextColor={colors.inkSoft}
              value={location}
              onChangeText={setLocation}
            />

            <Text style={styles.label}>Drop a pin where you lost it</Text>
            <View style={styles.mapBox} pointerEvents={saving ? 'none' : 'auto'}>
              <CampusMap pins={[]} selected={pin} onMapPress={setPin} />
            </View>
            <View style={styles.pinRow}>
              <Text style={styles.pinHint}>
                {pin ? 'Pin placed. Tap the map to move it.' : 'Tap anywhere on Central Grounds.'}
              </Text>
              {pin ? (
                <TouchableOpacity disabled={saving} onPress={() => setPin(null)}>
                  <Text style={styles.clearPin}>Clear pin</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            <Text style={styles.sectionLabel}>Indoors</Text>

            <Text style={styles.label}>Building</Text>
            <TextInput
              editable={!saving}
              style={styles.input}
              placeholder="Rice Hall"
              placeholderTextColor={colors.inkSoft}
              value={building}
              onChangeText={setBuilding}
              maxLength={100}
            />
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
                    <Text style={styles.suggestText}>{name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}

            <View style={styles.inlineRow}>
              <View style={styles.inlineField}>
                <Text style={styles.label}>Floor</Text>
                <TextInput
                  editable={!saving}
                  style={styles.input}
                  placeholder="2"
                  placeholderTextColor={colors.inkSoft}
                  value={floor}
                  onChangeText={setFloor}
                  maxLength={20}
                />
              </View>
              <View style={styles.inlineField}>
                <Text style={styles.label}>Room</Text>
                <TextInput
                  editable={!saving}
                  style={styles.input}
                  placeholder="120"
                  placeholderTextColor={colors.inkSoft}
                  value={room}
                  onChangeText={setRoom}
                  maxLength={20}
                />
              </View>
            </View>

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <TouchableOpacity
              style={[styles.button, saving && styles.buttonDisabled]}
              disabled={saving}
              onPress={submitReport}
            >
              <Text style={styles.buttonText}>{saving ? 'Posting…' : 'Post report'}</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.note}>
            Reports stay active for 24 hours. Extend or close yours from My Reports.
          </Text>
        </View>
      </ScrollView>
      <NavDrawer visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </SafeAreaView>
  )
}

export default ReportScreen

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.ink },
  band: {
    backgroundColor: colors.ink,
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 22,
  },
  bandInner: {
    width: '100%',
    maxWidth: layout.maxWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  bandText: { flex: 1 },
  bandTitle: { ...font.bold, fontSize: 25, color: colors.surface, letterSpacing: -0.5 },
  bandSub: { ...font.medium, fontSize: 13, color: '#9AA3BA', marginTop: 2 },
  scroll: {
    alignItems: 'center',
    paddingTop: 18,
    paddingBottom: 110,
    paddingHorizontal: 16,
    backgroundColor: colors.background,
    flexGrow: 1,
  },
  column: { width: '100%', maxWidth: layout.maxWidth },
  card: {
    backgroundColor: colors.surface,
    borderRadius: layout.radiusLg,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  imageBox: {
    height: 170,
    borderRadius: layout.radius,
    borderWidth: 2,
    borderColor: colors.border,
    borderStyle: 'dashed',
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 18,
  },
  imageBoxFilled: {
    borderStyle: 'solid',
    borderColor: colors.border,
    marginBottom: 8,
  },
  image: { width: '100%', height: '100%' },
  imagePrompt: { alignItems: 'center', gap: 6 },
  imagePlaceholder: { ...font.medium, color: colors.inkMid, fontSize: 14 },
  removePhoto: {
    ...font.semibold,
    color: colors.marker,
    fontSize: 13,
    marginBottom: 16,
  },
  sectionLabel: {
    ...font.bold,
    fontSize: 12,
    color: colors.inkSoft,
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  label: {
    ...font.semibold,
    fontSize: 13,
    color: colors.ink,
    marginBottom: 6,
  },
  input: {
    ...font.regular,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 9,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.ink,
    backgroundColor: colors.background,
    marginBottom: 18,
  },
  multiline: { height: 92, textAlignVertical: 'top' },
  mapBox: {
    height: 240,
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  pinRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 22,
    gap: 12,
  },
  pinHint: { ...font.regular, fontSize: 13, color: colors.inkMid, flex: 1 },
  clearPin: { ...font.semibold, color: colors.marker, fontSize: 13 },
  inlineRow: { flexDirection: 'row', gap: 12 },
  inlineField: { flex: 1 },
  error: {
    ...font.semibold,
    color: colors.alert,
    fontSize: 13,
    marginBottom: 12,
    marginTop: -6,
  },
  button: {
    backgroundColor: colors.marker,
    borderRadius: 9,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 2,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { ...font.semibold, color: colors.surface, fontSize: 16 },
  note: {
    ...font.regular,
    fontSize: 13,
    color: colors.inkSoft,
    textAlign: 'center',
    marginTop: 18,
    lineHeight: 19,
  },
  suggestRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  suggestChip: {
    backgroundColor: colors.markerSoft,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  suggestText: { ...font.semibold, fontSize: 13, color: colors.marker },
})