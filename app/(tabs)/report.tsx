import { useRef, useState } from 'react'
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
import * as ImagePicker from 'expo-image-picker'
import CampusMap from '../../components/CampusMap'
import { useReports } from '../../context/ReportsContext'
import type { Coordinate } from '../../lib/campus'
import { reportError } from '../../lib/reports'
import { useToast } from '../../context/ToastContext'
import { tapSuccess, tapWarning } from '../../lib/haptics'
import { colors, layout } from '../../theme/colors'

// AI Citation
// Description: Lost item report creation screen
// AI Use: Generated with Claude on 2026-09-21, updated 2026-09-23 to write
// into the shared reports context and confirm posting with a toast.
// Updated with Claude on 2026-10-20 to add a tap-to-place map pin and
// optional building, floor, and room fields.

const ReportScreen = () => {
  const router = useRouter()
  const { addReport } = useReports()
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
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          <Text style={styles.heading}>Report a Lost Item</Text>
          <Text style={styles.subheading}>
            Add a photo and a few details so people nearby know what to look for.
          </Text>

          <View style={styles.card}>
            <TouchableOpacity
              style={[styles.imageBox, imageUri ? styles.imageBoxFilled : null]}
              disabled={saving} onPress={pickImage}
            >
              {imageUri ? (
                <Image source={{ uri: imageUri }} style={styles.image} resizeMode="cover" />
              ) : (
                <View style={styles.imagePrompt}>
                  <Text style={styles.imageIcon}>+</Text>
                  <Text style={styles.imagePlaceholder}>Add a photo</Text>
                </View>
              )}
            </TouchableOpacity>

            {imageUri ? (
              <TouchableOpacity disabled={saving} onPress={() => { setImageUri(null); setImageBase64(null) }}>
                <Text style={styles.removePhoto}>Remove photo</Text>
              </TouchableOpacity>
            ) : null}

            <Text style={styles.label}>Item name</Text>
            <TextInput editable={!saving}
              style={styles.input}
              placeholder="Black AirPods case"
              placeholderTextColor={colors.faint}
              value={title}
              onChangeText={setTitle}
            />

            <Text style={styles.label}>Description</Text>
            <TextInput editable={!saving}
              style={[styles.input, styles.multiline]}
              placeholder="Color, brand, stickers, anything distinctive"
              placeholderTextColor={colors.faint}
              value={description}
              onChangeText={setDescription}
              multiline
            />

            <Text style={styles.label}>Last known location</Text>
            <TextInput editable={!saving}
              style={styles.input}
              placeholder="Rice Hall, second floor lounge"
              placeholderTextColor={colors.faint}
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

            <Text style={styles.label}>Building (optional)</Text>
            <TextInput editable={!saving}
              style={styles.input}
              placeholder="Rice Hall"
              placeholderTextColor={colors.faint}
              value={building}
              onChangeText={setBuilding}
              maxLength={100}
            />

            <View style={styles.inlineRow}>
              <View style={styles.inlineField}>
                <Text style={styles.label}>Floor (optional)</Text>
                <TextInput editable={!saving}
                  style={styles.input}
                  placeholder="2"
                  placeholderTextColor={colors.faint}
                  value={floor}
                  onChangeText={setFloor}
                  maxLength={20}
                />
              </View>
              <View style={styles.inlineField}>
                <Text style={styles.label}>Room (optional)</Text>
                <TextInput editable={!saving}
                  style={styles.input}
                  placeholder="120"
                  placeholderTextColor={colors.faint}
                  value={room}
                  onChangeText={setRoom}
                  maxLength={20}
                />
              </View>
            </View>

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <TouchableOpacity style={styles.button} disabled={saving} onPress={submitReport}>
              <Text style={styles.buttonText}>{saving ? 'Saving…' : 'Post Report'}</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.note}>
            Your report stays active for 24 hours. You can extend or resolve it from
            the My Reports tab.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

export default ReportScreen

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scroll: {
    alignItems: 'center',
    paddingTop: 24,
    paddingBottom: 110,
    paddingHorizontal: 16,
  },
  column: { width: '100%', maxWidth: layout.maxWidth },
  heading: { fontSize: 26, fontWeight: '700', color: colors.navy },
  subheading: {
    fontSize: 14,
    color: colors.muted,
    marginTop: 4,
    marginBottom: 20,
    lineHeight: 20,
  },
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
    borderColor: '#DCE1EB',
    borderStyle: 'dashed',
    backgroundColor: '#FAFBFD',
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
  imagePrompt: { alignItems: 'center' },
  imageIcon: { fontSize: 28, color: colors.blue, marginBottom: 4, fontWeight: '300' },
  imagePlaceholder: { color: colors.muted, fontSize: 14, fontWeight: '500' },
  removePhoto: {
    color: colors.blue,
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.navy,
    marginBottom: 6,
    letterSpacing: 0.2,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.navy,
    backgroundColor: '#FBFCFE',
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
    marginBottom: 18,
  },
  pinHint: { fontSize: 13, color: colors.muted, flex: 1 },
  clearPin: { color: colors.blue, fontSize: 13, fontWeight: '500' },
  inlineRow: { flexDirection: 'row', gap: 12 },
  inlineField: { flex: 1 },
  error: { color: colors.danger, fontSize: 13, marginBottom: 12, marginTop: -6 },
  button: {
    backgroundColor: colors.blue,
    borderRadius: 10,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 2,
  },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  note: {
    fontSize: 13,
    color: colors.faint,
    textAlign: 'center',
    marginTop: 20,
    lineHeight: 19,
  },
})