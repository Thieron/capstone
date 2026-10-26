export type SearchRequestRow = {
  id: string
  report_id: string
  requester_id: string
  requester_name: string
  status: 'pending' | 'approved' | 'declined'
  created_at: string
}

export function toSearchRequest(row: SearchRequestRow) {
  return {
    id: row.id,
    reportId: row.report_id,
    requesterId: row.requester_id,
    requesterName: row.requester_name?.trim() || 'Unknown user',
    status: row.status,
    createdAt: new Date(row.created_at),
  }
}
