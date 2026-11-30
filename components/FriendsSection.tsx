import { useCallback, useEffect, useState } from 'react'
import {
    ActivityIndicator,
    Alert,
    Platform,
    Share,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native'
import { useFocusEffect, useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import AddFriendSheet from './AddFriendSheet'
import Avatar from './Avatar'
import { fetchProfiles, type Profile } from '../lib/profiles'
import { formatFriendCode, useFriends, type Friend } from '../lib/friends'
import { useToast } from '../context/ToastContext'
import { useReports } from '../context/ReportsContext'
import { tapSuccess, tapWarning } from '../lib/haptics'
import { colors, layout, shadow } from '../theme/colors'
import { font } from '../theme/type'

// AI Citation
// Description: Profile section with the user's friend code, an "Add a friend"
// entry point, and the friends list with remove.
// AI Use: Generated with Claude on 2026-11-14.

type Props = {
    /** The signed-in user's id, or null for guests. */
    userId: string | null | undefined
    onSignIn: () => void
}

// Only the web build needs these browser APIs; typed locally so the native
// build doesn't depend on DOM types.
type WebGlobals = {
    navigator?: { clipboard?: { writeText: (text: string) => Promise<void> } }
    confirm?: (message: string) => boolean
}
const web = globalThis as unknown as WebGlobals

const formatSince = (iso: string) => {
    const date = new Date(iso)
    const sameYear = date.getFullYear() === new Date().getFullYear()
    return date.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        ...(sameYear ? {} : { year: 'numeric' }),
    })
}

const FriendsSection = ({ userId, onSignIn }: Props) => {
    const { code, friends, loading, error, refresh, add, remove } = useFriends(userId)
    const { showToast } = useToast()
    const router = useRouter()

    // list_friends reads friend_codes.display_name, which is written when
    // that person last touched their friend code, so it goes stale the
    // moment they rename. The same overlay the feed and the leaderboard use
    // puts the live name and photo on top, falling back to the stored one
    // for anyone the lookup does not return.
    const [profiles, setProfiles] = useState<Map<string, Profile>>(new Map())
    const friendKey = friends.map((f) => f.id).sort().join(',')
    useEffect(() => {
        const ids = friendKey ? friendKey.split(',') : []
        if (!ids.length) return
        let active = true
        fetchProfiles(ids)
            .then((found) => { if (active) setProfiles(found) })
            .catch(() => { /* The stored name stands in. */ })
        return () => { active = false }
    }, [friendKey])
    // Friends-only searches appear or disappear when the friends list changes.
    const { refreshReports } = useReports()
    const [sheetOpen, setSheetOpen] = useState(false)

    // Reload whenever the tab comes into focus: someone may have added you meanwhile.
    useFocusEffect(
        useCallback(() => {
            void refresh()
        }, [refresh]),
    )

    if (!userId) {
        return (
            <View style={styles.card}>
                <View style={styles.guestRow}>
                    <View style={styles.rowIcon}>
                        <Ionicons name="people-outline" size={18} color={colors.marker} />
                    </View>
                    <View style={styles.rowText}>
                        <Text style={styles.rowTitle}>Find things with friends</Text>
                        <Text style={styles.rowSub}>Log in to get your friend code and add friends.</Text>
                    </View>
                </View>
                <View style={styles.divider} />
                <TouchableOpacity style={styles.signInRow} onPress={onSignIn} accessibilityRole="button">
                    <Text style={styles.signInText}>Log in</Text>
                </TouchableOpacity>
            </View>
        )
    }

    const shareCode = async () => {
        if (!code) return
        const pretty = formatFriendCode(code)
        if (Platform.OS === 'web') {
            try {
                await web.navigator?.clipboard?.writeText(pretty)
                showToast('Friend code copied')
            } catch {
                showToast(`Your code is ${pretty}`)
            }
            return
        }
        try {
            await Share.share({ message: `Add me on PinIt with my friend code: ${pretty}` })
        } catch {
            // Dismissed or unavailable; nothing to do.
        }
    }

    const handleAdd = async (raw: string) => {
        const outcome = await add(raw)
        if (outcome.ok) {
            tapSuccess()
            setSheetOpen(false)
            showToast(outcome.message)
            void refreshReports()
        } else {
            tapWarning()
        }
        return outcome
    }

    const doRemove = async (friend: Friend) => {
        const ok = await remove(friend)
        showToast(ok ? `Removed ${friend.name}` : `Couldn't remove ${friend.name}. Try again.`)
        if (ok) void refreshReports()
    }

    const confirmRemove = (friend: Friend) => {
        const message = `Remove ${friend.name} from your friends? You'll need their code to add them again.`
        // Alert buttons don't render on the web build, so use the browser dialog there.
        if (Platform.OS === 'web') {
            if (web.confirm?.(message) ?? true) void doRemove(friend)
            return
        }
        Alert.alert('Remove friend', message, [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Remove', style: 'destructive', onPress: () => void doRemove(friend) },
        ])
    }

    return (
        <View style={styles.wrap}>
            <View style={[styles.card, styles.codeCard]}>
                <View style={styles.codeText}>
                    <Text style={styles.codeLabel}>Your friend code</Text>
                    {code ? (
                        <Text
                            style={styles.code}
                            selectable
                            accessibilityLabel={`Your friend code is ${code.split('').join(' ')}`}
                        >
                            {formatFriendCode(code)}
                        </Text>
                    ) : (
                        <View style={styles.codePlaceholder}>
                            {loading ? <ActivityIndicator size="small" color={colors.inkSoft} /> : null}
                        </View>
                    )}
                    <Text style={styles.codeHint}>Friends add you with this code.</Text>
                </View>
                <TouchableOpacity
                    style={[styles.shareButton, !code && styles.disabled]}
                    disabled={!code}
                    onPress={shareCode}
                    accessibilityRole="button"
                    accessibilityLabel={Platform.OS === 'web' ? 'Copy friend code' : 'Share friend code'}
                >
                    <Ionicons
                        name={Platform.OS === 'web' ? 'copy-outline' : 'share-outline'}
                        size={16}
                        color={colors.surface}
                    />
                    <Text style={styles.shareText}>{Platform.OS === 'web' ? 'Copy' : 'Share'}</Text>
                </TouchableOpacity>
            </View>

            <View style={styles.card}>
                <TouchableOpacity
                    style={styles.row}
                    onPress={() => setSheetOpen(true)}
                    accessibilityRole="button"
                >
                    <View style={styles.rowIcon}>
                        <Ionicons name="person-add-outline" size={18} color={colors.marker} />
                    </View>
                    <Text style={[styles.rowTitle, styles.rowFill]}>Add a friend</Text>
                    <Ionicons name="chevron-forward" size={18} color={colors.inkSoft} />
                </TouchableOpacity>

                {friends.map((friend) => {
                    const profile = profiles.get(friend.id)
                    const name = profile?.displayName ?? friend.name
                    return (
                    <View key={friend.id}>
                        <View style={styles.divider} />
                        <View style={styles.row}>
                            {/* Siblings, not nested. On web both of these
                                render as a button, and a button inside a
                                button is invalid markup that breaks keyboard
                                and screen reader navigation. */}
                            <TouchableOpacity
                                style={styles.rowMain}
                                activeOpacity={0.7}
                                onPress={() => router.push(`/user/${friend.id}`)}
                                accessibilityRole="button"
                                accessibilityLabel={`View ${name}'s profile`}
                            >
                                <Avatar uri={profile?.avatarUrl} name={name} size={36} />
                                <View style={styles.rowText}>
                                    <Text style={styles.rowTitle} numberOfLines={1}>
                                        {name}
                                    </Text>
                                    <Text style={styles.rowSub}>Friends since {formatSince(friend.since)}</Text>
                                </View>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={styles.removeButton}
                                onPress={() => confirmRemove(friend)}
                                hitSlop={8}
                                accessibilityRole="button"
                                accessibilityLabel={`Remove ${name}`}
                            >
                                <Ionicons name="person-remove-outline" size={18} color={colors.inkSoft} />
                            </TouchableOpacity>
                        </View>
                    </View>
                    )
                })}

                {friends.length === 0 && !loading && !error ? (
                    <>
                        <View style={styles.divider} />
                        <Text style={styles.empty}>
                            No friends yet. Share your code, or add a friend with theirs.
                        </Text>
                    </>
                ) : null}
            </View>

            {error ? (
                <View style={styles.errorRow}>
                    <Text style={styles.errorText}>{error}</Text>
                    <TouchableOpacity onPress={() => void refresh()} hitSlop={8} accessibilityRole="button">
                        <Text style={styles.retry}>Retry</Text>
                    </TouchableOpacity>
                </View>
            ) : null}

            <AddFriendSheet
                visible={sheetOpen}
                onClose={() => setSheetOpen(false)}
                onSubmit={handleAdd}
            />
        </View>
    )
}

export default FriendsSection

const styles = StyleSheet.create({
    wrap: { gap: 10 },
    card: {
    ...shadow.card,
        backgroundColor: colors.surface,
        borderRadius: layout.radius,
        paddingHorizontal: 14,
    },
    divider: { height: 1, backgroundColor: colors.border },
    disabled: { opacity: 0.5 },

    // Friend code
    codeCard: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
    codeText: { flex: 1 },
    codeLabel: { ...font.medium, fontSize: 12, color: colors.inkSoft },
    code: {
        ...font.bold,
        fontSize: 24,
        color: colors.ink,
        letterSpacing: 2,
        marginTop: 2,
        fontVariant: ['tabular-nums'],
    },
    codePlaceholder: { height: 32, justifyContent: 'center', alignItems: 'flex-start' },
    codeHint: { ...font.regular, fontSize: 12, color: colors.inkSoft, marginTop: 2 },
    shareButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: colors.marker,
        borderRadius: 999,
        paddingHorizontal: 14,
        height: 38,
    },
    shareText: { ...font.semibold, fontSize: 14, color: colors.surface },

    // Rows
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 10 },
    rowFill: { flex: 1 },
    rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
    rowIcon: {
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: colors.markerSoft,
        alignItems: 'center',
        justifyContent: 'center',
    },
    rowText: { flex: 1, gap: 2 },
    rowTitle: { ...font.semibold, fontSize: 15, color: colors.ink },
    rowSub: { ...font.regular, fontSize: 12, color: colors.inkSoft },
    removeButton: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
    },
    empty: {
        ...font.regular,
        fontSize: 13,
        color: colors.inkSoft,
        paddingVertical: 14,
        lineHeight: 18,
    },

    // Guest
    guestRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
    signInRow: { paddingVertical: 14 },
    signInText: { ...font.semibold, fontSize: 14, color: colors.marker },

    errorRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    errorText: { ...font.medium, flex: 1, fontSize: 12, color: colors.alert },
    retry: { ...font.semibold, fontSize: 13, color: colors.marker },
})