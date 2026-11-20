// Source / AI Citation
// Checks each GPS reading against the Map tab's search zones and notifies once per search period
// AI Use: Generated with Claude on 2026-11-02
// Prompt: compare the current lat long to the map search zones and if it is in the zone notify users; only one notification per active search period, even if you leave and re-enter the zone

import { useEffect, useRef, useState } from 'react'
import { useReports } from '../context/ReportsContext'
import { useNotifications } from '../context/NotificationsContext'
import { SEARCH_RADIUS_M, distanceMeters, type Coordinate } from './campus'
import { SEARCH_ZONE_TYPE, notifySearchZone } from './notifications'
import { reportError } from './reports'

// A search runs for 24 h and each extension adds another 24 h.
const PERIOD_MS = 24 * 60 * 60 * 1000

// sendAlerts is false while the background location task is running: that task
// sends the alerts then, and both sending would double up.
export function useSearchZoneAlerts(coords: Coordinate | null, updatedAt: Date | null, sendAlerts = true) {
  const { activeReports, userId } = useReports()
  const { notifications } = useNotifications()
  const [nearby, setNearby] = useState<string[]>([])
  // TEMP DEBUG: what the last GPS reading decided, shown by LocationDebugOverlay.
  const [lastCheck, setLastCheck] = useState('no reading yet')
  // Covers the gap before a just-sent notification comes back through realtime.
  const sent = useRef(new Set<string>())

  useEffect(() => {
    if (!coords) return
    const now = Date.now()

    // Same zones the Map tab draws: active, unexpired, with a dropped pin.
    const inside = activeReports.filter((r) =>
      r.expiresAt.getTime() > now &&
      r.latitude != null && r.longitude != null &&
      distanceMeters(coords, { latitude: r.latitude, longitude: r.longitude }) <= SEARCH_RADIUS_M
    )
    setNearby(inside.map((r) => r.title))

    // TEMP DEBUG: one line per zone explaining why it did or didn't alert.
    const decisions: string[] = []
    const note = (msg: string) => decisions.push(msg)
    const finish = () => setLastCheck(
      decisions.length ? decisions.join('\n') : `inside 0 of ${activeReports.length} zones`
    )

    // Guests have no notifications list.
    if (!userId) { note('not signed in, no alerts'); finish(); return }
    if (!sendAlerts) {
      note(`in ${inside.length} zone(s); background task handles alerts`)
      finish()
      return
    }

    for (const report of inside) {
      if (report.ownerId === userId) { note(`skip "${report.title}": your own report`); continue }
      const key = `${report.id}:${report.expiresAt.getTime()}`
      if (sent.current.has(key)) { note(`skip "${report.title}": sent this session`); continue }

      // Already notified during this active period (survives reloads and other devices).
      const periodStart = report.expiresAt.getTime() - PERIOD_MS
      const alreadyNotified = notifications.some((n) =>
        n.type === SEARCH_ZONE_TYPE &&
        n.reportId === report.id &&
        n.createdAt.getTime() >= periodStart
      )
      if (alreadyNotified) { note(`skip "${report.title}": already alerted this 24h period`); continue }

      sent.current.add(key)
      note(`ALERT sent for "${report.title}"`)
      notifySearchZone(report).catch((err) => {
        // Let the next reading retry.
        sent.current.delete(key)
        console.warn('Search zone alert failed:', reportError(err))
        setLastCheck(`alert FAILED for "${report.title}": ${reportError(err)}`) // TEMP DEBUG
      })
    }
    finish()
    // Run once per GPS reading; reports/notifications are read at that moment.
  }, [updatedAt])

  return { nearby, lastCheck }
}
