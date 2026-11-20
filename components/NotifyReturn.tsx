import { useEffect, useRef, useState } from 'react'
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { supabase } from '../lib/supabase'
import { reportError } from '../lib/reports'
import { useReports } from '../context/ReportsContext'
import { useToast } from '../context/ToastContext'
import { colors, shadow } from '../theme/colors'
import { font } from '../theme/type'

const RETURN_LOCATION = 'Newcomb Hall First-Floor Information Desk'

// The database verifies approved non-owner participation before recording a drop-off.
export default function NotifyReturn({ reportId }: { reportId: string }) {
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inFlight = useRef(false)
  const mounted = useRef(true)
  const { refreshReports } = useReports()
  const { showToast } = useToast()
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  const confirm = async () => {
    if (!selected || inFlight.current) return
    inFlight.current = true
    setSending(true)
    setError(null)
    try {
      const { error: sendError } = await supabase.rpc('confirm_report_dropoff', { report_id_input: reportId })
      if (sendError) throw sendError
      await refreshReports()
      if (mounted.current) {
        setOpen(false)
        setSelected(false)
        showToast('Item marked ready for pickup.')
      }
    } catch (err) {
      if (mounted.current) setError(reportError(err))
    } finally {
      inFlight.current = false
      if (mounted.current) setSending(false)
    }
  }

  return <>
    <TouchableOpacity accessibilityRole="button" style={styles.trigger} onPress={() => setOpen(true)}>
      <Text style={styles.triggerText}>Notify return</Text>
    </TouchableOpacity>
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => { if (!sending) setOpen(false) }}>
      <View style={styles.overlay}>
        <View style={styles.dialog} accessibilityViewIsModal>
          <Text accessibilityRole="header" style={styles.title}>Notify return</Text>
          <Text style={styles.description}>Select where you have already dropped off the item. Confirming ends the active search and shares the location in chat.</Text>
          <TouchableOpacity accessibilityRole="radio" accessibilityState={{ checked: selected, disabled: sending }}
            disabled={sending} onPress={() => setSelected(true)} style={[styles.location, selected && styles.selected]}>
            <Text style={styles.radio}>{selected ? '●' : '○'}</Text>
            <Text style={styles.locationText}>{RETURN_LOCATION}</Text>
          </TouchableOpacity>
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error} Please try again.</Text> : null}
          <View style={styles.actions}>
            <TouchableOpacity accessibilityRole="button" disabled={sending} onPress={() => setOpen(false)} style={styles.cancel}>
              <Text style={styles.triggerText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" disabled={!selected || sending} onPress={() => void confirm()}
              style={[styles.confirm, (!selected || sending) && styles.disabled]}>
              <Text style={styles.confirmText}>{sending ? 'Sending…' : "I've dropped it off"}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  </>
}

const styles = StyleSheet.create({
  trigger: { flex: 1, borderRadius: 9, paddingVertical: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.marker },
  triggerText: { ...font.semibold, color: colors.marker, fontSize: 14 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  dialog: { width: '100%', maxWidth: 420, borderRadius: 16, padding: 22, backgroundColor: colors.surface },
  title: { ...font.bold, fontSize: 21, color: colors.ink },
  description: { ...font.regular, fontSize: 14, lineHeight: 21, color: colors.inkMid, marginTop: 10 },
  location: {
    ...shadow.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 15,
    marginTop: 20,
    borderRadius: 10,
    backgroundColor: colors.surface,
    // Transparent so a state style below can colour this edge without
    // the row changing size when it does.
    borderWidth: 1,
    borderColor: 'transparent',
  },
  selected: { borderColor: colors.marker, backgroundColor: colors.markerSoft },
  radio: { color: colors.marker, fontSize: 21 }, locationText: { ...font.medium, flex: 1, color: colors.ink, fontSize: 15, lineHeight: 22 },
  error: { ...font.regular, color: colors.danger, marginTop: 12 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 22 }, cancel: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  confirm: { flex: 2, backgroundColor: colors.marker, paddingVertical: 14, borderRadius: 9, alignItems: 'center' },
  confirmText: { ...font.semibold, color: colors.surface, fontSize: 14 }, disabled: { opacity: 0.45 },
})
