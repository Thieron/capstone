import { useState } from 'react'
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

// AI Citation
// Description: Lost item report creation screen with a local active items feed
// AI Use: Generated with Claude on 2026-09-21.
// Prompt: "Build the create lost item report screen as front end only, using
// local state so it can be demoed before Supabase is wired up"

type Report = {
  id: string
  title: string
  description: string
  location: string
  imageUri: string | null
  createdAt: Date
}

const ReportScreen = () => {
  const router = useRouter()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [location, setLocation] = useState('')
  const [imageUri, setImageUri] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [reports, setReports] = useState<Report[]>([])

  // Image selection follows the Expo SDK 57 ImagePicker API
  // Source: https://docs.expo.dev/versions/v57.0.0/sdk/imagepicker/
  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.7,
    })

    if (!result.canceled) {
      setImageUri(result.assets[0].uri)
      setError('')
    }
  }

  const submitReport = () => {
    if (!title.trim() || !description.trim()) {
      setError('Please add an item name and a description.')
      return
    }

    const newReport: Report = {
      id: Date.now().toString(),
      title: title.trim(),
      description: description.trim(),
      location: location.trim(),
      imageUri,
      createdAt: new Date(),
    }

    setReports([newReport, ...reports])
    setTitle('')
    setDescription('')
    setLocation('')
    setImageUri(null)
    setError('')
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          <TouchableOpacity style={styles.backRow} onPress={() => router.back()}>
            <Text style={styles.back}>← Back</Text>
          </TouchableOpacity>

          <Text style={styles.heading}>Report a Lost Item</Text>
          <Text style={styles.subheading}>
            Add a photo and a few details so people nearby know what to look for.
          </Text>

          <View style={styles.card}>
            <TouchableOpacity
              style={[styles.imageBox, imageUri ? styles.imageBoxFilled : null]}
              onPress={pickImage}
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
              <TouchableOpacity onPress={() => setImageUri(null)}>
                <Text style={styles.removePhoto}>Remove photo</Text>
              </TouchableOpacity>
            ) : null}

            <Text style={styles.label}>Item name</Text>
            <TextInput
              style={styles.input}
              placeholder="Black AirPods case"
              placeholderTextColor="#9AA0AE"
              value={title}
              onChangeText={setTitle}
            />

            <Text style={styles.label}>Description</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              placeholder="Color, brand, stickers, anything distinctive"
              placeholderTextColor="#9AA0AE"
              value={description}
              onChangeText={setDescription}
              multiline
            />

            <Text style={styles.label}>Last known location</Text>
            <TextInput
              style={styles.input}
              placeholder="Rice Hall, second floor lounge"
              placeholderTextColor="#9AA0AE"
              value={location}
              onChangeText={setLocation}
            />

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <TouchableOpacity style={styles.button} onPress={submitReport}>
              <Text style={styles.buttonText}>Post Report</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.feedHeader}>
            <Text style={styles.feedHeading}>Active Lost Items</Text>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{reports.length}</Text>
            </View>
          </View>

          {reports.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.empty}>
                Nothing reported yet. Your posts will show up here.
              </Text>
            </View>
          ) : (
            reports.map((report) => (
              <View key={report.id} style={styles.reportCard}>
                {report.imageUri ? (
                  <Image
                    source={{ uri: report.imageUri }}
                    style={styles.thumb}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={[styles.thumb, styles.thumbEmpty]}>
                    <Text style={styles.thumbEmptyText}>
                      {report.title.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                )}

                <View style={styles.reportBody}>
                  <Text style={styles.reportTitle}>{report.title}</Text>
                  <Text style={styles.reportText} numberOfLines={2}>
                    {report.description}
                  </Text>
                  <View style={styles.metaRow}>
                    {report.location ? (
                      <Text style={styles.meta}>{report.location}</Text>
                    ) : null}
                    <Text style={styles.meta}>
                      {report.createdAt.toLocaleTimeString([], {
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </Text>
                  </View>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

export default ReportScreen

const NAVY = '#1A1A2E'
const BLUE = '#2F80ED'
const MUTED = '#6B7280'
const BORDER = '#E3E6ED'

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F4F6FA',
  },
  scroll: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 16,
  },
  // Keeps the layout phone sized when the app is opened in a browser
  column: {
    width: '100%',
    maxWidth: 480,
  },
  backRow: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  back: {
    color: MUTED,
    fontSize: 14,
    fontWeight: '500',
  },
  heading: {
    fontSize: 28,
    fontWeight: '700',
    color: NAVY,
    marginTop: 12,
  },
  subheading: {
    fontSize: 14,
    color: MUTED,
    marginTop: 6,
    marginBottom: 20,
    lineHeight: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: BORDER,
    shadowColor: '#0B1220',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  imageBox: {
    height: 170,
    borderRadius: 12,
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
    borderColor: BORDER,
    marginBottom: 8,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imagePrompt: {
    alignItems: 'center',
  },
  imageIcon: {
    fontSize: 28,
    color: BLUE,
    marginBottom: 4,
    fontWeight: '300',
  },
  imagePlaceholder: {
    color: MUTED,
    fontSize: 14,
    fontWeight: '500',
  },
  removePhoto: {
    color: BLUE,
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: NAVY,
    marginBottom: 6,
    letterSpacing: 0.2,
  },
  input: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: NAVY,
    backgroundColor: '#FBFCFE',
    marginBottom: 18,
  },
  multiline: {
    height: 92,
    textAlignVertical: 'top',
  },
  error: {
    color: '#C0392B',
    fontSize: 13,
    marginBottom: 12,
    marginTop: -6,
  },
  button: {
    backgroundColor: BLUE,
    borderRadius: 10,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 2,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  feedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 36,
    marginBottom: 14,
  },
  feedHeading: {
    fontSize: 19,
    fontWeight: '700',
    color: NAVY,
  },
  badge: {
    backgroundColor: '#E6EEFC',
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 2,
    marginLeft: 8,
  },
  badgeText: {
    color: BLUE,
    fontSize: 12,
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    borderStyle: 'dashed',
    padding: 20,
    alignItems: 'center',
  },
  empty: {
    color: MUTED,
    fontSize: 14,
    textAlign: 'center',
  },
  reportCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 12,
    marginBottom: 10,
    alignItems: 'center',
    shadowColor: '#0B1220',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: 10,
    backgroundColor: '#EEF1F6',
  },
  thumbEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbEmptyText: {
    fontSize: 22,
    fontWeight: '700',
    color: '#A7AEBC',
  },
  reportBody: {
    flex: 1,
    marginLeft: 14,
  },
  reportTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: NAVY,
  },
  reportText: {
    fontSize: 14,
    color: '#4B5160',
    marginTop: 3,
    lineHeight: 19,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 6,
    gap: 10,
  },
  meta: {
    fontSize: 12,
    color: '#9AA0AE',
  },
})
