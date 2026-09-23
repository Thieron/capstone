import { createContext, useContext, useState, ReactNode } from 'react'

export type Report = {
  id: string
  title: string
  description: string
  location: string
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
  title: string
  description: string
  location: string
  imageUri: string | null
}

type ReportsContextType = {
  reports: Report[]
  activeReports: Report[]
  requests: JoinRequest[]
  addReport: (input: NewReportInput) => void
  resolveReport: (id: string) => void
  extendReport: (id: string) => void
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

  const addReport = (input: NewReportInput) => {
    const now = new Date()
    setReports((prev) => [
      {
        id: Date.now().toString(),
        title: input.title,
        description: input.description,
        location: input.location,
        imageUri: input.imageUri,
        createdAt: now,
        expiresAt: new Date(now.getTime() + ONE_DAY),
        status: 'active',
      },
      ...prev,
    ])
  }

  const resolveReport = (id: string) => {
    setReports((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: 'resolved' as const } : r))
    )
  }

  const extendReport = (id: string) => {
    setReports((prev) =>
      prev.map((r) =>
        r.id === id
          ? { ...r, expiresAt: new Date(r.expiresAt.getTime() + ONE_DAY) }
          : r
      )
    )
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