// Source / AI Citation
// Adds the Google Maps API key for Android on top of app.json, read from the environment so the key stays out of git
// AI Use: Generated with Claude on 2026-11-19
// Prompt: implement the google maps part on mobile (the APK needs a Google Maps key for react-native-maps on Android)

// app.json cannot read environment variables, so the key is injected here.
// Locally it comes from .env; on EAS it comes from the GOOGLE_MAPS_API_KEY
// environment variable in the build profile's environment.
export default ({ config }) => ({
  ...config,
  plugins: [
    ...(config.plugins ?? []),
    [
      'react-native-maps',
      {
        androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY,
      },
    ],
  ],
});
