// Source / AI Citation
// Data for the Messages page: every conversation the signed-in user is part of,
// and marking a conversation's message notifications read while it is open.
// Both run as database functions (supabase/migrations/20261121120000_messages_inbox.sql)
// so finished searches stay reachable and nobody sees a chat they aren't in.
// AI Use: Generated with Claude on 2026-11-21
// Prompt: make a DM page, and make it so if you look at the msg on the app it clears the notification
import { supabase } from './supabase'

// The notification type the notify_chat_message() trigger creates for each message.
export const CHAT_MESSAGE_TYPE = 'chat_message'

export type ConversationRow = {
    request_id: string
    report_id: string
    report_title: string
    report_status: 'active' | 'ready_for_pickup' | 'resolved'
    report_expires_at: string
    is_owner: boolean
    partner_id: string
    partner_name: string
    partner_avatar: string | null
    last_body: string | null
    last_sender_id: string | null
    last_at: string
    unread_count: number
    // How many searches you share with this person (one thread covers them all).
    search_count: number
}

export type Conversation = ReturnType<typeof toConversation>

export function toConversation(row: ConversationRow) {
    return {
        // The chat screen's id (app/chat/[id]) is the search request's id.
        requestId: row.request_id,
        reportId: row.report_id,
        reportTitle: row.report_title,
        reportStatus: row.report_status,
        reportExpiresAt: new Date(row.report_expires_at),
        isOwner: row.is_owner,
        partnerId: row.partner_id,
        partnerName: row.partner_name,
        partnerAvatar: row.partner_avatar,
        // Null until someone sends the first message.
        lastBody: row.last_body,
        lastSenderId: row.last_sender_id,
        lastAt: new Date(row.last_at),
        unreadCount: row.unread_count ?? 0,
        searchCount: row.search_count ?? 1,
    }
}

// Source / AI Citation
// One conversation per person: every search two people share shows as a single
// thread. Messages stay stored per search, so each one keeps the item it was about.
// AI Use: Generated with Claude on 2026-11-21
// Prompt: if they join 2x searches same owner they have 2 msgs between them, compress it into one
export type ThreadSearchRow = {
    request_id: string
    report_id: string
    report_title: string
    report_status: 'active' | 'ready_for_pickup' | 'resolved'
    i_own_report: boolean
    joined_at: string
}

export type ThreadSearch = ReturnType<typeof toThreadSearch>

export function toThreadSearch(row: ThreadSearchRow) {
    return {
        requestId: row.request_id,
        reportId: row.report_id,
        reportTitle: row.report_title,
        reportStatus: row.report_status,
        iOwnReport: row.i_own_report,
        joinedAt: new Date(row.joined_at),
    }
}

// Every search the two people in this chat share, oldest first. The chat
// screen loads messages for all of them so they read as one conversation.
export async function fetchChatThread(requestId: string) {
    const { data, error } = await supabase.rpc('chat_thread', { p_request_id: requestId })
    if (error) throw error
    return ((data ?? []) as ThreadSearchRow[]).map(toThreadSearch)
}

// Newest activity first, including searches that have ended.
export async function fetchConversations() {
    const { data, error } = await supabase.rpc('my_conversations')
    if (error) throw error
    return ((data ?? []) as ConversationRow[]).map(toConversation)
}

// Marks that conversation's chat_message notifications read. Returns the ids
// it changed so the badge can drop straight away.
export async function markChatRead(requestId: string) {
    const { data, error } = await supabase.rpc('mark_chat_read', { p_request_id: requestId })
    if (error) throw error
    return (data ?? []) as string[]
}