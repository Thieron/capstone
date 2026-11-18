// PinIt visual system, built on the University of Virginia brand palette.
// Primaries are exact: brand.virginia.edu/design-assets/colors.
// Status colours are taken from UVA secondaries, but darkened where they carry
// small text, because UVA Green and Magenta at full strength fail contrast on
// white. The published 25% tints are used as-is for backgrounds.
const palette = {
  ink: '#232D4B',          // UVA Blue
  inkMid: '#4C5672',       // derived, for body copy on light surfaces
  inkSoft: '#858DA3',      // derived, for captions and inactive state
  marker: '#E57200',       // UVA Orange
  markerSoft: '#F9DCBF',   // UVA Orange 25%
  recovered: '#3F8A2E',    // UVA Green darkened to pass on white
  recoveredSoft: '#D8EED1',// UVA Green 25%
  expired: '#8B93A5',
  alert: '#C32B52',        // UVA Magenta darkened to pass on white
  alertSoft: '#FBCFDA',    // UVA Magenta 25%
  info: '#009FDF',         // UVA Cyan
  // Warm sand, not neutral grey. White cards on a cool near-white gave
  // almost no separation, which is what made the app read washed out.
  // Grounds is brick and warm stone, so the ground is warm too.
  stone: '#F5F1EA',
  white: '#FFFFFF',
  rule: '#E6DFD4',        // hairline warmed to match the ground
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
  info: palette.info,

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
  // Secondary text and icons on the navy header band.
  headerMuted: '#9AA3BA',
  danger: palette.alert,
}

// Cards float on the ground instead of being outlined on it. A hairline
// border is a drawn edge, which is what made the app read as a wireframe; a
// shadow is depth, which is what the kit uses and why its cards look settled.
//
// The shadow is warm and nearly transparent. Pure black at any real strength
// looks like dirt on a sand ground, so this is a brown-black at 7%, spread
// wide and offset barely at all.
export const shadow = {
  // Everyday cards, rows and tiles.
  card: {
    shadowColor: '#2A2118',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
    // Android ignores the four above and uses this instead.
    elevation: 2,
  },
  // Things that sit over other things: the map sheet, floating buttons.
  raised: {
    shadowColor: '#2A2118',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.13,
    shadowRadius: 18,
    elevation: 7,
  },
}

export const layout = {
  maxWidth: 480,
  radius: 10,
  radiusLg: 14,
  edgeWidth: 4,
}