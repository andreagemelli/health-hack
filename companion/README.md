# Hero Companion (iPhone)

The phone app that carries your real-life data to your Hero (see `GLOSSARY.md`, Companion). It runs in **Expo Go**, so there's no Xcode build:

- **Steps:** live steps from the iPhone's motion sensor (CoreMotion through `expo-sensors` Pedometer). It sends today's total to `POST /api/ingest` every few seconds while the app is open.
- **Water:** a button sends a Check-in, which fills Mana.
- **Privacy:** only today's step total and Check-ins leave the phone.

## Run it
1. Install **Expo Go** from the App Store on the iPhone.
2. `cd companion && npm install && npx expo start --tunnel`. The tunnel works even when the phone and laptop are on different networks.
3. Scan the QR code with the iPhone camera, and allow Motion & Fitness access.
4. Open the game in a browser, join, and type the **Companion code** from the HUD into the app.

The server address defaults to the production URL. Change it under "Server address" on the link screen, for example to test a PR preview. The app remembers the code and relinks automatically when you reopen it.

## Not yet
- Sleep and resting heart rate (HealthKit) need a native build with Xcode. Until then, Health Auto Export can post them to `/api/ingest`.
- Android: a separate Health Connect build.
