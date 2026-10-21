import { Image, StyleSheet, Text, View } from 'react-native'
import type { ReactNode } from 'react'
import type { Report } from '../context/ReportsContext'
import { colors, layout } from '../theme/colors'

// Shared card used by both the active feed and the My Reports screen.
type Props = {
  report: Report
  showStatus?: boolean
  footer?: ReactNode
}

function timeLeft(expiresAt: Date) {
  const ms = expiresAt.getTime() - Date.now()
  if (ms <= 0) return 'Expired'
  const hours = Math.floor(ms / (1000 * 60 * 60))
  if (hours >= 1) return `${hours}h left`
  const minutes = Math.max(1, Math.floor(ms / (1000 * 60)))
  return `${minutes}m left`
}

export default function ReportCard({ report, showStatus, footer }: Props) {
  const resolved = report.status === 'resolved'

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        {report.imageUri ? (
          <Image source={{ uri: report.imageUri }} style={styles.thumb} resizeMode="cover" />
        ) : (
          <View style={[styles.thumb, styles.thumbEmpty]}>
            <Text style={styles.thumbEmptyText}>
              {report.title.charAt(0).toUpperCase()}
            </Text>
          </View>
        )}

        <View style={styles.body}>
          <View style={styles.titleRow}>
            <Text style={styles.title} numberOfLines={1}>
              {report.title}
            </Text>
            {showStatus ? (
              <View style={[styles.pill, resolved ? styles.pillResolved : styles.pillActive]}>
                <Text style={[styles.pillText, resolved ? styles.pillTextResolved : styles.pillTextActive]}>
                  {resolved ? 'Resolved' : 'Active'}
                </Text>
              </View>
            ) : null}
          </View>

          <Text style={styles.author} numberOfLines={1}>
            Posted by {report.ownerName}
          </Text>

          <Text style={styles.text} numberOfLines={2}>
            {report.description}
          </Text>

          <View style={styles.metaRow}>
            {report.location ? <Text style={styles.meta}>{report.location}</Text> : null}
            <Text style={styles.meta}>
              {report.createdAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
            </Text>
            {!resolved ? <Text style={styles.meta}>{timeLeft(report.expiresAt)}</Text> : null}
          </View>
        </View>
      </View>

      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: 10,
    backgroundColor: '#EEF1F6',
  },
  thumbEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbEmptyText: {
    fontSize: 22,
    fontWeight: '700',
    color: '#A7AEBC',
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
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: colors.navy,
  },
  pill: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  pillActive: { backgroundColor: colors.blueSoft },
  pillResolved: { backgroundColor: colors.greenSoft },
  pillText: { fontSize: 11, fontWeight: '700' },
  pillTextActive: { color: colors.blue },
  pillTextResolved: { color: colors.green },
  text: {
    fontSize: 14,
    color: '#4B5160',
    marginTop: 3,
    lineHeight: 19,
  },
  author: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 4,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 6,
    gap: 10,
  },
  meta: {
    fontSize: 12,
    color: colors.faint,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
})
