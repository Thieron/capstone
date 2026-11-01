import { useEffect, useRef, useState } from 'react'
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { supabase } from '../lib/supabase'
import { reportError } from '../lib/reports'
import { useToast } from '../context/ToastContext'
import { colors } from '../theme/colors'
import { font } from '../theme/type'

const RETURN_LOCATION = 'Newcomb Hall First-Floor Information Desk'

// Only mounted for the approved requester. Existing chat RLS protects the send.
export default function NotifyReturn({ requestId, userId }: { requestId: string; userId: string }) {
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inFlight = useRef(false)
  const clientId = useRef<string | null>(null)
  const mounted = useRef(true)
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
    // Keep the same ID after a failed/uncertain send, including closing/reopening.
    clientId.current ??= `return-${Date.now()}-${Math.random().toString(36).slice(2)}`
    try {
      const { error: sendError } = await supabase.from('chat_messages').insert({
        request_id: requestId,
        sender_id: userId,
        client_id: clientId.current,
        body: `I found the item. Return location: ${RETURN_LOCATION}.`,
      })
      if (sendError?.code === '23505') {
        const { data, error: lookupError } = await supabase.from('chat_messages').select('id')
          .eq('request_id', requestId).eq('sender_id', userId).eq('client_id', clientId.current).single()
        if (lookupError || !data) throw lookupError ?? sendError
      } else if (sendError) throw sendError
      if (mounted.current) {
        clientId.current = null
        setOpen(false)
        setSelected(false)
        showToast('Return location sent in chat.')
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
          <Text style={styles.description}>Select the return location. Confirming sends this location to the item owner in your chat.</Text>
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
              <Text style={styles.confirmText}>{sending ? 'Sending…' : 'Confirm return'}</Text>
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
  location: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 15, marginTop: 20, borderWidth: 1, borderColor: colors.border, borderRadius: 10 },
  selected: { borderColor: colors.marker, backgroundColor: colors.markerSoft },
  radio: { color: colors.marker, fontSize: 21 }, locationText: { ...font.medium, flex: 1, color: colors.ink, fontSize: 15, lineHeight: 22 },
  error: { ...font.regular, color: colors.danger, marginTop: 12 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 22 }, cancel: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  confirm: { flex: 2, backgroundColor: colors.marker, paddingVertical: 14, borderRadius: 9, alignItems: 'center' },
  confirmText: { ...font.semibold, color: colors.surface, fontSize: 14 }, disabled: { opacity: 0.45 },
})
