import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { reportError, toReport, uploadReportPhoto } from '../lib/reports'

export type Report = {
  ownerId: string
  ownerName: string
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
  status: 'active' | 'resolved'
}

export type JoinRequest = {
  id: string
  reportId: string
  requesterName: string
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
}

type ReportsContextType = {
  myReports: Report[]
  loading: boolean
  loadError: string | null
  refreshReports: () => Promise<void>
  reports: Report[]
  activeReports: Report[]
  requests: JoinRequest[]
  addReport: (input: NewReportInput) => Promise<void>
  resolveReport: (id: string) => Promise<void>
  extendReport: (id: string) => Promise<void>
  getReport: (id: string) => Report | undefined
  requestToJoin: (reportId: string, requesterName: string) => void
  approveRequest: (requestId: string) => void
  declineRequest: (requestId: string) => void
  requestsForReport: (reportId: string) => JoinRequest[]
  pendingCount: number
}

const ReportsContext = createContext<ReportsContextType | null>(null)

const ONE_DAY = 24 * 60 * 60 * 1000

export function ReportsProvider({ children }: { children: ReactNode }) {
  const [reports, setReports] = useState<Report[]>([])
  const [requests, setRequests] = useState<JoinRequest[]>([])

  const [userId, setUserId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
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
    } catch (error) {
      if (version === generation.current) setLoadError(reportError(error))
    } finally {
      if (version === generation.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user.id ?? null
      if (currentUser.current === nextUser) return
      currentUser.current = nextUser
      ++generation.current
      setUserId(nextUser)
      setReports([])
      setRequests([])
      setLoading(true)
      // Run queries outside the auth callback to avoid holding the auth lock.
      clearTimeout(timer)
      timer = setTimeout(() => { void refreshReports() }, 0)
    })
    return () => {
      subscription.unsubscribe()
      clearTimeout(timer)
      ++generation.current
      currentUser.current = undefined
    }
  }, [refreshReports])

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
      }).select().single()
      if (error) throw error
      if (owner === currentUser.current) {
        setReports((previous) => [toReport(data), ...previous.filter((report) => report.id !== data.id)])
        // Reload after saving so a pending initial fetch cannot erase this report.
        await refreshReports()
      }
    } catch (error) {
      if (imagePath) await supabase.storage.from('report-photos').remove([imagePath]).catch(() => { })
      throw error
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
      await refreshReports()
    }
  }

  const resolveReport = (id: string) => updateReport(id, { status: 'resolved' })
  const extendReport = (id: string) => {
    const report = reports.find((item) => item.id === id)
    if (!report) return Promise.reject(new Error('Report not found. Refresh and try again.'))
    return updateReport(id, { expires_at: new Date(report.expiresAt.getTime() + ONE_DAY).toISOString() })
  }

  const getReport = (id: string) => reports.find((r) => r.id === id)

  const requestToJoin = (reportId: string, requesterName: string) => {
    setRequests((prev) => [
      {
        id: Date.now().toString(),
        reportId,
        requesterName,
        status: 'pending',
        createdAt: new Date(),
      },
      ...prev,
    ])
  }

  const setRequestStatus = (requestId: string, status: JoinRequest['status']) => {
    setRequests((prev) =>
      prev.map((q) => (q.id === requestId ? { ...q, status } : q))
    )
  }

  const approveRequest = (requestId: string) => setRequestStatus(requestId, 'approved')
  const declineRequest = (requestId: string) => setRequestStatus(requestId, 'declined')

  const requestsForReport = (reportId: string) =>
    requests.filter((q) => q.reportId === reportId)

  const activeReports = reports.filter((r) => r.status === 'active')
  const pendingCount = requests.filter((q) => q.status === 'pending').length

  return (
    <ReportsContext.Provider
      value={{
        myReports: reports.filter((report) => report.ownerId === userId),
        loading,
        loadError,
        refreshReports,
        reports,
        activeReports,
        requests,
        addReport,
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
