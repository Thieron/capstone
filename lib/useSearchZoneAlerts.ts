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

export function useSearchZoneAlerts(coords: Coordinate | null, updatedAt: Date | null) {
  const { activeReports, userId } = useReports()
  const { notifications } = useNotifications()
  const [nearby, setNearby] = useState<string[]>([])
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

    // Guests have no notifications list.
    if (!userId) return

    for (const report of inside) {
      if (report.ownerId === userId) continue
      const key = `${report.id}:${report.expiresAt.getTime()}`
      if (sent.current.has(key)) continue

      // Already notified during this active period (survives reloads and other devices).
      const periodStart = report.expiresAt.getTime() - PERIOD_MS
      const alreadyNotified = notifications.some((n) =>
        n.type === SEARCH_ZONE_TYPE &&
        n.reportId === report.id &&
        n.createdAt.getTime() >= periodStart
      )
      if (alreadyNotified) continue

      sent.current.add(key)
      notifySearchZone(report).catch((err) => {
        // Let the next reading retry.
        sent.current.delete(key)
        console.warn('Search zone alert failed:', reportError(err))
      })
    }
    // Run once per GPS reading; reports/notifications are read at that moment.
  }, [updatedAt])

  return { nearby }
}
