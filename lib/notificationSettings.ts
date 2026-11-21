// Source / AI Citation
// The Notifications setting on Profile: which notifications reach your phone.
// Stored per account and checked by the database before every push
// (supabase/migrations/20261121160000_notification_settings.sql).
// AI Use: Generated with Claude on 2026-11-21
// Prompt: inside settings add a way to turn notifications on and off, include all off, msg only or all on
import { supabase } from './supabase'

export type PushLevel = 'all' | 'messages' | 'off'

export const PUSH_LEVELS: readonly { key: PushLevel; label: string; hint: string }[] = [
    {
        key: 'all',
        label: 'All on',
        hint: 'Your phone alerts you about messages, join requests and lost items nearby.',
    },
    {
        key: 'messages',
        label: 'Messages only',
        hint: 'Your phone only alerts you about new messages.',
    },
    {
        key: 'off',
        label: 'All off',
        hint: 'No phone alerts. Notifications and Messages in the app still update.',
    },
]

const isPushLevel = (value: unknown): value is PushLevel =>
    value === 'all' || value === 'messages' || value === 'off'

// 'all' until the person changes it, matching how pushes worked before.
export async function fetchPushLevel(): Promise<PushLevel> {
    const { data, error } = await supabase.rpc('get_notification_level')
    if (error) throw error
    return isPushLevel(data) ? data : 'all'
}

export async function savePushLevel(level: PushLevel): Promise<PushLevel> {
    const { data, error } = await supabase.rpc('set_notification_level', { p_level: level })
    if (error) throw error
    return isPushLevel(data) ? data : level
}