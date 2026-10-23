// PinIt visual system. Campus wayfinding, not generic software.
// Navy is structure, survey orange is the signal, stone is the ground.
const palette = {
  ink: '#1C2541',
  inkMid: '#49536B',
  inkSoft: '#7B8399',
  marker: '#E5721B',
  markerSoft: '#FDEDE0',
  recovered: '#2E7D5B',
  recoveredSoft: '#E3F1EA',
  expired: '#8B93A5',
  alert: '#B23A1F',
  alertSoft: '#FAE8E3',
  stone: '#F4F5F1',
  white: '#FFFFFF',
  rule: '#E3E6E0',
}

export const colors = {
  // Semantic names. Prefer these in new code.
  ink: palette.ink,
  inkMid: palette.inkMid,
  inkSoft: palette.inkSoft,
  marker: palette.marker,
  markerSoft: palette.markerSoft,
  recovered: palette.recovered,
  recoveredSoft: palette.recoveredSoft,
  expired: palette.expired,
  alert: palette.alert,
  alertSoft: palette.alertSoft,

  // Legacy names kept so existing screens keep compiling.
  // Worth a rename pass once the restyle settles.
  navy: palette.ink,
  blue: palette.marker,
  blueSoft: palette.markerSoft,
  green: palette.recovered,
  greenSoft: palette.recoveredSoft,
  amber: palette.alert,
  amberSoft: palette.alertSoft,
  muted: palette.inkMid,
  faint: palette.inkSoft,
  border: palette.rule,
  surface: palette.white,
  background: palette.stone,
  danger: palette.alert,
}

export const layout = {
  maxWidth: 480,
  radius: 10,
  radiusLg: 14,
  edgeWidth: 4,
}