import type { Report } from '../context/ReportsContext'
import { colors } from '../theme/colors'

// One definition of what state a report is in, shared by the feed tile, the
// My Reports card, and anything else that needs to colour or label a report.
// It used to live inside ReportCard, which meant a second surface could not
// reuse it without copying it and letting the two drift.
export type ReportState = 'ready_for_pickup' | 'recovered' | 'expired' | 'urgent' | 'active'

export function stateOf(report: Report): ReportState {
  if (report.status === 'ready_for_pickup') return 'ready_for_pickup'
  if (report.status === 'resolved') return 'recovered'
  const msLeft = report.expiresAt.getTime() - Date.now()
  if (msLeft <= 0) return 'expired'
  if (msLeft <= 2 * 60 * 60 * 1000) return 'urgent'
  return 'active'
}

// A found item and a lost item that has been handed in are both
// 'ready_for_pickup', and they are not the same thing. One is "somebody found
// this, is it yours", the other is "your item is waiting for you". The state
// is shared, the wording should not be.
//
// 'Turned in' rather than 'Found'. Sitting next to 'Recovered', the word
// Found read as though the story had ended, when it means the opposite:
// somebody is holding this and its owner has not come for it yet.
export function labelOf(report: Report) {
  const state = stateOf(report)
  if (state === 'ready_for_pickup' && report.kind === 'found') return 'Turned in'
  return STATE_LABEL[state]
}

export function timeLeft(expiresAt: Date) {
  const ms = expiresAt.getTime() - Date.now()
  if (ms <= 0) return 'Expired'
  const hours = Math.floor(ms / (1000 * 60 * 60))
  if (hours >= 1) return `${hours}h left`
  const minutes = Math.max(1, Math.floor(ms / (1000 * 60)))
  return `${minutes}m left`
}

// Turned in is neither a warning nor a success, so it gets its own hue
// rather than borrowing one. Sky, kept far enough from the indigo accent
// that a tile waiting for its owner cannot be mistaken for a live search.
export const STATE_COLOR: Record<ReportState, string> = {
  ready_for_pickup: colors.info,
  recovered: colors.recovered,
  expired: colors.expired,
  urgent: colors.alertText,
  // Text on a tint, not a fill, so it uses the darker indigo.
  active: colors.markerText,
}

export const STATE_LABEL: Record<ReportState, string> = {
  ready_for_pickup: 'Ready for pickup',
  recovered: 'Recovered',
  expired: 'Expired',
  urgent: 'Ending soon',
  active: 'Searching',
}

export const STATE_TINT: Record<ReportState, string> = {
  ready_for_pickup: colors.infoSoft,
  recovered: colors.recoveredSoft,
  expired: '#EBECEF',
  urgent: colors.alertSoft,
  active: colors.markerSoft,
}
