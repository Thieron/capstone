import { useEffect, useState } from 'react'
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import {
    FRIEND_CODE_LENGTH,
    formatFriendCode,
    normalizeFriendCode,
    type AddFriendOutcome,
} from '../lib/friends'
import { colors, layout } from '../theme/colors'
import { font } from '../theme/type'

// AI Citation
// Description: Bottom sheet for adding a friend by entering their friend code.
// AI Use: Generated with Claude on 2026-11-14.

type Props = {
    visible: boolean
    onClose: () => void
    /** Resolves with ok: true when added; the parent closes the sheet then. */
    onSubmit: (code: string) => Promise<AddFriendOutcome>
}

const AddFriendSheet = ({ visible, onClose, onSubmit }: Props) => {
    const insets = useSafeAreaInsets()
    const [value, setValue] = useState('')
    const [error, setError] = useState('')
    const [busy, setBusy] = useState(false)
    const [focused, setFocused] = useState(false)

    // Start fresh every time the sheet opens.
    useEffect(() => {
        if (visible) {
            setValue('')
            setError('')
            setBusy(false)
        }
    }, [visible])

    const complete = normalizeFriendCode(value).length === FRIEND_CODE_LENGTH

    const submit = async () => {
        if (busy || !complete) return
        setBusy(true)
        setError('')
        const outcome = await onSubmit(value)
        setBusy(false)
        if (!outcome.ok) setError(outcome.message)
    }

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <KeyboardAvoidingView
                style={styles.fill}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <Pressable
                    style={styles.backdrop}
                    onPress={onClose}
                    accessibilityRole="button"
                    accessibilityLabel="Close"
                />

                <View style={[styles.sheet, { paddingBottom: 20 + insets.bottom }]}>
                    <View style={styles.grabber} />

                    <View style={styles.headRow}>
                        <Text style={styles.title} accessibilityRole="header">
                            Add a friend
                        </Text>
                        <TouchableOpacity
                            style={styles.close}
                            onPress={onClose}
                            hitSlop={8}
                            accessibilityRole="button"
                            accessibilityLabel="Close"
                        >
                            <Ionicons name="close" size={20} color={colors.ink} />
                        </TouchableOpacity>
                    </View>
                    <Text style={styles.sub}>
                        Ask your friend for the code on their Profile tab.
                    </Text>

                    <TextInput
                        style={[
                            styles.input,
                            focused && styles.inputFocused,
                            error ? styles.inputInvalid : null,
                        ]}
                        value={value}
                        onChangeText={(text) => {
                            setValue(formatFriendCode(text))
                            if (error) setError('')
                        }}
                        onFocus={() => setFocused(true)}
                        onBlur={() => setFocused(false)}
                        onSubmitEditing={submit}
                        placeholder="ABCD-2345"
                        placeholderTextColor={colors.inkSoft}
                        autoFocus
                        autoCapitalize="characters"
                        autoCorrect={false}
                        autoComplete="off"
                        spellCheck={false}
                        returnKeyType="done"
                        editable={!busy}
                        accessibilityLabel="Friend code"
                    />

                    {error ? (
                        <View style={styles.errorRow} accessibilityLiveRegion="polite">
                            <Ionicons name="alert-circle" size={15} color={colors.alert} />
                            <Text style={styles.errorText}>{error}</Text>
                        </View>
                    ) : null}

                    <TouchableOpacity
                        style={[styles.button, (!complete || busy) && styles.buttonDisabled]}
                        disabled={!complete || busy}
                        onPress={submit}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: !complete || busy, busy }}
                    >
                        {busy ? <ActivityIndicator size="small" color={colors.surface} /> : null}
                        <Text style={styles.buttonText}>{busy ? 'Adding…' : 'Add friend'}</Text>
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    )
}

export default AddFriendSheet

const styles = StyleSheet.create({
    fill: { flex: 1, justifyContent: 'flex-end' },
    backdrop: {
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        backgroundColor: 'rgba(15, 20, 35, 0.45)',
    },
    sheet: {
        width: '100%',
        maxWidth: layout.maxWidth,
        alignSelf: 'center',
        backgroundColor: colors.surface,
        borderTopLeftRadius: 22,
        borderTopRightRadius: 22,
        paddingHorizontal: 20,
        paddingTop: 10,
        gap: 14,
    },
    grabber: {
        alignSelf: 'center',
        width: 36,
        height: 5,
        borderRadius: 3,
        backgroundColor: colors.border,
        marginBottom: 4,
    },
    headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    title: { ...font.bold, fontSize: 20, color: colors.ink, letterSpacing: -0.3 },
    close: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: colors.background,
        alignItems: 'center',
        justifyContent: 'center',
    },
    sub: { ...font.regular, fontSize: 14, color: colors.inkMid, marginTop: -8 },
    input: {
        ...font.semibold,
        height: 58,
        borderRadius: 12,
        borderWidth: 1.5,
        borderColor: 'transparent',
        backgroundColor: colors.background,
        color: colors.ink,
        fontSize: 22,
        letterSpacing: 4,
        textAlign: 'center',
        outlineWidth: 0,
    },
    inputFocused: { borderColor: colors.ink, backgroundColor: colors.surface },
    inputInvalid: { borderColor: colors.alert },
    errorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -4 },
    errorText: { ...font.medium, flex: 1, fontSize: 13, color: colors.alert },
    button: {
        height: 52,
        borderRadius: 12,
        backgroundColor: colors.marker,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
    },
    buttonDisabled: { opacity: 0.5 },
    buttonText: { ...font.semibold, fontSize: 16, color: colors.surface },
})