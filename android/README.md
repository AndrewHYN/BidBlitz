# BidBlitz for Android

The launcher opens https://www.bidblitz.co.zw/ in a Trusted Web Activity using Google's Android Browser Helper. The browser handles sign-in, cookies, file selection and outbound links. The marketplace requires an internet connection. A browser with Custom Tabs support can show its toolbar if it cannot verify the domain.

## Build and sign

Install JDK 17, Android SDK Platform 36 and Build Tools 35.0.0. From this directory, run `./gradlew :app:assembleRelease`. The unsigned APK is under `app/build/outputs/apk/release/`.

Sign the APK with Android Build Tools `apksigner sign --ks /private/path/bidblitz-release.p12 --ks-key-alias bidblitz --out BidBlitz.apk app/build/outputs/apk/release/app-release-unsigned.apk`. Enter the keystore password when prompted. Run `apksigner verify --verbose --print-certs BidBlitz.apk` and compare its SHA-256 certificate fingerprint with `../public/.well-known/assetlinks.json`.

Keep the release key private. Retain the application ID and signing key and increase the version code in `app/build.gradle` for future APK updates. If Google Play App Signing is enabled later, add the Play app-signing certificate fingerprint to the domain association before distributing through Play.

## 1.1.0 notification release (source only)

Adds Android notification permission, Android Browser Helper notification delegation, verified message deep links, and a launch-context marker to suppress website app-download nudges. Do not distribute the unsigned output or replace the current download until a release signed with the original key is verified and tested on Android 13+.

The existing service worker can show OS notifications when the web client receives a foreground Realtime event and the user grants permission. Closed-app/background delivery needs a push subscription and server-side delivery pipeline; the Android manifest alone does not enable it. Verify notification attribution, denied permission handling, tapping into the correct conversation, and logout before releasing.

## Update distribution

The public release is controlled by android/distribution/release.json, not by the source version in app/build.gradle. Before increasing its versionCode, sign the new APK with the original signing key, verify package name/version/certificate with Android build tools and test installation over the prior APK. Split the signed APK bytes into the release directory, record the byte length, part count and SHA-256, then update release.json. The web build refuses to publish mismatched bytes and generates a public android-release.json plus the installer. App launch passes the numeric version code to the website; 1.0.0 is inferred only for a recognizable legacy TWA launch. Update prompts are optional and reappear after 24 hours; no update is shown before a higher signed release is staged. Native FCM is a separate integration requiring Firebase project configuration and secure token binding.

## Notification operations

Web Push now registers an opt-in device and sends marketplace messages and listing review events via the existing Supabase trigger. Tap the notification or its action to open the correct conversation, listing, or staff review queue. Notification copy deliberately excludes private message text. Muted conversations do not receive background push. Email preferences and the existing message email cooldown remain unchanged until device delivery is confirmed; merely installing an APK is not evidence of an active subscription. Direct FCM integration and native application attribution require additional configuration and a signed Android update.

## Native Firebase delivery (unreleased)
Android client configuration is included. Production server uses FIREBASE_SERVICE_ACCOUNT_JSON only; never commit the service account. Native pairing requires a signed-in browser session, a two-minute one-use code, Android permission, and device secret for token rotation. Native source must be built, signed with the original key, and tested before publication. Existing Web Push and email fallback stay available.

## One-time signing-key transition for 1.1.0

If the original key cannot be recovered, release 1.1.0 only with the owner's backed-up replacement key. Do not claim it is an in-place upgrade from 1.0.0. In GitHub Settings > Environments, create android-release, restrict deployments to main, and add environment secrets ANDROID_KEYSTORE_BASE64 (base64 of the keystore), ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_PASSWORD, ANDROID_KEY_ALIAS. Never put these values in repository files or logs. Run Actions > Sign Android release manually from main. Download only the signed APK and its certificate/checksum report. Before publishing, verify the certificate, add its fingerprint to public/.well-known/assetlinks.json (preserve the previous fingerprint), test fresh installation and native notifications on Android, and stage the signed APK and metadata with reinstallBeforeVersionCode: 2. The current release remains 1.0.0 until verified signed bytes are available. Future versions must retain the replacement key.
