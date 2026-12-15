# PinIt

PinIt is a University of Virginia capstone project that helps students find and return lost belongings on Grounds. If you lose something, you can pin where you last saw it, add a photo, and invite others to help search. If you find something, you can post where it is being held. Nearby alerts help students discover active searches, while private messages and pickup updates help the owner and finder coordinate a return.

## Team

University of Virginia - CS 4971 Capstone Practicum - Team Blue-09

| Team member | Computing ID |
| --- | --- |
| Thieron Cook | `egw3dw` |
| Hanzhe Dong | `zxy6fd` |
| Kevin Teng | `nbk9dy` |
| Matthew Vu | `qjy4pm` |

## App builds

| Version | How to access it |
| --- | --- |
| Android preview APK | Open the [PinIt Android build](https://expo.dev/accounts/crazyboos-team/projects/blue-09/builds/f2525b22-2f1d-42af-9511-b2536b8dcc88) on an Android device, download the APK, and follow the installation prompts. |
| Current web app from source | Follow the installation instructions below to run the version on [`main`](https://github.com/uva-cs4971-f26/blue-09/tree/main). |

## Download and installation instructions

For Android, use the APK above. To run PinIt from source, install Git and Node.js 24 LTS. Node.js includes npm.

On Windows, you can install Node.js with:

```powershell
winget install OpenJS.NodeJS.LTS
```

Open a new terminal after installation. If you do not already have the repository, clone it:

```sh
git clone https://github.com/uva-cs4971-f26/blue-09.git
cd blue-09
```

From the repository root, run:

```sh
npm install
npx expo start
```

Press `w` in the Expo terminal to open the web app. You can also start the web version directly with `npm run web`.

The repository includes the public Supabase client configuration for the team backend. An internet connection is required for sign-in, shared reports, photos, chat, and map tiles. Use the installed Android build to test native phone notifications and background location.

Optional: To check the code from the repository root, open a second terminal and run:

```sh
npx tsc --noEmit
npm test
```

## Accounts for testing

Graders can use their own accounts. Guests can browse public reports. Sign in to post, join a search, message another user, or receive nearby-search alerts.

- **Email and password:** Choose **Sign up**, then enter your name, a UVA email address such as `computingID@virginia.edu`, and a password. If prompted, confirm your email before signing in.
- **Google:** Choose the Google sign-in option and select your account. Google sign-in worked on the web during capstone QA. On the linked Android QA build, the team encountered a Google sign-in issue and completed testing with a non-Google account. Email and password is the recommended path for grading that APK.

For a complete return workflow, use two accounts in separate browser profiles or on separate devices. One person acts as the owner and the other as the searcher.

## Usage instructions

1. **Post a lost item.** Open **Report**, choose the lost-item option, then drop a pin where you last saw it and describe the area. Both are required, or switch to **Exact spot** and name the building. Choose a search radius, add a title and description, and optionally include a photo and a dollar reward. Review the report and publish.
2. **Find a report.** Open **Feed** to browse or search by item or location. On **Map**, tap a dot to select its report and display its search circle. Tap **Open report** or tap the selected pin again to open the details.
3. **Explore a crowded location.** Tap a numbered marker to zoom in and search the reports in that group. Dots separate as you zoom where their locations differ. For items at identical coordinates, use the names, thumbnails, and reporting times in the list. Tap **Clear** or an empty spot on the map to dismiss the selection.
4. **Join a search.** Open another user’s report and join or request to join. If approval is required, the owner reviews the request. Once approved, both participants can tap **Message** to coordinate.
5. **Post a found item.** Choose the found-item option in **Report**, describe the item, and enter where it is being held. It appears under **Turned in** in the feed, and someone who recognizes it can submit a claim.
6. **Complete the return.** An approved searcher can confirm a drop-off. The owner can check the pickup details in **My reports** and mark the item recovered after collecting it.
7. **Edit a report.** The pencil in a report's header opens the wording and reward for editing. A reward can be raised at any time but not lowered once a searcher has been approved, and a recovered report cannot be edited.

### Rewards and Venmo
A lost report can carry a reward of $1 to $200. Each person sets their own Venmo username in **Settings**. On a report with a reward, the owner sees **Pay** on the card of each searcher they approved, and an approved searcher sees **Request** on their own banner. Both open Venmo with the amount and a note already filled in. PinIt never holds or moves money, and a username is visible only between two people on opposite sides of the same rewarded report.

### How nearby notifications work

To receive nearby alerts, sign in, open the menu and choose **Settings**, turn on **Location access**, and grant location permission. For phone alerts, allow system notifications and choose **All on** in PinIt. On a supported mobile build, granting background location permission also lets PinIt check for nearby reports while the app is in the background.

On a location update, PinIt checks the distance from your device to active, unexpired report pins you can see. If you are within **150 meters** of another user’s pin, PinIt can add a **“You’re near a lost item”** notification with the item name and reported location. It skips your own reports and checks whether you have already been alerted about that report during its current search period. Someone already near the pin can receive an alert on a later location check, even if they were there before the report was posted.

The report form lets owners select **50–200 meters**, and the map draws that selected radius. The current alert code uses **150 meters** in both foreground and background checks. For example, a report set to 200 meters displays a 200-meter circle, while a device 175 meters away is outside the current alert threshold.

**Messages only** limits phone alerts to new messages. **All off** turns off phone alerts. Notifications and messages remain available inside the app. [Foreground zone checks](lib/useSearchZoneAlerts.ts) · [Background zone checks](lib/backgroundLocation.ts) · [Notification preferences](lib/notificationSettings.ts)

## Database and feature notes

The app reads `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. The publishable key is for the client. Service-role keys and database passwords belong on the server.

The migrations below document the original feature setup. For backend maintenance, check the project’s applied migrations against the [full migration history](supabase/migrations) before applying pending changes. Graders using the team backend can go directly to the app.

### Lost report persistence and submitter names

`202609230001_lost_reports.sql` creates `public.lost_reports`, ownership policies, and the `report-photos` storage bucket. `202610210001_report_owner_names.sql` adds the submitter name and backfills existing reports from account metadata. Later profile migrations update how names appear across the app.

Public reports and their photos are readable by guests. Only signed-in users can post, and only the owner can resolve or extend a report. **My reports** is filtered by account ID. Photos support JPEG, PNG, and WebP up to 10 MB. Posting errors preserve the form for retry.

### Search requests and chat

`202610210002_search_requests.sql` adds persistent search requests. The requester and report owner can read a request, and the owner can approve or decline a pending request. Duplicate requests and requests to join your own report are blocked.

`202610260001_chat_messages.sql` adds private message storage and Supabase Realtime updates. Messages persist in Postgres. The chat screen reconciles history when opened, after reconnecting, and when returning to the foreground. Later inbox and chat migrations display approved searches between the same two people as one conversation.

### Ready for pickup and report deletion

`202611110002_ready_for_pickup.sql` and `202611110003_searcher_only_dropoff.sql` implement confirmed drop-offs. An approved searcher can choose **I’ve dropped it off** to record a return at the Newcomb Hall First-Floor Information Desk. The report leaves the active feed and map and appears under **Ready for pickup** in the owner’s **My reports**. The owner can mark it recovered or reopen the search. Reopening clears the pickup details.

`202611110001_delete_reports.sql` lets owners delete their reports after confirmation. Deletion is permanent and removes linked search requests, chat messages, and report notifications. The client also attempts to remove the report photo from Storage.

## Sources

| Source | Use in PinIt |
| --- | --- |
| Abdullah Adam, [*lost & Found UI kit*](https://www.behance.net/gallery/96864377/lost-Found-UI-kit), Behance, May 10, 2020 | Visual reference for the map interface, including compact dots and the selected-pin treatment. |
| [Expo SDK](https://docs.expo.dev/versions/v58.0.0/), [Expo Router](https://docs.expo.dev/router/introduction/), and [EAS Build](https://docs.expo.dev/build/introduction/) | App framework, navigation, and Android builds. |
| [Expo push notification setup](https://docs.expo.dev/push-notifications/push-notifications-setup/), [Expo Location](https://docs.expo.dev/versions/v58.0.0/sdk/location/), and [Expo ImagePicker](https://docs.expo.dev/versions/v58.0.0/sdk/imagepicker/) | Phone notifications, location access, and report photos. |
| [React Native](https://reactnative.dev/docs/getting-started) and the [gesture responder system](https://reactnative.dev/docs/gesture-responder-system) | Interface components, touch interactions, and the search-radius control. |
| [Supabase Expo and React Native tutorial](https://supabase.com/docs/guides/getting-started/tutorials/with-expo-react-native) and [Supabase Realtime](https://supabase.com/docs/guides/realtime) | Authentication, client setup, and live data updates. |
| [Leaflet](https://leafletjs.com/), [React Leaflet](https://react-leaflet.js.org/), [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), and [react-native-maps](https://github.com/react-native-maps/react-native-maps) | Interactive maps, web map tiles, markers, and radius overlays. |
| [UVA Guest Services](https://majorevents.virginia.edu/food-lost-found-guest-services), [UVA Transit](https://parking.virginia.edu/transitroutes), and [UVA Police FAQs](https://uvapolice.virginia.edu/faqs) | Background on lost-and-found services on Grounds. |
| *HooFoundIt – A Lost & Found App for UVA Students*, Ivan Kisselev, Shawn Malik, and Levi Dawit (UVA, 2025), and [*CrowdFound*](https://doi.org/10.1145/2702613.2732757) | Prior work on campus lost-and-found systems and crowdsourced searches. |
| [OpenAI ChatGPT](https://chatgpt.com/) and [Anthropic Claude](https://claude.ai/) | Assistance with implementation, debugging, interface revisions, and documentation. Source comments identify specific AI-assisted contributions. |
