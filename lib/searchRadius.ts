// AI Citation
// Description: Search radius limits shared by the Report screen slider and
// ReportsContext. Keep min/max in sync with the database:
// supabase/migrations/20261115120000_report_search_radius.sql (column, default)
// and 20261120200000_search_radius_max_200.sql (50-200 m for new reports).
// AI Use: Generated with Claude on 2026-11-15; max lowered to 200 on 2026-11-20.

export const SEARCH_RADIUS = {
  min: 50,
  max: 200,
  step: 25,
  // The old fixed value from Settings; also the database default.
  default: 150,
} as const

/** Snaps to the step and keeps the value inside min..max. */
export const clampRadius = (meters: number) =>
  Math.min(
    SEARCH_RADIUS.max,
    Math.max(SEARCH_RADIUS.min, Math.round(meters / SEARCH_RADIUS.step) * SEARCH_RADIUS.step),
  )

export const formatRadius = (meters: number) => `${meters} m`
