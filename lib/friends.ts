import { useCallback, useRef, useState } from 'react'
import { supabase } from './supabase'

// AI Citation
// Description: Friend codes and the friends list. All checks also run
// server-side in supabase/migrations/20261114230000_friends.sql; the ones here
// just give instant feedback without a round trip.
// AI Use: Generated with Claude on 2026-11-14.

export type Friend = { id: string; name: string; since: string }

export type AddFriendOutcome = { ok: boolean; message: string }

// Keep in sync with the SQL migration.
export const FRIEND_CODE_LENGTH = 8
export const FRIEND_LIMIT = 200
// 32 characters with no look-alikes: no I, O, 0, or 1.
const FRIEND_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{8}$/

/** Uppercases, drops spaces and dashes, caps at 8 characters. */
export const normalizeFriendCode = (raw: string) =>
    raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, FRIEND_CODE_LENGTH)

/** ABCD2345 -> ABCD-2345, also used live while typing. */
export const formatFriendCode = (raw: string) => {
    const code = normalizeFriendCode(raw)
    return code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code
}

type AddStatus =
    | 'added'
    | 'invalid_code'
    | 'not_found'
    | 'own_code'
    | 'already_friends'
    | 'friend_limit'
    | 'their_friend_limit'
    | 'rate_limited'

type AddResponse = { status: AddStatus; friend_id?: string | null; display_name?: string | null }

type FriendRow = { friend_id: string; display_name: string; since: string }

const addMessage = (status: AddStatus, name?: string | null) => {
    const who = name || 'them'
    switch (status) {
        case 'added':
            return `You and ${name || 'your friend'} are now friends`
        case 'invalid_code':
            return 'Friend codes are 8 letters and numbers, like ABCD-2345.'
        case 'not_found':
            return 'No account uses that code. Double-check it with your friend.'
        case 'own_code':
            return "That's your own code. Share it so friends can add you."
        case 'already_friends':
            return `You're already friends with ${who}.`
        case 'friend_limit':
            return `You've reached the ${FRIEND_LIMIT}-friend limit. Remove someone to add more.`
        case 'their_friend_limit':
            return `${name || 'That person'} has reached the ${FRIEND_LIMIT}-friend limit.`
        case 'rate_limited':
            return 'Too many tries. Wait a few minutes and try again.'
    }
}

const isNotSignedIn = (error: unknown) =>
    typeof error === 'object' && error !== null && 'message' in error && error.message === 'not_signed_in'

/**
 * Friend code + friends list for the signed-in user. Pass null for guests.
 * Nothing loads until refresh() is called (FriendsSection calls it on focus).
 * Screens that only need the list can pass { includeCode: false }.
 */
export const useFriends = (
    userId: string | null | undefined,
    { includeCode = true }: { includeCode?: boolean } = {},
) => {
    const [code, setCode] = useState<string | null>(null)
    const [friends, setFriends] = useState<Friend[]>([])
    const [loading, setLoading] = useState(false)
    // True once the list has loaded successfully, so an empty list means "no friends".
    const [loaded, setLoaded] = useState(false)
    const [error, setError] = useState('')
    // Drops responses from an older request, e.g. after switching accounts.
    const requestId = useRef(0)

    const refresh = useCallback(async () => {
        const id = ++requestId.current
        if (!userId) {
            setCode(null)
            setFriends([])
            setLoaded(false)
            setError('')
            setLoading(false)
            return
        }

        setLoading(true)
        try {
            const [codeRes, listRes] = await Promise.all([
                includeCode ? supabase.rpc('get_my_friend_code') : Promise.resolve(null),
                supabase.rpc('list_friends'),
            ])
            if (id !== requestId.current) return
            if (codeRes?.error) throw codeRes.error
            if (listRes.error) throw listRes.error

            if (codeRes) setCode(codeRes.data as string)
            setLoaded(true)
            setFriends(
                ((listRes.data ?? []) as FriendRow[]).map((row) => ({
                    id: row.friend_id,
                    name: row.display_name,
                    since: row.since,
                })),
            )
            setError('')
        } catch {
            if (id !== requestId.current) return
            setError("Couldn't load your friends. Check your connection and try again.")
        } finally {
            if (id === requestId.current) setLoading(false)
        }
    }, [userId, includeCode])

    const add = useCallback(
        async (raw: string): Promise<AddFriendOutcome> => {
            const normalized = normalizeFriendCode(raw)
            if (!normalized) return { ok: false, message: 'Enter a friend code.' }
            if (!FRIEND_CODE_PATTERN.test(normalized)) {
                return { ok: false, message: addMessage('invalid_code') }
            }
            if (code && normalized === code) return { ok: false, message: addMessage('own_code') }

            try {
                const { data, error } = await supabase.rpc('add_friend', { friend_code: normalized })
                if (error) throw error
                const result = data as AddResponse
                if (result.status === 'added') await refresh()
                return {
                    ok: result.status === 'added',
                    message: addMessage(result.status, result.display_name),
                }
            } catch (error) {
                return {
                    ok: false,
                    message: isNotSignedIn(error)
                        ? 'Sign in to add friends.'
                        : "Couldn't add that friend. Check your connection and try again.",
                }
            }
        },
        [code, refresh],
    )

    /** Removes the friendship both ways. Returns false (and restores the row) on failure. */
    const remove = useCallback(async (friend: Friend) => {
        setFriends((list) => list.filter((f) => f.id !== friend.id))

        const { error } = await supabase.rpc('remove_friend', { friend_user_id: friend.id })
        if (error) {
            setFriends((list) =>
                list.some((f) => f.id === friend.id)
                    ? list
                    : [...list, friend].sort((a, b) => a.name.localeCompare(b.name)),
            )
            return false
        }
        return true
    }, [])

    return { code, friends, loading, loaded, error, refresh, add, remove }
}