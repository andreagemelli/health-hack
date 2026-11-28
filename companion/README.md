# Hero Companion (iPhone)

The phone app that carries your real-life data to your Hero (see `GLOSSARY.md`, Companion). It runs in **Expo Go**, so there's no Xcode build:

- **Steps:** live steps from the iPhone's motion sensor (CoreMotion through `expo-sensors` Pedometer). It sends today's total to `POST /api/ingest` every few seconds while the app is open.
- **Water:** a button sends a Check-in, which fills Mana.
- **Privacy:** only today's step total and Check-ins leave the phone.

## Tabs
- **Hero:** the same 3D KayKit Hero as in town (the server's `/hero` page in a WebView), Level and XP, Attributes, earned gear, and Customise (model, banner colour).
- **Train:** today's Just-Right Quest (sized by last night's sleep and resting heart rate, aimed at the Attribute you neglected most), live steps, and what grows each Attribute, tap to log.
- **Learn:** the live town quiz (Claude writes the questions, code checks them against the care rules) and Calm.
- **Settings:** Companion code and unlink, Motion permission, a gentle 9:00 reminder (local notification), and Apple Watch through an iOS Shortcut that posts today's totals to `/api/ingest`.

## Run it
1. Install **Expo Go** from the App Store on the iPhone.
2. `cd companion && npm install && npx expo start --tunnel`. The tunnel works even when the phone and laptop are on different networks.
3. Scan the QR code with the iPhone camera, and allow Motion & Fitness access.
4. Open the game in a browser, join, and type the **Companion code** from the HUD into the app.

The server address defaults to the production URL. Change it under "Server address" on the link screen, for example to test a PR preview. The app remembers the code and relinks automatically when you reopen it.

## Not yet
- Reading HealthKit directly needs a native build with Xcode. Until then, the Apple Watch Shortcut in Settings posts sleep, resting heart rate and Watch steps to `/api/ingest`.
- Android: a separate Health Connect build.
