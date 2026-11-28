# Lumière Companion (iPhone and Android)

The phone app that carries your real-life data to your Hero (see `GLOSSARY.md`, Companion). It runs in **Expo Go**, so there's no Xcode build (Android can also use its own APK, see below):

- **Steps:** live steps from the phone's motion sensor (`expo-sensors` Pedometer: CoreMotion on iPhone, the step sensor on Android). It sends today's total to `POST /api/ingest` every few seconds while the app is open.
- **Water:** a button sends a Check-in, which fills Mana.
- **Privacy:** only today's step total and Check-ins leave the phone.

## Tabs
- **Hero:** the same 3D KayKit Hero as in town (the server's `/hero` page in a WebView), Level and XP, Attributes, earned gear, and Customise (model, banner colour).
- **Train:** today's Just-Right Quest (sized by last night's sleep and resting heart rate, aimed at the Attribute you neglected most), live steps, and what grows each Attribute, tap to log.
- **Learn:** the live town quiz (Claude writes the questions, code checks them against the care rules) and Calm.
- **Settings:** Companion code and unlink, Motion permission, a gentle 9:00 reminder (local notification), and Apple Watch through an iOS Shortcut that posts today's totals to `/api/ingest`.

## Run it (iPhone)
1. Install **Expo Go** from the App Store on the iPhone.
2. `cd companion && npm install && npx expo start --tunnel`. The tunnel works even when the phone and laptop are on different networks.
3. Scan the QR code with the iPhone camera, and allow Motion & Fitness access.
4. Open the game in a browser, join, and type the **Companion code** from the HUD into the app.

The server address defaults to the production URL. Change it under "Server address" on the link screen, for example to test a PR preview. The app remembers the code and relinks automatically when you reopen it.

## Run it (Android)
**Quick, in Expo Go:** same as iPhone, but scan the QR code from inside Expo Go ("Scan QR code"). Expo Go for Android can't hold the Physical activity permission (Google Play policy), so the app counts steps itself from the accelerometer while it's open: good enough for the demo, less accurate than the phone's step sensor.

**Own APK (uses the phone's real step sensor):** JS bundled in, no Metro or tunnel needed.
1. Needs JDK 17 and the Android SDK (`JAVA_HOME`, `ANDROID_HOME`).
2. `cd companion && npm install && npm run android` (runs `expo prebuild --platform android` then `./gradlew assembleRelease`).
3. Install `android/app/build/outputs/apk/release/app-release.apk` on the phone (`adb install -r ...` over USB, or copy the file over and open it). It's signed with the debug key, which is fine for the demo.
4. Allow Physical activity when asked, then link with the **Companion code**.

## Not yet
- Reading HealthKit directly needs a native build with Xcode. Until then, the Apple Watch Shortcut in Settings posts sleep, resting heart rate and Watch steps to `/api/ingest`.
- Android day history: Android's step sensor can't report steps taken before the app opened (that needs Health Connect). For now the app picks up from the day total the server already has for your Hero and adds live steps on top.
