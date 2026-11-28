# health-hack <!-- TODO: final name -->

A game that makes health prevention fun: everyday signals from phones, wearables and health-app check-ins level up a player character in a light-hearted fantasy RPG that rewards balance and consistency, not grinding.
Built at AI Health Hack #2 (Alan × Qovery × AWS), Play track: see `docs/track.md` and `docs/adr/0001-play-track.md`.
Verify: `scripts/check.sh`
Stack: 3D web world (three.js + React Three Fiber, Vite) and Colyseus multiplayer on one Node server, see `docs/adr/0002-3d-web-world-and-native-companion.md`. Dev: `npm install && npm run dev` (port 8080, hot reload, server restarts on change). Prod: `npm run build && NODE_ENV=production npm start`.
Every pull request gets its own Qovery preview environment and URL (auto-preview is on for the `town` and `site` services).
Preview environments: open a pull request and Qovery builds that branch in its own environment.
