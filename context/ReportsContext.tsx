import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, ReactNode } from 'react'
import { toSearchRequest } from '../lib/searchRequests'
import { fetchProfiles, type Profile } from '../lib/profiles'
import { supabase } from '../lib/supabase'
import { reportError, toReport, uploadReportPhoto, type ReportRow } from '../lib/reports'
import { cancelExpiryReminder, syncExpiryReminder } from '../lib/expiryReminder'
import { fetchLeaderboard, type LeaderboardRow } from '../lib/xp'
import { SEARCH_RADIUS, clampRadius } from '../lib/searchRadius'

export type Report = {
  returnLocation: string | null
  droppedOffBy: string | null
  ownerId: string
  /** Live from public.user_profiles, falling back to the stored snapshot. */
  ownerName: string
  ownerAvatarUrl?: string | null
  id: string
  title: string
  description: string
  location: string
  latitude: number | null
  longitude: number | null
  building: string | null
  floor: string | null
  room: string | null
  imageUri: string | null
  createdAt: Date
  expiresAt: Date
  /** Set once the owner has used their single 24 hour extension. */
  extendedAt: Date | null
  /** Reward the poster promised, in cents. Null when none is offered. */
  rewardCents: number | null
  status: 'active' | 'ready_for_pickup' | 'resolved'
  /** Meters around the pin that get notified (search_radius_m). */
  searchRadius: number
  /** Who can see it: 'friends' is enforced by row-level security. */
  visibility: 'public' | 'friends'
  /** Whether the owner approves each join request ("Request to Join"). */
  requiresApproval: boolean
  /** 'lost' is someone missing an item, 'found' is someone holding one. */
  kind: 'lost' | 'found'
}

export type JoinRequest = {
  id: string
  reportId: string
  requesterId: string
  /** Live from public.user_profiles, falling back to the stored snapshot. */
  requesterName: string
  requesterAvatarUrl?: string | null
  status: 'pending' | 'approved' | 'declined'
  createdAt: Date
}

type NewReportInput = {
  imageBase64?: string | null
  title: string
  description: string
  location: string
  latitude?: number | null
  longitude?: number | null
  building?: string | null
  floor?: string | null
  room?: string | null
  imageUri: string | null
  visibility?: 'public' | 'friends'
  /** Meters around the pin; snapped to 50-200 in steps of 25 (lib/searchRadius.ts). */
  searchRadius?: number
  /** True for "Request to Join": the owner approves each helper. */
  requiresApproval?: boolean
  /** Reward promised, in whole cents, 100 to 20000. Lost reports only. */
  rewardCents?: number | null
  venmoHandle?: string | null
  /** Defaults to 'lost'. A 'found' report is born ready for pickup. */
  kind?: 'lost' | 'found'
  /** Where a found item is right now. Required by the database for 'found'. */
  returnLocation?: string
}

type ReportsContextType = {
  userId: string | null
  requestsLoading: boolean
  requestsError: string | null
  refreshRequests: () => Promise<void>
  myReports: Report[]
  loading: boolean
  loadError: string | null
  refreshReports: () => Promise<void>
  reports: Report[]
  activeReports: Report[]
  /** XP totals from the ledger, the same for every viewer. */
  leaderboard: LeaderboardRow[]
  requests: JoinRequest[]
  addReport: (input: NewReportInput) => Promise<void>
  editReport: (
    id: string,
    changes: { title: string; description: string; rewardCents: number | null; venmoHandle: string | null },
  ) => Promise<void>
  reopenReport: (id: string) => Promise<void>
  deleteReport: (id: string) => Promise<void>
  resolveReport: (id: string) => Promise<void>
  extendReport: (id: string) => Promise<void>
  getReport: (id: string) => Report | undefined
  requestToJoin: (reportId: string) => Promise<void>
  approveRequest: (requestId: string) => Promise<void>
  declineRequest: (requestId: string) => Promise<void>
  requestsForReport: (reportId: string) => JoinRequest[]
  pendingCount: number
}

const ReportsContext = createContext<ReportsContextType | null>(null)

const ONE_DAY = 24 * 60 * 60 * 1000

export function ReportsProvider({ children }: { children: ReactNode }) {
  const [reports, setReports] = useState<Report[]>([])
  // The XP ledger, fetched once here rather than recomputed on four screens.
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([])
  const [requests, setRequests] = useState<JoinRequest[]>([])
  // Everyone whose name or photo is on screen right now.
  const [profiles, setProfiles] = useState<Map<string, Profile>>(new Map())

  const [userId, setUserId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [requestsLoading, setRequestsLoading] = useState(true)
  const [requestsError, setRequestsError] = useState<string | null>(null)
  const requestGeneration = useRef(0)
  const generation = useRef(0)
  const currentUser = useRef<string | null | undefined>(undefined)

  const refreshReports = useCallback(async () => {
    const version = ++generation.current
    setLoading(true)
    setLoadError(null)
    try {
      const { data, error } = await supabase.from('lost_reports').select('*').order('created_at', { ascending: false })
      if (error) throw error
      if (version === generation.current) setReports((data ?? []).map(toReport))
      // Guests cannot read xp_events, so a failure here leaves the ledger
      // empty rather than taking the reports down with it.
      void fetchLeaderboard()
        .then((rows) => { if (version === generation.current) setLeaderboard(rows) })
        .catch(() => { if (version === generation.current) setLeaderboard([]) })
    } catch (error) {
      if (version === generation.current) setLoadError(reportError(error))
    } finally {
      if (version === generation.current) setLoading(false)
    }
  }, [])

  const refreshRequests = useCallback(async () => {
    const version = ++requestGeneration.current
    const account = currentUser.current
    if (!account) {
      setRequests([])
      setRequestsLoading(false)
      setRequestsError(null)
      return
    }
    setRequestsLoading(true)
    try {
      const { data, error } = await supabase.from('search_requests').select('*').order('created_at', { ascending: false })
      if (error) throw error
      if (version === requestGeneration.current && account === currentUser.current) {
        setRequests((data ?? []).map(toSearchRequest))
        setRequestsError(null)
      }
    } catch (error) {
      if (version === requestGeneration.current) setRequestsError(reportError(error))
    } finally {
      if (version === requestGeneration.current) setRequestsLoading(false)
    }
  }, [])

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user.id ?? null
      if (currentUser.current === nextUser) return
      currentUser.current = nextUser
      ++generation.current
      ++requestGeneration.current
      setUserId(nextUser)
      setReports([])
      setRequests([])
      setRequestsError(null)
      setRequestsLoading(true)
      setLoading(true)
      // Run queries outside the auth callback to avoid holding the auth lock.
      clearTimeout(timer)
      timer = setTimeout(() => { void refreshReports(); void refreshRequests() }, 0)
    })
    return () => {
      subscription.unsubscribe()
      clearTimeout(timer)
      ++generation.current
      ++requestGeneration.current
      currentUser.current = undefined
    }
  }, [refreshReports, refreshRequests])

  // Source / AI Citation
  // Live updates for lost reports so other people's new reports reach the feed, map and search zone check without a refresh
  // AI Use: Generated with Claude on 2026-11-20
  // Prompt: search zone notifications only fire after refreshing so the new report shows up make new reports appear live
  useEffect(() => {
    const channel = supabase
      .channel(`lost_reports:${userId ?? 'guest'}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'lost_reports' },
        (payload) => {
          const added = toReport(payload.new as ReportRow)
          // Own reports also arrive through refreshReports, so drop any copy first.
          setReports((previous) => [added, ...previous.filter((r) => r.id !== added.id)])
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'lost_reports' },
        (payload) => {
          const changed = toReport(payload.new as ReportRow)
          setReports((previous) => previous.some((r) => r.id === changed.id)
            ? previous.map((r) => r.id === changed.id ? changed : r)
            // Not in the list yet, e.g. it was just made visible to this user.
            : [changed, ...previous])
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'lost_reports' },
        (payload) => {
          // Deletes only carry the primary key.
          const id = (payload.old as { id?: string }).id
          if (id) setReports((previous) => previous.filter((r) => r.id !== id))
        }
      )
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [userId])

  const addReport = async (input: NewReportInput) => {
    const owner = currentUser.current
    if (!owner) throw new Error('Sign in to post a lost report.')
    if (input.imageUri && !input.imageBase64) throw new Error('Please select your photo again.')
    let imagePath: string | null = null
    if (input.imageBase64) imagePath = await uploadReportPhoto(owner, input.imageBase64)
    try {
      if (owner !== currentUser.current) throw new Error('Your account changed. Please try again.')
      const { data, error } = await supabase.from('lost_reports').insert({
        owner_id: owner,
        title: input.title,
        description: input.description,
        location: input.location,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        building: input.building?.trim() || null,
        floor: input.floor?.trim() || null,
        room: input.room?.trim() || null,
        image_path: imagePath,
        // 'friends' hides the report from non-friends via row-level security
        // (supabase/migrations/20261114231500_friends_only_reports.sql).
        visibility: input.visibility ?? 'public',
        // Chosen with the slider on the Report screen. Added with Claude on 2026-11-20.
        search_radius_m: clampRadius(input.searchRadius ?? SEARCH_RADIUS.default),
        // False lets join requests through without the owner approving them.
        // Defaults to true, the original behavior. Added with Claude on 2026-11-20.
        requires_approval: input.requiresApproval ?? true,
        // Displayed only. The app never holds or moves the money, and a
        // database trigger refuses a reward on a found report. #22.
        reward_cents: input.rewardCents ?? null,
        // A found report is born ready for pickup. status, dropped_off_by and
        // dropped_off_at are set by a database trigger rather than sent from
        // here, so a client cannot post straight into 'resolved' or credit a
        // drop-off to somebody else. Added with Claude on 2026-11-27.
        kind: input.kind ?? 'lost',
        return_location: input.returnLocation?.trim() || null,
      }).select().single()
      if (error) throw error

      // Its own table, so the handle is not in the row the whole feed
      // reads. Written after the report because it keys off the new id.
      // A failure here leaves a posted report with no Venmo button, which
      // is why the message says so rather than pretending nothing happened.
      if (input.venmoHandle) {
        const { error: payoutError } = await supabase
          .from('report_payouts')
          .insert({ report_id: data.id, venmo_handle: input.venmoHandle })
        if (payoutError) {
          throw new Error('Your report posted, but the Venmo username did not save.')
        }
      }

      if (owner === currentUser.current) {
        setReports((previous) => [toReport(data), ...previous.filter((report) => report.id !== data.id)])
        // Reminds the owner a few hours before the search expires. Found
        // reports are skipped inside, since they have no clock.
        void syncExpiryReminder(toReport(data))
        // Reload after saving so a pending initial fetch cannot erase this report.
        await refreshReports()
      }
    } catch (error) {
      if (imagePath) await supabase.storage.from('report-photos').remove([imagePath]).catch(() => { })
      throw error
    }
  }

  /**
   * Owner edits to a posted report. Only the three columns the database
   * grants, so a bug here cannot quietly rewrite status or the expiry.
   * The Venmo handle is a separate table and so a separate write.
   */
  const editReport = async (
    id: string,
    changes: { title: string; description: string; rewardCents: number | null; venmoHandle: string | null },
  ) => {
    const owner = currentUser.current
    if (!owner) throw new Error('Sign in to edit your report.')

    const { data, error } = await supabase
      .from('lost_reports')
      .update({
        title: changes.title,
        description: changes.description,
        reward_cents: changes.rewardCents,
      })
      .eq('id', id)
      .eq('owner_id', owner)
      .select()
      .maybeSingle()
    if (error) throw error
    if (!data) throw new Error('That report is no longer yours to edit.')

    // Dropping the reward deletes the handle in the database already, so
    // only the cases where a handle should exist are handled here.
    if (changes.rewardCents && changes.venmoHandle) {
      const { error: payoutError } = await supabase
        .from('report_payouts')
        .upsert({ report_id: id, venmo_handle: changes.venmoHandle }, { onConflict: 'report_id' })
      if (payoutError) throw new Error('Saved, but the Venmo username did not.')
    } else if (changes.rewardCents && !changes.venmoHandle) {
      const { error: payoutError } = await supabase
        .from('report_payouts').delete().eq('report_id', id)
      if (payoutError) throw new Error('Saved, but the Venmo username did not come off.')
    }

    if (owner === currentUser.current) {
      setReports((previous) => previous.map((report) => report.id === id ? toReport(data) : report))
      await refreshReports()
    }
  }

  const updateReport = async (id: string, changes: { status?: 'resolved'; expires_at?: string }) => {
    const owner = currentUser.current
    if (!owner) throw new Error('Sign in to update your report.')
    const { data, error } = await supabase.from('lost_reports').update(changes)
      .eq('id', id).eq('owner_id', owner).select().single()
    if (error) throw error
    if (owner === currentUser.current) {
      setReports((previous) => previous.map((report) => report.id === id ? toReport(data) : report))
      // Extending moves the reminder, resolving cancels it.
      void syncExpiryReminder(toReport(data))
      await refreshReports()
    }
  }

  const deleteReport = async (id: string) => {
    const owner = currentUser.current
    if (!owner || reports.find((report) => report.id === id)?.ownerId !== owner) {
      throw new Error('Only the owner can delete this report.')
    }
    const { data, error } = await supabase.from('lost_reports').delete()
      .eq('id', id).eq('owner_id', owner).select('id, image_path').single()
    if (error) throw error
    if (owner === currentUser.current) {
      ++generation.current
      ++requestGeneration.current
      // Nothing left to remind anyone about.
      void cancelExpiryReminder(id)
      setReports((previous) => previous.filter((report) => report.id !== id))
      setRequests((previous) => previous.filter((request) => request.reportId !== id))
      setLoading(false)
      setRequestsLoading(false)
      await refreshReports()
    }
    // Storage is separate from the database cascade. A cleanup failure must not
    // report the already-committed deletion as failed.
    if (data.image_path && owner === currentUser.current) {
      try {
        const { error: photoError } = await supabase.storage.from('report-photos').remove([data.image_path])
        if (photoError) console.warn('Deleted report photo cleanup failed', photoError.message)
      } catch { console.warn('Deleted report photo cleanup failed') }
    }
  }

  const reopenReport = async (id: string) => {
    if (!currentUser.current || reports.find((r) => r.id === id)?.ownerId !== currentUser.current) {
      throw new Error('Only the owner can reopen this search.')
    }
    const { error } = await supabase.rpc('reopen_report_search', { report_id_input: id })
    if (error) throw error
    await refreshReports()
    // Reopening starts a fresh 24 hours, so the reminder moves with it. The
    // row is read back rather than taken from state, because the new expiry
    // is set by the RPC and `reports` is stale inside this closure.
    const { data: reopened } = await supabase
      .from('lost_reports').select().eq('id', id).single()
    if (reopened) void syncExpiryReminder(toReport(reopened))
  }

  const resolveReport = (id: string) => updateReport(id, { status: 'resolved' })
  // One extension per search, enforced in extend_report_search rather than
  // by hiding the button. The client no longer holds an update grant on
  // expires_at, so this is the only way the date moves.
  const extendReport = async (id: string) => {
    const owner = currentUser.current
    if (!owner) throw new Error('Sign in to extend your search.')
    const { data, error } = await supabase.rpc('extend_report_search', { report_id_input: id })
    if (error) throw error
    const row = (Array.isArray(data) ? data[0] : data) as ReportRow | undefined
    if (!row) throw new Error('Report not found. Refresh and try again.')
    if (owner === currentUser.current) {
      setReports((previous) => previous.map((report) => report.id === id ? toReport(row) : report))
      void syncExpiryReminder(toReport(row))
      await refreshReports()
    }
  }

  // namedReports, not reports, so the item page shows the same live name
  // as the feed card that opened it. It is declared further down, which
  // is fine: nothing calls this until the provider body has finished.
  const getReport = (id: string) => namedReports.find((r) => r.id === id)

  const saveRequest = (row: Parameters<typeof toSearchRequest>[0], account: string) => {
    if (currentUser.current !== account) return
    ++requestGeneration.current
    setRequestsLoading(false)
    setRequestsError(null)
    setRequests((previous) => [toSearchRequest(row), ...previous.filter((q) => q.id !== row.id)])
  }

  const requestToJoin = async (reportId: string) => {
    const account = currentUser.current
    if (!account) throw new Error('Sign in to request to join.')
    const report = getReport(reportId)
    if (!report || report.ownerId === account) throw new Error('You cannot join your own search.')
    // A found report is born 'ready_for_pickup' and never becomes 'active',
    // so the old check refused every claim while the button still offered
    // one. It has no clock either, which is why the server dropped the
    // expiry test for found items in the claim policy.
    if (report.kind === 'found') {
      if (report.status !== 'ready_for_pickup') {
        throw new Error('This item has already been returned.')
      }
    } else if (report.status !== 'active' || report.expiresAt.getTime() <= Date.now()) {
      throw new Error('This search is no longer active.')
    }
    const { data, error } = await supabase.from('search_requests').insert({ report_id: reportId, requester_id: account }).select().single()
    if (error) {
      if (error.code === '23505') {
        await refreshRequests()
        throw new Error('You have already requested to join this search.')
      }
      throw error
    }
    saveRequest(data, account)
  }

  const setRequestStatus = async (requestId: string, status: 'approved' | 'declined') => {
    const account = currentUser.current
    const request = requests.find((q) => q.id === requestId)
    if (!account || !request || getReport(request.reportId)?.ownerId !== account) {
      throw new Error('Only the report owner can approve or decline requests.')
    }
    // No status filter here any more. Pinning the update to pending rows
    // made every decision final from the client's side, whatever the policy
    // allowed, so withdrawing an approved claim matched nothing and came
    // back as PostgREST's "Cannot coerce the result to a single JSON
    // object". Which states an owner may move a request between is the
    // policy's job, and it enforces it in the with check clause.
    const { data, error } = await supabase.from('search_requests').update({ status })
      .eq('id', requestId).select().maybeSingle()
    if (error) throw error
    // maybeSingle rather than single, so a row that row-level security
    // refuses reads as a refusal instead of a parser complaint.
    if (!data) throw new Error('That request could not be updated. Refresh and try again.')
    saveRequest(data, account)
  }

  const approveRequest = (requestId: string) => setRequestStatus(requestId, 'approved')
  const declineRequest = (requestId: string) => setRequestStatus(requestId, 'declined')

  const requestsForReport = (reportId: string) =>
    requests.filter((q) => q.reportId === reportId)

  // lost_reports.owner_name and search_requests.requester_name are copies
  // taken when the row was written. They are correct the day they are made
  // and wrong from the moment that person renames, which is how one
  // person could appear under two names on two screens. Rather than
  // displaying the copy, every list is overlaid with the live name and photo
  // from public.user_profiles, the same source the leaderboard and the
  // profile pages read. The stored copy stays as the fallback for anyone the
  // lookup has not returned yet, so a row never renders blank.
  //
  // A sorted string key rather than an array, because an array literal is a
  // new object on every render and would restart the effect forever.
  const peopleKey = [...new Set([
    ...reports.map((report) => report.ownerId),
    ...requests.map((request) => request.requesterId),
  ])].filter(Boolean).sort().join(',')

  useEffect(() => {
    const ids = peopleKey ? peopleKey.split(',') : []
    const missing = ids.filter((id) => !profiles.has(id))
    if (!missing.length) return
    let active = true
    fetchProfiles(missing)
      .then((found) => {
        if (!active || !found.size) return
        setProfiles((previous) => new Map([...previous, ...found]))
      })
      .catch(() => { /* The stored copy stands in. */ })
    return () => { active = false }
  }, [peopleKey, profiles])

  const namedReports = useMemo(() => reports.map((report) => {
    const person = profiles.get(report.ownerId)
    if (!person) return report
    return { ...report, ownerName: person.displayName, ownerAvatarUrl: person.avatarUrl }
  }), [reports, profiles])

  const namedRequests = useMemo(() => requests.map((request) => {
    const person = profiles.get(request.requesterId)
    if (!person) return request
    return { ...request, requesterName: person.displayName, requesterAvatarUrl: person.avatarUrl }
  }), [requests, profiles])

  const activeReports = namedReports.filter((r) => r.status === 'active')
  const pendingCount = requests.filter((q) => q.status === 'pending' && getReport(q.reportId)?.ownerId === userId).length

  return (
    <ReportsContext.Provider
      value={{
        userId,
        requestsLoading,
        requestsError,
        refreshRequests,
        myReports: namedReports.filter((report) => report.ownerId === userId),
        loading,
        loadError,
        refreshReports,
        reports: namedReports,
        activeReports,
        leaderboard,
        requests: namedRequests,
        addReport,
        editReport,
        reopenReport,
        deleteReport,
        resolveReport,
        extendReport,
        getReport,
        requestToJoin,
        approveRequest,
        declineRequest,
        requestsForReport,
        pendingCount,
      }}
    >
      {children}
    </ReportsContext.Provider>
  )
}

export function useReports() {
  const context = useContext(ReportsContext)
  if (!context) {
    throw new Error('useReports must be used inside a ReportsProvider')
  }
  return context
}