// PinIt visual system.
//
// Neutral canvas, one accent. The app used to be built on the UVA brand
// palette: beige ground, navy ink, orange accent. It read as a university
// project because that is exactly what those three colours say. This is a
// cool graphite scale with a single indigo accent, which is the vocabulary
// of the software people actually use.
//
// The rule that keeps it from drifting: grey carries the interface, indigo
// marks what is live, and the other three hues are reserved for the three
// states a report can be in. Nothing else gets a colour.
const palette = {
  // Graphite. Near-black rather than true black, which reads softer on a
  // phone and leaves somewhere darker to go.
  ink: '#12141A',
  inkMid: '#555C6B',      // body copy on light surfaces
  // Dark enough to pass WCAG AA on both white and the ground. The obvious
  // grey for this job is two steps lighter and lands around 3:1, which
  // fails for body text, and this token carries every caption, hint and
  // meta line in the app.
  inkSoft: '#656C7C',

  // Indigo. Live searches, primary actions, the selected tab.
  marker: '#5B5BD6',
  markerSoft: '#E7E7FB',
  // A darker indigo for small text sitting on markerSoft. The accent
  // itself only reaches 4.4:1 there, which is a miss for 10px type.
  markerText: '#4F46C4',

  // Recovered. Emerald, darkened enough to carry small text on white.
  recovered: '#047857',
  recoveredSoft: '#D1FAE5',

  // Turned in. Sky, far enough from indigo to read as a different state.
  info: '#0369A1',
  infoSoft: '#E0F2FE',

  expired: '#5E6573',

  // Alert. Rose rather than a fire-engine red, which sits better beside
  // indigo than a pure primary would.
  alert: '#E11D48',
  alertSoft: '#FFE4E6',
  // Same reason as markerText: the alert red is for fills and icons, this
  // darker one is for the small text that sits on alertSoft.
  alertText: '#C81040',

  // A cool near-white ground with white cards on it. The old ground was
  // warm sand, chosen so white cards would separate from it; a cool grey
  // does the same job without the beige.
  slate: '#F4F5F7',
  white: '#FFFFFF',
  rule: '#E6E8EC',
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
  markerText: palette.markerText,
  alertText: palette.alertText,
  alert: palette.alert,
  alertSoft: palette.alertSoft,
  info: palette.info,
  infoSoft: palette.infoSoft,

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
  background: palette.slate,
  // Secondary text and icons on the dark header band.
  headerMuted: '#9196A6',
  danger: palette.alert,
}

// Cards float on the ground instead of being outlined on it. A hairline
// border is a drawn edge, which is what made the app read as a wireframe; a
// shadow is depth, which is what the kit uses and why its cards look settled.
//
// The shadow used to be a warm brown, chosen to sit on a sand ground. On a
// cool grey it read as dirt, so it is now a cool near-black, tighter and
// closer to the card, which is what makes an interface look crisp rather
// than soft.
export const shadow = {
  // Everyday cards, rows and tiles.
  card: {
    shadowColor: '#0B0F1A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    // Android ignores the four above and uses this instead.
    elevation: 1,
  },
  // Things that sit over other things: the map sheet, floating buttons.
  raised: {
    shadowColor: '#0B0F1A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 6,
  },
}

export const layout = {
  maxWidth: 480,
  // Tighter than before. Soft corners read friendly; these read built.
  radius: 8,
  radiusLg: 10,
  edgeWidth: 3,
}
