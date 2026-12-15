import { Image, StyleSheet, Text, View } from 'react-native'
import type { ReactNode } from 'react'
import type { Report } from '../context/ReportsContext'
import {
  STATE_COLOR,
  labelOf,
  STATE_TINT,
  stateOf,
  timeLeft,
} from '../lib/reportState'
import { Ionicons } from '@expo/vector-icons'
import RewardBadge from './RewardBadge'
import { colors, layout, shadow } from '../theme/colors'
import { font } from '../theme/type'

// Shared card used by the active feed and My Reports.
// A coloured left edge encodes state so the feed is scannable without reading.
type Props = {
  report: Report
  showStatus?: boolean
  footer?: ReactNode
}

export default function ReportCard({ report, showStatus, footer }: Props) {
  const state = stateOf(report)
  const dimmed = state === 'recovered' || state === 'expired'

  return (
    <View style={styles.card}>
      <View style={[styles.edge, { backgroundColor: STATE_COLOR[state] }]} />

      <View style={styles.inner}>
        <View style={styles.row}>
          {report.imageUri ? (
            <Image
              source={{ uri: report.imageUri }}
              style={[styles.thumb, dimmed && styles.thumbDimmed]}
              resizeMode="cover"
            />
          ) : (
            // Same treatment as the feed tile: a quiet icon rather than
            // the title's initial, which said nothing and shouted it.
            <View style={[styles.thumb, styles.thumbEmpty]}>
              <Ionicons name="image-outline" size={18} color={colors.inkSoft} style={styles.thumbIcon} />
            </View>
          )}

          <View style={styles.body}>
            <View style={styles.titleRow}>
              <Text style={[styles.title, dimmed && styles.titleDimmed]} numberOfLines={1}>
                {report.title}
              </Text>
              {showStatus ? (
                <View style={[styles.pill, { backgroundColor: STATE_TINT[state] }]}>
                  <Text style={[styles.pillText, { color: STATE_COLOR[state] }]}>
                    {labelOf(report)}
                  </Text>
                </View>
              ) : null}
            </View>

            <Text style={styles.author} numberOfLines={1}>Posted by {report.ownerName}</Text>
            <RewardBadge cents={report.rewardCents} style={styles.reward} />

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
    ...shadow.card,
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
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
  // Decorative. The status pill carries the meaning.
  thumbIcon: { opacity: 0.4 },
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
  reward: { marginTop: 6, marginBottom: 2 },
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