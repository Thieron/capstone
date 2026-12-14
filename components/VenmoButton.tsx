import { StyleSheet, Text, TouchableOpacity, Linking } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { formatReward } from '../lib/reward'
import { venmoChargeUrl, venmoPayUrl } from '../lib/venmo'
import { tapLight } from '../lib/haptics'
import { colors } from '../theme/colors'
import { font } from '../theme/type'

// The one place PinIt points at somebody else's product, so it wears
// Venmo's blue rather than any of ours.
//
// Both directions exist because both are real. Normally the person who
// owes sends it, which is 'pay'. 'request' is for when they have gone
// quiet and the finder would rather nudge than nag. Either way the link
// only opens Venmo with the fields filled in; the person tapping still
// confirms there, and PinIt never touches the money.

type Props = {
  mode: 'pay' | 'request'
  handle: string
  cents: number
  itemTitle: string
  /** Who is being paid. Only used by 'pay', where naming them matters. */
  payeeName?: string
}

const VenmoButton = ({ mode, handle, cents, itemTitle, payeeName }: Props) => {
  const amount = formatReward(cents)
  if (!amount) return null

  const label = mode === 'pay'
    ? `Pay ${payeeName ? `${payeeName} ` : ''}${amount} on Venmo`
    : `Request ${amount} on Venmo`

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.button}
      onPress={() => {
        tapLight()
        const url = mode === 'pay'
          ? venmoPayUrl(handle, cents, itemTitle)
          : venmoChargeUrl(handle, cents, itemTitle)
        void Linking.openURL(url)
      }}
    >
      <Ionicons name="logo-venmo" size={18} color={colors.surface} />
      <Text style={styles.text} numberOfLines={1}>{label}</Text>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 10,
    borderRadius: 9,
    paddingVertical: 13,
    paddingHorizontal: 14,
    backgroundColor: '#008CFF',
  },
  text: { ...font.semibold, color: colors.surface, fontSize: 15 },
})

export default VenmoButton
