# BidBlitz for Android

The Android app opens [the live BidBlitz marketplace](https://www.bidblitz.co.zw/) in a Trusted Web Activity. Website releases appear in the app. Changes to Android permissions, Firebase integration, intent filters or other native code require a signed Android release.

## Set up a Windows development PC

1. Install [Git for Windows](https://git-scm.com/downloads/win), [VS Code](https://code.visualstudio.com/download) and [Node.js](https://nodejs.org/en/download). Use Node 22.x to match the repository's quality workflow. Open a new PowerShell window after installation.
2. Install [Android Studio](https://developer.android.com/studio) and [Temurin JDK 17 for Windows x64](https://adoptium.net/temurin/releases/?version=17). Set JAVA_HOME to the JDK 17 folder. In Android Studio choose it as the Gradle JDK.
3. In Android Studio's SDK Manager, install Android SDK Platform 36, Platform-Tools and Build-Tools 35.0.0. Enable “Show Package Details” to select that build-tools version. Add the SDK's platform-tools folder to your Windows PATH for adb. Set ANDROID_HOME to the SDK location shown in SDK Manager if you build from PowerShell.
4. Clone the project and install web dependencies.

   ```powershell
   git clone https://github.com/AndrewHYN/BidBlitz.git
   cd BidBlitz
   npm ci
   Copy-Item .env.example .env.local
   ```

   For local browsing, set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local to your development project's values. Set NEXT_PUBLIC_SITE_URL to http://localhost:3000. Run `npm run dev` and open that address. Use the development project for test listings. See [.env.example](../.env.example) for optional integrations.
5. Open the repository's android directory as an Android Studio project and sync Gradle. On your Galaxy A54, tap **Settings → About phone → Software information → Build number** seven times. In **Developer options**, enable USB debugging. Connect a data-capable USB cable, unlock the phone and accept the debugging prompt. If Windows cannot see it, install the [Samsung USB driver](https://developer.samsung.com/android-usb-driver).

   ```powershell
   adb devices
   cd android
   .\gradlew.bat :app:assembleDebug
   ```

   The debug APK uses a development signing key. Use a test device or emulator for debug installation if the published app is installed on your A54. For everyday web changes, test localhost in your PC browser and the signed production app on the phone. [Android's device testing guide](https://developer.android.com/studio/run/device)

## Current distribution

The signed installer and release manifest are served at [BidBlitz 1.1.0](https://www.bidblitz.co.zw/downloads/BidBlitz-1.1.0.apk) and [Android release metadata](https://www.bidblitz.co.zw/downloads/android-release.json). Version 1.1.0 uses version code 2, package zw.co.bidblitz.app and a new signing certificate. A 1.0.0 user must download 1.1.0, uninstall 1.0.0 and install the new APK. Marketplace accounts and listings are stored online. Future updates must use the 1.1.0 signing key.

The native launcher supports optional notifications and verified message links. Pairing requires a signed-in session, notification permission and a short-lived one-use code. Production delivery requires FIREBASE_SERVICE_ACCOUNT_JSON on the server. Test notification receipt, denial, opening the correct conversation and logout on a physical device.

## Build and verify a release

Use the Gradle wrapper, JDK 17, SDK 36 and Build-Tools 35.0.0. Run `./gradlew :app:assembleRelease` from android on Linux or macOS. The unsigned output is under app/build/outputs/apk/release/. Use the repository's **Sign Android release** workflow on main with the android-release environment and its backed-up signing key.

Before publishing, check the package and version with `aapt dump badging`, then run `apksigner verify --verbose --print-certs` on the signed file. Match the active SHA-256 signer to [the app-link association](../public/.well-known/assetlinks.json). Test installation over the previous release and verify notifications on Android 13 or later. If Play App Signing is added, include the Play app-signing certificate in the association.

Increase the version code in app/build.gradle for a native release. Stage the verified signed APK in parts with its byte length and checksum in distribution/release.json. The web build checks the parts before generating the public installer and manifest. The app uses that manifest for optional update prompts.
