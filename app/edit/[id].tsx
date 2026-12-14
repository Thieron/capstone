import { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useLocalSearchParams, useRouter } from 'expo-router'
import FormField from '../../components/FormField'
import ScreenHeader from '../../components/ScreenHeader'
import { useReports } from '../../context/ReportsContext'
import { supabase } from '../../lib/supabase'
import { parseReward, REWARD_MAX_LABEL } from '../../lib/reward'
import { parseHandle } from '../../lib/venmo'
import { tapLight, tapSuccess } from '../../lib/haptics'
import { colors, layout } from '../../theme/colors'
import { font } from '../../theme/type'

// Correcting a report you already posted. Deliberately narrow: the wording
// and the reward, and nothing that changes who was told about this item.
// Where it was lost, what kind of report it is and the photo all stay as
// posted, because people were notified on the strength of those.
const EditReport = () => {
  const router = useRouter()
  const { id } = useLocalSearchParams<{ id: string }>()
  const { getReport, editReport, userId } = useReports()
  const report = getReport(id)

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/mine'))

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [reward, setReward] = useState('')
  const [venmo, setVenmo] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Fill the form once, from the report, and then leave it alone. Refilling
  // on every render would overwrite whatever is being typed.
  useEffect(() => {
    if (!report || loaded) return
    setTitle(report.title)
    setDescription(report.description)
    setReward(report.rewardCents ? String(report.rewardCents / 100) : '')
    setLoaded(true)
  }, [report, loaded])

  // The handle lives in its own table, so it needs its own read.
  useEffect(() => {
    let active = true
    if (!report?.rewardCents) return
    supabase
      .from('report_payouts')
      .select('venmo_handle')
      .eq('report_id', report.id)
      .maybeSingle()
      .then(({ data }) => { if (active && data?.venmo_handle) setVenmo(data.venmo_handle) })
    return () => { active = false }
  }, [report?.id, report?.rewardCents])

  const rewardParsed = parseReward(reward)
  const handleParsed = parseHandle(venmo)
  const invalid =
    !title.trim() || !description.trim() || !!rewardParsed.error || !!handleParsed.error

  const save = async () => {
    if (invalid || saving) return
    setSaving(true)
    setError(null)
    try {
      await editReport(id, {
        title: title.trim(),
        description: description.trim(),
        rewardCents: rewardParsed.cents,
        venmoHandle: rewardParsed.cents ? handleParsed.handle : null,
      })
      tapSuccess()
      goBack()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your changes.')
    } finally {
      setSaving(false)
    }
  }

  // Three ways this screen has nothing to show, each with its own answer.
  const blocked =
    !report ? 'That report is no longer here.'
      : report.ownerId !== userId ? 'Only the person who posted this can edit it.'
        : report.status === 'resolved' ? 'This report is marked recovered, so it can no longer be edited.'
          : null

  if (blocked) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="Edit report" onBack={goBack} />
        <View style={styles.body}>
          <Text style={styles.blocked}>{blocked}</Text>
        </View>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader title="Edit report" subtitle="Fix the wording or the reward" onBack={goBack} />

      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag"
      >
        <View style={styles.column}>
          <FormField
            label="ITEM NAME"
            value={title}
            onChangeText={setTitle}
            editable={!saving}
            hint="What someone would call it if they picked it up."
          />

          <FormField
            label="DESCRIPTION"
            value={description}
            onChangeText={setDescription}
            editable={!saving}
            multiline
            numberOfLines={4}
            hint="Details only the owner would know make it yours."
          />

          <FormField
            label="REWARD"
            value={reward}
            onChangeText={setReward}
            editable={!saving}
            placeholder="25"
            keyboardType="decimal-pad"
            error={rewardParsed.error ?? undefined}
            hint={`Optional, up to ${REWARD_MAX_LABEL}. You can raise it any time, but you cannot lower it once you have approved someone.`}
          />

          {rewardParsed.cents ? (
            <FormField
              label="VENMO"
              value={venmo}
              onChangeText={setVenmo}
              editable={!saving}
              placeholder="your-venmo-username"
              autoCapitalize="none"
              autoCorrect={false}
              error={handleParsed.error ?? undefined}
              hint="Only people you approve can see this. Clear it to take the button away."
            />
          ) : null}

          {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}

          <TouchableOpacity
            style={[styles.primary, (invalid || saving) && styles.disabled]}
            onPress={() => { tapLight(); void save() }}
            disabled={invalid || saving}
            accessibilityRole="button"
          >
            {saving ? <ActivityIndicator size="small" color={colors.surface} /> : null}
            <Text style={styles.primaryText}>{saving ? 'Saving…' : 'Save changes'}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.ink },
  body: { flex: 1, backgroundColor: colors.surface },
  scroll: { alignItems: 'center', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 40 },
  column: { width: '100%', maxWidth: layout.maxWidth, gap: 18 },
  blocked: { ...font.regular, fontSize: 15, color: colors.inkMid, padding: 24, textAlign: 'center' },
  error: { ...font.medium, fontSize: 13, color: colors.alert },
  primary: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.marker,
    borderRadius: layout.radius,
    paddingVertical: 16,
    marginTop: 4,
  },
  primaryText: { ...font.semibold, fontSize: 16, color: colors.surface },
  disabled: { opacity: 0.6 },
})

export default EditReport
