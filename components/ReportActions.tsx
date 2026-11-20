import { useState } from 'react'
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useToast } from '../context/ToastContext'
import { emailReportUrl, shareReport } from '../lib/share'
import { tapLight, tapSuccess, tapWarning } from '../lib/haptics'
import { colors, layout, shadow } from '../theme/colors'
import { font } from '../theme/type'

type Props = {
  reportId: string
  title: string
  description: string
}

// The kit's row of round actions under a listing. Message, email, share.
// The heart is not repeated here because it already sits on the photo above.
const ReportActions = ({ reportId, title, description }: Props) => {
  const { showToast } = useToast()
  const [busy, setBusy] = useState(false)

  // Placeholder. Conversations hang off an approved search request rather
  // than off a report, so there is nothing for this to open yet. Hanzhe owns
  // that part; this is the button it will hook into.
  const onMessage = () => { tapLight(); showToast('Messaging is coming soon') }

  const onEmail = async () => {
    tapLight()
    try {
      await Linking.openURL(emailReportUrl(reportId, title, description))
    } catch {
      tapWarning()
      showToast('No email app is set up on this device')
    }
  }

  const onShare = async () => {
    if (busy) return
    tapLight()
    setBusy(true)
    try {
      const outcome = await shareReport(reportId, title)
      if (outcome === 'shared') tapSuccess()
      if (outcome === 'copied') showToast('Link copied')
      if (outcome === 'failed') { tapWarning(); showToast('Could not share that') }
      // A dismissed sheet says nothing. The person closed it on purpose.
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={styles.row}>
      <Action icon="mail-outline" label="Email" onPress={() => void onEmail()} />
      <Action icon="chatbubble-outline" label="Message" onPress={onMessage} />
      <Action icon="share-social-outline" label="Share" onPress={() => void onShare()} />
    </View>
  )
}

type ActionProps = {
  icon: keyof typeof Ionicons.glyphMap
  label: string
  onPress: () => void
}

const Action = ({ icon, label, onPress }: ActionProps) => (
  <TouchableOpacity
    style={styles.action}
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={label}
  >
    <View style={styles.circle}>
      <Ionicons name={icon} size={20} color={colors.marker} />
    </View>
    {/* The kit labels nothing. Three unlabelled glyphs are a guessing game,
        so each gets a word under it. */}
    <Text style={styles.label}>{label}</Text>
  </TouchableOpacity>
)

export default ReportActions

const styles = StyleSheet.create({
  row: {
    ...shadow.card,
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: layout.radiusLg,
    paddingVertical: 14,
    marginTop: 18,
  },
  action: { flex: 1, alignItems: 'center', gap: 7 },
  circle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.markerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { ...font.semibold, fontSize: 12, color: colors.inkMid },
})
