import { useState } from 'react'
import {
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
} from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, layout } from '../theme/colors'
import { font } from '../theme/type'

type Props = TextInputProps & {
  label: string
  // Persistent guidance. A placeholder disappears the moment someone types,
  // which is exactly when they still need it.
  hint?: string
  error?: string
}

// Passing secureTextEntry turns on a reveal toggle. Hidden by default, because
// the point of a password field is that someone looking over your shoulder
// cannot read it, but typing one blind on a phone keyboard is how people end
// up locked out.
const FormField = ({ label, hint, error, style, secureTextEntry, ...input }: Props) => {
  const [revealed, setRevealed] = useState(false)
  const isPassword = !!secureTextEntry

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>

      <View style={[styles.wrap, error ? styles.wrapInvalid : null]}>
        <TextInput
          style={[styles.input, style]}
          placeholderTextColor={colors.inkSoft}
          secureTextEntry={isPassword && !revealed}
          {...input}
        />
        {isPassword ? (
          <TouchableOpacity
            onPress={() => setRevealed((value) => !value)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
          >
            <Ionicons
              name={revealed ? 'eye-off-outline' : 'eye-outline'}
              size={19}
              color={colors.inkSoft}
            />
          </TouchableOpacity>
        ) : null}
      </View>

      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  )
}

export default FormField

const styles = StyleSheet.create({
  field: { gap: 7 },
  label: {
    ...font.bold,
    fontSize: 11,
    color: colors.inkMid,
    letterSpacing: 0.8,
  },
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.background,
    borderRadius: layout.radius,
    borderWidth: 1.5,
    borderColor: 'transparent',
    paddingHorizontal: 14,
    minHeight: 50,
  },
  wrapInvalid: { borderColor: colors.alert },
  input: {
    ...font.regular,
    flex: 1,
    // 16px stops mobile Safari zooming into the field on the web build.
    fontSize: 16,
    color: colors.ink,
    paddingVertical: 13,
  },
  hint: { ...font.regular, fontSize: 12, color: colors.inkSoft, lineHeight: 16 },
  error: { ...font.medium, fontSize: 12, color: colors.alert },
})
