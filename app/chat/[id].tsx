import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState, FlatList, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { supabase } from '../../lib/supabase'
import Avatar from '../../components/Avatar'
import { ChatMessage, mergeMessages } from '../../lib/chat'
import { fetchChatThread, type ThreadSearch } from '../../lib/messages'
import { reportError } from '../../lib/reports'
import { useReports } from '../../context/ReportsContext'
import { colors } from '../../theme/colors'
import { font } from '../../theme/type'

type Partner = { id: string; name: string; avatar_url: string | null; report_id: string; report_title: string }
type Draft = { clientId: string; body: string }

// Source / AI Citation
// One conversation per person: the messages from every search two people share
// load here as one timeline, with an "About: <item>" label wherever it moves to
// another item. Messages are still saved per search (new ones under the search
// this chat was opened from), so each keeps a record of the item it was about.
// AI Use: Generated with Claude on 2026-11-21
// Prompt: if they join 2x searches same owner they have 2 msgs between them, compress it so if
// already have a chat you no longer have one; keep the msgs as proof

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { userId } = useReports()
  // Remount all private conversation state when switching accounts or requests.
  return <Conversation key={`${userId}:${id}`} requestId={id} userId={userId} />
}

function Conversation({ requestId, userId }: { requestId: string; userId: string | null }) {
  const router = useRouter()
  const [partner, setPartner] = useState<Partner | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState<Draft | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [connected, setConnected] = useState(false)
  const [reload, setReload] = useState(0)
  // Every search shared with this person, oldest first. Empty until loaded.
  const [thread, setThread] = useState<ThreadSearch[]>([])
  // The search requests whose messages belong in this thread. Starts with this
  // one so live messages show before the thread has loaded.
  const threadIds = useRef<Set<string>>(new Set([requestId]))
  const list = useRef<FlatList<ChatMessage>>(null)
  const nearBottom = useRef(true)
  const busy = useRef(false)
  const alive = useRef(false)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const goBack = () => router.canGoBack() ? router.back() : router.replace('/home')

  useFocusEffect(useCallback(() => {
    let active = true
    let syncing = false
    let syncAgain = false
    const sync = async () => {
      if (syncing) { syncAgain = true; return }
      syncing = true
      try {
        if (!userId) throw new Error('Log in to open this conversation.')
        const { data: people, error: partnerError } = await supabase.rpc('chat_partner', { search_request_id: requestId })
        if (partnerError) throw partnerError
        if (!people?.[0]) {
          if (active) { setPartner(null); setMessages([]) }
          throw new Error('This conversation is available only to participants of an approved request.')
        }
        // Every search shared with this person, so they read as one conversation.
        // If that lookup fails, this chat still works on its own search.
        let searches: ThreadSearch[] = []
        try {
          searches = await fetchChatThread(requestId)
        } catch (threadError) {
          console.warn('Could not load the rest of this conversation:', reportError(threadError))
        }
        const ids = searches.some((s) => s.requestId === requestId)
          ? searches.map((s) => s.requestId)
          : [requestId]
        threadIds.current = new Set(ids)
        // Page through saved history, including messages missed during disconnection.
        let offset = 0
        const history: ChatMessage[] = []
        while (active) {
          const { data, error: readError } = await supabase.from('chat_messages').select('*')
            .in('request_id', ids).order('created_at').order('id').range(offset, offset + 199)
          if (readError) throw readError
          history.push(...(data ?? []))
          if (!data || data.length < 200) break
          offset += data.length
        }
        if (active) {
          setPartner(people[0])
          setThread(searches)
          setMessages((previous) => mergeMessages(previous, history))
          setError(null)
        }
      } catch (err) { if (active) setError(reportError(err)) }
      finally {
        syncing = false
        if (active) setLoading(false)
        if (active && syncAgain) { syncAgain = false; void sync() }
      }
    }
    void sync()
    const channel = userId ? supabase.channel(`chat:${requestId}:${userId}`)
      // No per-search filter: the thread spans several searches. Row-level
      // security only delivers chats you're in, and this keeps just this thread's.
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' },
        (payload) => {
          const added = payload.new as ChatMessage
          if (active && threadIds.current.has(added.request_id)) {
            setMessages((previous) => mergeMessages(previous, [added]))
          }
        })
      .subscribe((status) => {
        if (!active) return
        setConnected(status === 'SUBSCRIBED')
        // Subscribe before reconciling history to close the fetch/subscription gap.
        if (status === 'SUBSCRIBED') void sync()
      }) : null
    const appState = AppState.addEventListener('change', (state) => { if (state === 'active') void sync() })
    return () => {
      active = false
      appState.remove()
      if (channel) void supabase.removeChannel(channel)
    }
  }, [requestId, userId, reload]))

  const send = async (retry?: Draft) => {
    const body = retry?.body ?? text.trim()
    if (!userId || !partner || busy.current || !body || body.length > 4000) return
    const draft = retry ?? { body, clientId: `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}` }
    busy.current = true
    setSending(true)
    setError(null)
    try {
      let { data, error: sendError } = await supabase.from('chat_messages').insert({
        request_id: requestId, sender_id: userId, client_id: draft.clientId, body: draft.body,
      }).select().single()
      // A retry after a lost response must reuse the original message, not duplicate it.
      if (sendError?.code === '23505') {
        const result = await supabase.from('chat_messages').select('*').eq('sender_id', userId)
          .eq('client_id', draft.clientId).eq('request_id', requestId).single()
        data = result.data
        sendError = result.error
      }
      if (sendError) throw sendError
      if (alive.current) {
        nearBottom.current = true
        setMessages((previous) => mergeMessages(previous, [data]))
        setText('')
        setFailed(null)
      }
    } catch (err) {
      if (alive.current) { setFailed(draft); setError(reportError(err)) }
    } finally {
      busy.current = false
      if (alive.current) setSending(false)
    }
  }

  // With more than one shared search, label where the chat moves between items.
  const titles = new Map(thread.map((s) => [s.requestId, s.reportTitle]))
  const multiple = thread.length > 1
  // New messages are saved under the search this chat was opened from.
  const currentTitle = titles.get(requestId) ?? partner?.report_title

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.header}>
          <TouchableOpacity accessibilityLabel="Back" onPress={goBack} style={styles.back}>
            <Ionicons name="chevron-back" size={24} color={colors.surface} />
          </TouchableOpacity>
          {/* The shared Avatar already handles the photo, the initial
              fallback and a broken URL, which this screen used to redo by
              hand with its own avatarFailed state. */}
          {partner ? (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => router.push(`/user/${partner.id}`)}
              accessibilityRole="button"
              accessibilityLabel={`View ${partner.name}'s profile`}
            >
              <Avatar uri={partner.avatar_url} name={partner.name} size={42} />
            </TouchableOpacity>
          ) : (
            <Avatar uri={null} name="?" size={42} />
          )}
          <View style={styles.flex}>
            <Text style={styles.name} numberOfLines={1}>{partner?.name || 'Search conversation'}</Text>
            {partner ? <TouchableOpacity onPress={() => router.push(`/item/${partner.report_id}`)}>
              <Text style={styles.subtitle} numberOfLines={1}>
                {partner.report_title}
                {multiple ? ` · +${thread.length - 1} more ${thread.length === 2 ? 'search' : 'searches'}` : ''}
              </Text>
            </TouchableOpacity> : null}
          </View>
        </View>
        {!connected && userId ? <Text style={styles.notice}>Connecting to live updates…</Text> : null}
        {error ? <View style={styles.errorBox}>
          <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
          {!failed ? <TouchableOpacity onPress={() => setReload((value) => value + 1)}><Text style={styles.link}>Retry loading</Text></TouchableOpacity> : null}
        </View> : null}
        <FlatList ref={list} data={messages} keyExtractor={(item) => item.id} style={styles.flex}
          contentContainerStyle={styles.history} keyboardShouldPersistTaps="handled"
          onScroll={({ nativeEvent: e }) => { nearBottom.current = e.contentSize.height - e.layoutMeasurement.height - e.contentOffset.y < 100 }}
          scrollEventThrottle={100}
          onContentSizeChange={() => { if (nearBottom.current) list.current?.scrollToEnd({ animated: false }) }}
          ListEmptyComponent={<Text style={styles.empty}>{loading ? 'Loading conversation…' : partner ? 'Say hello to start the conversation.' : 'No conversation available.'}</Text>}
          renderItem={({ item, index }) => {
            const mine = item.sender_id === userId
            const date = new Date(item.created_at)
            const showDate = index === 0 || date.toDateString() !== new Date(messages[index - 1].created_at).toDateString()
            // Which item this part of the conversation is about.
            const showTopic = multiple && (index === 0 || item.request_id !== messages[index - 1].request_id)
            const topic = titles.get(item.request_id)
            return <View>
              {showDate ? <Text style={styles.date}>{date.toLocaleDateString()}</Text> : null}
              {showTopic && topic ? <View style={styles.topic} accessibilityRole="header">
                <Ionicons name="pricetag-outline" size={12} color={colors.inkMid} />
                <Text style={styles.topicText} numberOfLines={1}>About: {topic}</Text>
              </View> : null}
              <View style={[styles.bubble, mine ? styles.sent : styles.received]}>
                <Text selectable style={[styles.body, mine && styles.sentText]}>{item.body}</Text>
                <Text style={[styles.time, mine && styles.sentText]}>{date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</Text>
              </View>
            </View>
          }} />
        {failed ? <TouchableOpacity disabled={sending} onPress={() => void send(failed)} style={styles.errorBox}>
          <Text style={styles.error}>{sending ? 'Retrying…' : 'Message not confirmed. Tap to retry.'}</Text>
        </TouchableOpacity> : null}
        <View style={styles.composer}>
          <TextInput accessibilityLabel="Message"
            placeholder={multiple && currentTitle ? `Message about ${currentTitle}…` : 'Type a message…'}
            multiline maxLength={4000}
            editable={!!partner && !sending && !failed} value={text} onChangeText={setText} style={styles.input} />
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Send message"
            disabled={!partner || !text.trim() || sending || !!failed} onPress={() => void send()}
            style={[styles.send, (!partner || !text.trim() || sending || !!failed) && styles.disabled]}>
            <Text style={styles.sentText}>{sending ? 'Sending…' : 'Send'}</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background }, flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, backgroundColor: colors.ink },
  back: { paddingVertical: 10 },
  name: { ...font.semibold, color: colors.surface, fontSize: 16 }, subtitle: { ...font.regular, color: colors.headerMuted, fontSize: 12, marginTop: 3 },
  notice: { ...font.regular, fontSize: 12, color: colors.inkSoft, textAlign: 'center', padding: 6 },
  history: { padding: 16, paddingBottom: 24 }, empty: { ...font.regular, color: colors.inkSoft, textAlign: 'center', marginTop: 32 },
  date: { ...font.regular, fontSize: 11, color: colors.inkSoft, textAlign: 'center', marginVertical: 14 },
  // "About: <item>" where the conversation moves to another shared search.
  topic: {
    flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'center', maxWidth: '90%',
    backgroundColor: colors.markerSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, marginVertical: 10,
  },
  topicText: { ...font.semibold, fontSize: 11, color: colors.inkMid },
  bubble: { maxWidth: '83%', padding: 12, borderRadius: 16, marginBottom: 8 },
  sent: { alignSelf: 'flex-end', backgroundColor: colors.ink, borderBottomRightRadius: 4 },
  received: { alignSelf: 'flex-start', backgroundColor: colors.surface, borderBottomLeftRadius: 4 },
  body: { ...font.regular, fontSize: 15, lineHeight: 21, color: colors.ink }, sentText: { color: colors.surface },
  time: { fontSize: 10, color: colors.inkSoft, alignSelf: 'flex-end', marginTop: 5 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, padding: 12, borderTopWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  input: { ...font.regular, flex: 1, minHeight: 44, maxHeight: 120, borderRadius: 12, padding: 12, backgroundColor: colors.background, color: colors.ink },
  send: { backgroundColor: colors.marker, borderRadius: 12, padding: 13 }, disabled: { opacity: 0.45 },
  errorBox: { padding: 10 }, error: { ...font.regular, color: colors.danger, fontSize: 13 }, link: { color: colors.marker, paddingTop: 6 },
})