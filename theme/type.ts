// IBM Plex Sans. It replaced Poppins, which is a geometric sans and the
// single most common face in template and generated apps: round, friendly,
// and the thing that made this read as a school project before anyone got
// to the content. Plex was drawn for software and carries a slight
// engineered character without being a novelty.
//
// It sets a little wider than Poppins at the same size, so anything that
// has to fit on one line was given room rather than being shrunk.
//
// React Native will not pick a weight file from fontWeight, so each weight
// is named explicitly and used through these helpers.
const fonts = {
  regular: 'IBMPlexSans_400Regular',
  medium: 'IBMPlexSans_500Medium',
  semibold: 'IBMPlexSans_600SemiBold',
  bold: 'IBMPlexSans_700Bold',
}

// Spread these instead of setting fontWeight.
export const font = {
  regular: { fontFamily: fonts.regular },
  medium: { fontFamily: fonts.medium },
  semibold: { fontFamily: fonts.semibold },
  bold: { fontFamily: fonts.bold },
}
