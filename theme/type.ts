// Archivo is a grotesque drawn for signage, which suits a campus wayfinding app.
// React Native will not pick a weight file from fontWeight, so each weight is
// named explicitly and used through these helpers.
const fonts = {
    regular: 'Archivo_400Regular',
    medium: 'Archivo_500Medium',
    semibold: 'Archivo_600SemiBold',
    bold: 'Archivo_700Bold',
  }
  
  // Spread these instead of setting fontWeight.
  export const font = {
    regular: { fontFamily: fonts.regular },
    medium: { fontFamily: fonts.medium },
    semibold: { fontFamily: fonts.semibold },
    bold: { fontFamily: fonts.bold },
  }