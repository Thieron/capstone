import type { Report } from '../context/ReportsContext'

export type Hotspot = {
  building: string
  topFloor: string | null
  total: number
  recovered: number
  recoveryRate: number
}

// Spellings of one place, counted. "Rice Hall" and "rice hall" share a key,
// and the variants decide which spelling gets shown.
type Variants = Map<string, number>

// Case and spacing are the only differences forgiven here. "Rice" versus
// "Rice Hall" stay separate, since merging those needs a real building list.
function keyFor(value: string) {
  return value.toLowerCase().replace(/\s+/g, ' ').trim()
}

function countCaps(value: string) {
  let caps = 0
  for (const char of value) if (char >= 'A' && char <= 'Z') caps += 1
  return caps
}

function bump(variants: Variants, raw: string) {
  variants.set(raw, (variants.get(raw) ?? 0) + 1)
}

function sum(variants: Variants) {
  let total = 0
  for (const count of variants.values()) total += count
  return total
}

// The spelling used most often. Ties go to the one with more capitals, so a
// single "Rice Hall" wins over a single "rice hall".
function canonical(variants: Variants) {
  let best = ''
  let bestCount = -1
  for (const [spelling, count] of variants) {
    if (count > bestCount || (count === bestCount && countCaps(spelling) > countCaps(best))) {
      best = spelling
      bestCount = count
    }
  }
  return best
}

// Groups reports by building to show where things actually go missing.
// Reports without structured location data are skipped rather than bucketed
// into an "Unknown" row, which would usually outrank every real building.
export function buildHotspots(reports: Report[], limit = 5): Hotspot[] {
  const byBuilding = new Map<
    string,
    { names: Variants; total: number; recovered: number; floors: Map<string, Variants> }
  >()

  for (const report of reports) {
    const building = report.building?.trim()
    if (!building) continue

    const key = keyFor(building)
    const entry = byBuilding.get(key)
      ?? { names: new Map(), total: 0, recovered: 0, floors: new Map<string, Variants>() }

    bump(entry.names, building)
    entry.total += 1
    if (report.status === 'resolved') entry.recovered += 1

    // Floors get the same treatment, so "3rd" and "3RD" are one floor.
    const floor = report.floor?.trim()
    if (floor) {
      const floorKey = keyFor(floor)
      const floorVariants = entry.floors.get(floorKey) ?? new Map<string, number>()
      bump(floorVariants, floor)
      entry.floors.set(floorKey, floorVariants)
    }

    byBuilding.set(key, entry)
  }

  return [...byBuilding.values()]
    .map((entry) => {
      const busiestFloor = [...entry.floors.values()].sort((a, b) => sum(b) - sum(a))[0]
      return {
        building: canonical(entry.names),
        // One report tells you nothing about which floor is worst, so the hint
        // only appears once there are a few.
        topFloor: entry.total >= 3 && busiestFloor ? canonical(busiestFloor) : null,
        total: entry.total,
        recovered: entry.recovered,
        recoveryRate: Math.round((entry.recovered / entry.total) * 100),
      }
    })
    .sort((a, b) => b.total - a.total || a.building.localeCompare(b.building))
    .slice(0, limit)
}
// Canonical building names already used in reports, most common first.
// Feeds the suggestions on the report form so people reuse a spelling that
// exists rather than inventing a new one.
export function knownBuildings(reports: Report[]): string[] {
    const byKey = new Map<string, Variants>()
    for (const report of reports) {
      const building = report.building?.trim()
      if (!building) continue
      const key = keyFor(building)
      const variants = byKey.get(key) ?? new Map<string, number>()
      bump(variants, building)
      byKey.set(key, variants)
    }
    return [...byKey.values()].sort((a, b) => sum(b) - sum(a)).map(canonical)
  }
  
  // Substring match on the normalized form, so "ric" finds "Rice Hall" and
  // "hall" finds both halls. An exact match is dropped, since there is nothing
  // left to suggest once the name is fully typed.
  export function suggestBuildings(known: string[], query: string, limit = 4): string[] {
    const q = keyFor(query)
    if (!q) return []
    return known.filter((name) => keyFor(name).includes(q) && keyFor(name) !== q).slice(0, limit)
  }