import { useCallback, useEffect, useRef, useState } from 'react'
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect, useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import Avatar from '../components/Avatar'
import ScreenHeader, { useHeaderScroll } from '../components/ScreenHeader'
import { useReports } from '../context/ReportsContext'
import { useNotifications } from '../context/NotificationsContext'
import { fetchConversations, type Conversation } from '../lib/messages'
import { reportError } from '../lib/reports'
import { tapLight } from '../lib/haptics'
import { colors, layout, shadow } from '../theme/colors'
import { font } from '../theme/type'

// Source / AI Citation
// Messages page: every conversation in one list, so a chat can still be
// reached after its search is over or its notification has been cleared
// (for example, to follow up when an item never turned up at the desk).
// AI Use: Generated with Claude on 2026-11-21
// Prompt: make it easier to see DMs, as of now the only way to see msgs is by
// clicking on the notification or by going to the search. Make a DM page.

// "5m", "3h", "Tue", "Nov 3": the way every messaging app labels a thread.
const when = (date: Date) => {
    const minutes = Math.floor((Date.now() - date.getTime()) / 60000)
    if (minutes < 1) return 'Now'
    if (minutes < 60) return `${minutes}m`
    const hours = Math.floor(minutes / 60)
    if (hours < 24) return `${hours}h`
    if (hours < 24 * 7) return date.toLocaleDateString([], { weekday: 'short' })
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

// Where the search stands, shown next to the item. Nothing while it is live.
const statusOf = (c: Conversation) =>
    c.reportStatus === 'resolved'
        ? 'Recovered'
        : c.reportStatus === 'ready_for_pickup'
            ? 'Ready for pickup'
            : c.reportExpiresAt.getTime() <= Date.now()
                ? 'Search ended'
                : null

const Messages = () => {
    const router = useRouter()
    // No history after a web refresh or deep link, so default back to home.
    const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'))
    const { userId } = useReports()
    const { unreadMessages } = useNotifications()
    const { scrolled, scrollProps } = useHeaderScroll()

    const [conversations, setConversations] = useState<Conversation[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [refreshing, setRefreshing] = useState(false)
    // Ignores a slow response that finishes after a newer one.
    const generation = useRef(0)

    const load = useCallback(async () => {
        const version = ++generation.current
        if (!userId) {
            setConversations([])
            setLoading(false)
            return
        }
        try {
            const rows = await fetchConversations()
            if (version === generation.current) {
                setConversations(rows)
                setError(null)
            }
        } catch (loadError) {
            if (version === generation.current) setError(reportError(loadError))
        } finally {
            if (version === generation.current) setLoading(false)
        }
    }, [userId])

    // Reload whenever the page comes back into view, so your own reply shows
    // after leaving a chat, and poll while it is open.
    useFocusEffect(
        useCallback(() => {
            void load()
            const timer = setInterval(() => { void load() }, 15000)
            return () => clearInterval(timer)
        }, [load]),
    )

    // A new message (count goes up) or a chat being read (count goes down)
    // changes this list, so reload when the unread count moves.
    useEffect(() => {
        void load()
    }, [unreadMessages, load])

    const onPullRefresh = async () => {
        setRefreshing(true)
        try {
            await load()
        } finally {
            setRefreshing(false)
        }
    }

    const open = (c: Conversation) => {
        tapLight()
        router.push(`/chat/${c.requestId}`)
    }

    const renderBody = () => {
        if (!userId) {
            return (
                <View style={styles.emptyCard}>
                    <Ionicons name="chatbubbles-outline" size={28} color={colors.inkSoft} />
                    <Text style={styles.emptyTitle}>Log in to see your messages</Text>
                    <TouchableOpacity style={styles.button} onPress={() => router.replace('/')} accessibilityRole="button">
                        <Text style={styles.buttonText}>Log in</Text>
                    </TouchableOpacity>
                </View>
            )
        }
        if (error && conversations.length === 0) {
            return (
                <TouchableOpacity onPress={() => void load()} accessibilityRole="button">
                    <Text style={styles.error}>Could not load your messages. Tap to retry.</Text>
                </TouchableOpacity>
            )
        }
        if (loading && conversations.length === 0) {
            return <Text style={styles.note}>Loading messages…</Text>
        }
        if (conversations.length === 0) {
            return (
                <View style={styles.emptyCard}>
                    <Ionicons name="chatbubbles-outline" size={28} color={colors.inkSoft} />
                    <Text style={styles.emptyTitle}>No messages yet</Text>
                    <Text style={styles.emptyText}>
                        When you join someone's search, or someone joins yours, your conversation shows up here.
                    </Text>
                </View>
            )
        }
        return conversations.map((c) => {
            const unread = c.unreadCount > 0
            const status = statusOf(c)
            const preview = c.lastBody == null
                ? 'No messages yet. Say hello.'
                : `${c.lastSenderId === userId ? 'You: ' : ''}${c.lastBody}`
            // Two targets, side by side rather than nested: the photo goes
            // to the person, everything else goes to the thread. A touchable
            // inside a touchable renders as nested buttons on web, which
            // React refuses to mount.
            return (
                <View key={c.requestId} style={styles.thread}>
                    <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => router.push(`/user/${c.partnerId}`)}
                        accessibilityRole="button"
                        accessibilityLabel={`View ${c.partnerName}'s profile`}
                    >
                        <Avatar uri={c.partnerAvatar} name={c.partnerName} size={44} />
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={styles.threadBody}
                        activeOpacity={0.7}
                        onPress={() => open(c)}
                        accessibilityRole="button"
                        accessibilityLabel={`${c.partnerName}, ${c.reportTitle}${unread ? `, ${c.unreadCount} unread` : ''}`}
                    >
                        <View style={styles.topLine}>
                            <Text style={[styles.name, unread && styles.nameUnread]} numberOfLines={1}>
                                {c.partnerName}
                            </Text>
                            <Text style={[styles.time, unread && styles.timeUnread]}>{when(c.lastAt)}</Text>
                        </View>
                        {/* The item most recently talked about, and whose it is. */}
                        <View style={styles.itemLine}>
                            <Ionicons
                                name={c.isOwner ? 'person-outline' : 'search-outline'}
                                size={12}
                                color={colors.inkSoft}
                            />
                            <Text style={styles.item} numberOfLines={1}>
                                {c.isOwner ? 'Your item: ' : 'Helping find: '}
                                {c.reportTitle}
                                {status ? ` · ${status}` : ''}
                                {/* One thread per person, so say when it covers more searches. */}
                                {c.searchCount > 1
                                    ? ` · +${c.searchCount - 1} more ${c.searchCount === 2 ? 'search' : 'searches'}`
                                    : ''}
                            </Text>
                        </View>
                        <View style={styles.previewLine}>
                            <Text
                                style={[styles.preview, unread && styles.previewUnread, c.lastBody == null && styles.previewEmpty]}
                                numberOfLines={1}
                            >
                                {preview}
                            </Text>
                            {unread ? (
                                <View style={styles.badge}>
                                    <Text style={styles.badgeText}>{c.unreadCount > 99 ? '99+' : c.unreadCount}</Text>
                                </View>
                            ) : null}
                        </View>
                    </TouchableOpacity>
                </View>
            )
        })
    }

    return (
        <SafeAreaView style={styles.safeArea} edges={['top']}>
            <ScreenHeader
                title="Messages"
                subtitle={unreadMessages > 0 ? `${unreadMessages} unread` : undefined}
                scrolled={scrolled}
                onBack={goBack}
            />
            <ScrollView
                {...scrollProps}
                contentContainerStyle={styles.scroll}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={() => void onPullRefresh()} tintColor={colors.marker}
            colors={[colors.marker]} />
                }
            >
                <View style={styles.column}>{renderBody()}</View>
            </ScrollView>
        </SafeAreaView>
    )
}

export default Messages

const styles = StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.ink },
    scroll: {
        alignItems: 'center',
        paddingTop: 14,
        paddingBottom: 60,
        paddingHorizontal: 16,
        backgroundColor: colors.background,
        flexGrow: 1,
    },
    column: { width: '100%', maxWidth: layout.maxWidth },
    note: { ...font.regular, fontSize: 13, color: colors.inkSoft, textAlign: 'center', marginTop: 24 },
    error: { ...font.medium, fontSize: 13, color: colors.alert, textAlign: 'center', marginTop: 24 },
    emptyCard: {
        backgroundColor: colors.surface,
        borderRadius: layout.radiusLg,
        paddingVertical: 32,
        paddingHorizontal: 24,
        alignItems: 'center',
        marginTop: 8,
    },
    emptyTitle: { ...font.semibold, fontSize: 16, color: colors.ink, marginTop: 10 },
    emptyText: {
        ...font.regular,
        fontSize: 13,
        lineHeight: 19,
        color: colors.inkMid,
        textAlign: 'center',
        marginTop: 4,
    },
    button: {
        backgroundColor: colors.marker,
        borderRadius: 9,
        paddingVertical: 12,
        paddingHorizontal: 28,
        marginTop: 16,
    },
    buttonText: { ...font.semibold, fontSize: 15, color: colors.surface },
    thread: {
        ...shadow.card,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: colors.surface,
        borderRadius: layout.radius,
        padding: 14,
        marginBottom: 9,
    },
    threadBody: { flex: 1, gap: 3 },
    topLine: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
    name: { ...font.semibold, flex: 1, fontSize: 15, color: colors.ink },
    nameUnread: { ...font.bold },
    time: { ...font.regular, fontSize: 12, color: colors.inkSoft },
    timeUnread: { ...font.semibold, color: colors.marker },
    itemLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    item: { ...font.medium, flex: 1, fontSize: 12, color: colors.inkSoft },
    previewLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    preview: { ...font.regular, flex: 1, fontSize: 14, color: colors.inkMid },
    previewUnread: { ...font.semibold, color: colors.ink },
    previewEmpty: { fontStyle: 'italic', color: colors.inkSoft },
    badge: {
        minWidth: 20,
        height: 20,
        paddingHorizontal: 6,
        borderRadius: 10,
        backgroundColor: colors.alert,
        alignItems: 'center',
        justifyContent: 'center',
    },
    badgeText: { ...font.bold, fontSize: 11, color: colors.surface },
})