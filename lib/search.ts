import type { Report } from '../context/ReportsContext'

// One definition of what it means for a report to match what someone typed.
//
// AI Citation
// AI Use: Written with Claude on 2026-11-30.
//
// The map had its own copy of this, matching only title, location and
// building with a single substring test. The feed and the map now call the
// same function, for the same reason the leaderboard and the profile pages
// read one view: two search boxes that disagree are worse than one.

// Lowercase, strip accents, collapse runs of whitespace. "Café  Au  Lait"
// and "cafe au lait" should be the same search.
function normalise(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export function searchTerms(query: string): string[] {
  const clean = normalise(query)
  return clean ? clean.split(' ') : []
}

// Title and location are what people actually remember, so a hit there is
// worth more than a hit buried in a description. Returning a score rather
// than a boolean is what lets the results be ordered by relevance instead of
// by when they happened to be posted.
const FIELDS: { of: (report: Report) => string | null | undefined; weight: number }[] = [
  { of: (r) => r.title, weight: 6 },
  { of: (r) => r.location, weight: 4 },
  { of: (r) => r.building, weight: 3 },
  { of: (r) => r.room, weight: 2 },
  { of: (r) => r.floor, weight: 2 },
  { of: (r) => r.ownerName, weight: 2 },
  { of: (r) => r.description, weight: 1 },
]

// Every term has to appear somewhere, not just one of them. Someone typing
// two words is narrowing, not widening, and an any-term match turns a second
// word into more noise rather than less.
function scoreReport(report: Report, terms: string[]): number {
  if (!terms.length) return 0
  const fields = FIELDS.map((field) => ({
    text: normalise(String(field.of(report) ?? '')),
    weight: field.weight,
  }))

  let total = 0
  for (const term of terms) {
    let best = 0
    for (const field of fields) {
      if (!field.text) continue
      const at = field.text.indexOf(term)
      if (at === -1) continue
      // A term that starts a word beats one found inside another word, so
      // "art" ranks "Arts building" above "Dartmouth".
      const wholeWord = at === 0 || field.text[at - 1] === ' '
      best = Math.max(best, field.weight + (wholeWord ? 1 : 0))
    }
    // One term missing everywhere means this report is not a match at all.
    if (best === 0) return 0
    total += best
  }
  return total
}

export function searchReports(reports: Report[], query: string): Report[] {
  const terms = searchTerms(query)
  if (!terms.length) return reports

  const scored: { report: Report; score: number; at: number }[] = []
  reports.forEach((report, at) => {
    const score = scoreReport(report, terms)
    if (score > 0) scored.push({ report, score, at })
  })

  // Score first, then the order the caller gave us, which is newest first.
  // Without that tiebreak the order of equally good matches would depend on
  // sort implementation rather than on anything a person can predict.
  scored.sort((a, b) => b.score - a.score || a.at - b.at)
  return scored.map((entry) => entry.report)
}
