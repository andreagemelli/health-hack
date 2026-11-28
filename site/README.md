# Landing site

Public entry page: what Health Hack Town is, a button into the world (which has its own register and login), and the Companion app. Static, no server. It is its own package so it deploys as a separate Qovery service on its own URL.

Tokens, font and radius rules mirror the world and the Companion: see `docs/design-sync.md`. It follows the system light or dark theme.

## Run
`cd site && npm install && npm run dev`

## Deploy on Qovery (second application in the same environment)
- Source: this GitHub repo, root path `site`, build mode `DOCKER`, Dockerfile `Dockerfile`.
- Port `8080`, publicly accessible (HTTPS and TLS are automatic).
- Build-time variables (they are baked into the page):
  - `VITE_WORLD_URL`: public URL of the world service, e.g. `https://<world>.qovery.dev`.
  - `VITE_COMPANION_URL`: where "Get the app" goes (an Expo Go / EAS link). Until it is set the button scrolls to the Companion steps.
- Nothing secret lives here, and `context/` and the Thryve data are never copied in.

## Screenshots
`public/img/*.jpg` are real captures of the world run locally from `main` (Hero "Mira", activity posted through the Companion API, no dataset). The two phone images are the Companion code rendered through Expo web at 390x844 against that local world. Re-capture them when the look changes.
