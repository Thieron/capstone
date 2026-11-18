// Poppins is a geometric sans. It runs wider and rounder than Archivo at the
// same size, so display sizes were trimmed and captions nudged up when it
// landed. React Native will not pick a weight file from fontWeight, so each
// weight is named explicitly and used through these helpers.
const fonts = {
  regular: 'Poppins_400Regular',
  medium: 'Poppins_500Medium',
  semibold: 'Poppins_600SemiBold',
  bold: 'Poppins_700Bold',
}

// Spread these instead of setting fontWeight.
export const font = {
  regular: { fontFamily: fonts.regular },
  medium: { fontFamily: fonts.medium },
  semibold: { fontFamily: fonts.semibold },
  bold: { fontFamily: fonts.bold },
}
