import { Image, StyleSheet, Text, View } from 'react-native'
import type { ReactNode } from 'react'
import type { Report } from '../context/ReportsContext'
import { colors, layout } from '../theme/colors'
import { font } from '../theme/type'

// Shared card used by the active feed and My Reports.
// A coloured left edge encodes state so the feed is scannable without reading.
type Props = {
  report: Report
  showStatus?: boolean
  footer?: ReactNode
}

type State = 'ready_for_pickup' | 'recovered' | 'expired' | 'urgent' | 'active'

function stateOf(report: Report): State {
  if (report.status === 'ready_for_pickup') return 'ready_for_pickup'
  if (report.status === 'resolved') return 'recovered'
  const msLeft = report.expiresAt.getTime() - Date.now()
  if (msLeft <= 0) return 'expired'
  if (msLeft <= 2 * 60 * 60 * 1000) return 'urgent'
  return 'active'
}

function timeLeft(expiresAt: Date) {
  const ms = expiresAt.getTime() - Date.now()
  if (ms <= 0) return 'Expired'
  const hours = Math.floor(ms / (1000 * 60 * 60))
  if (hours >= 1) return `${hours}h left`
  const minutes = Math.max(1, Math.floor(ms / (1000 * 60)))
  return `${minutes}m left`
}

const EDGE: Record<State, string> = {
  ready_for_pickup: '#276CA3',
  recovered: colors.recovered,
  expired: colors.expired,
  urgent: colors.alert,
  active: colors.marker,
}

const LABEL: Record<State, string> = {
  ready_for_pickup: 'Ready for pickup',
  recovered: 'Recovered',
  expired: 'Expired',
  urgent: 'Ending soon',
  active: 'Searching',
}

const PILL_BG: Record<State, string> = {
  ready_for_pickup: '#E5F0FA',
  recovered: colors.recoveredSoft,
  expired: '#E8EAE6',
  urgent: colors.alertSoft,
  active: colors.markerSoft,
}

export default function ReportCard({ report, showStatus, footer }: Props) {
  const state = stateOf(report)
  const dimmed = state === 'recovered' || state === 'expired'

  return (
    <View style={styles.card}>
      <View style={[styles.edge, { backgroundColor: EDGE[state] }]} />

      <View style={styles.inner}>
        <View style={styles.row}>
          {report.imageUri ? (
            <Image
              source={{ uri: report.imageUri }}
              style={[styles.thumb, dimmed && styles.thumbDimmed]}
              resizeMode="cover"
            />
          ) : (
            <View style={[styles.thumb, styles.thumbEmpty]}>
              <Text style={styles.thumbEmptyText}>
                {report.title.charAt(0).toUpperCase()}
              </Text>
            </View>
          )}

          <View style={styles.body}>
            <View style={styles.titleRow}>
              <Text style={[styles.title, dimmed && styles.titleDimmed]} numberOfLines={1}>
                {report.title}
              </Text>
              {showStatus ? (
                <View style={[styles.pill, { backgroundColor: PILL_BG[state] }]}>
                  <Text style={[styles.pillText, { color: EDGE[state] }]}>
                    {LABEL[state]}
                  </Text>
                </View>
              ) : null}
            </View>

            <Text style={styles.author} numberOfLines={1}>Posted by {report.ownerName}</Text>

            {report.status === 'ready_for_pickup' ? <Text style={styles.author}>{report.returnLocation}</Text> : null}
            <Text style={styles.text} numberOfLines={2}>
              {report.description}
            </Text>

            <View style={styles.metaRow}>
              {report.location ? <Text style={styles.meta}>{report.location}</Text> : null}
              {report.building || report.floor || report.room ? (
                <Text style={styles.meta}>
                  {[report.building, report.floor && `Floor ${report.floor}`, report.room]
                    .filter(Boolean)
                    .join(', ')}
                </Text>
              ) : null}
              <Text style={styles.meta}>
                {report.createdAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
              </Text>
              {state === 'active' || state === 'urgent' ? (
                <Text style={[styles.meta, state === 'urgent' && styles.metaUrgent]}>
                  {timeLeft(report.expiresAt)}
                </Text>
              ) : null}
            </View>
          </View>
        </View>

        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 10,
    overflow: 'hidden',
  },
  edge: {
    width: layout.edgeWidth,
  },
  inner: {
    flex: 1,
    padding: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: 8,
    backgroundColor: colors.background,
  },
  thumbDimmed: {
    opacity: 0.55,
  },
  thumbEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbEmptyText: {
    ...font.bold,
    fontSize: 22,
    color: colors.inkSoft,
  },
  body: {
    flex: 1,
    marginLeft: 14,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    ...font.semibold,
    flex: 1,
    fontSize: 16,
    color: colors.ink,
    letterSpacing: -0.3,
  },
  titleDimmed: {
    color: colors.inkMid,
  },
  pill: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  pillText: {
    ...font.bold,
    fontSize: 10,
    letterSpacing: 0.3,
  },
  text: {
    ...font.regular,
    fontSize: 14,
    color: colors.inkMid,
    marginTop: 4,
    lineHeight: 20,
  },
  author: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 4,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
    gap: 10,
  },
  meta: {
    ...font.medium,
    fontSize: 12,
    color: colors.inkSoft,
  },
  metaUrgent: {
    ...font.semibold,
    color: colors.alert,
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
})