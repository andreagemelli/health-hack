# Heroes of Lumière

**A multiplayer health-prevention game: what you do in real life grows your Hero in a shared 3D town.**

Walk, sleep well, drink water, cook a healthy meal, meditate or train with friends, and your Hero gets stronger, unlocks gear and earns Écus. Inside the game, everything is play: explore Lumière (a fantasy Paris), chat, team up with friends, and run co-op dungeons with the strength real life gave you. The game never rewards screen time over real life, never pushes someone who is run down (rest is a valid answer), and never compares players on raw totals.

Built at **AI Health Hack #2 (Alan × Qovery × AWS)**, Play track: *"make health prevention a game people want to play"*. The lead topic is the **Just-Right Challenge**: today's Quest is sized to how you slept and how rested you are. See `docs/track.md`.

## 🏆 Awards

At AI Health Hack #2 (Paris, 28 November 2026) Heroes of Lumière won three prizes:

- 🥉 **Third place**, main track
- 🎮 **Play challenge**, by Alan
- 🚀 **Claude in Production challenge**, by Qovery

> **Archived.** The hackathon is over and this repo stays up as a record of what we built on the day. The Qovery deployment and the hackathon Claude gateway were shut down by the organizers, so there is no live URL. Everything still runs locally (see below): without the gateway, the townsfolk and the quiz use their built-in lines and questions.

## What's in it

### The world (web, `src/`)
- **Lumière**, a fantasy Paris in 3D: the Eiffel Tower, Notre-Dame, the Seine, the Louvre, Sacré-Cœur and Alan HQ, with a minimap and a wayfinder.
- **Your Hero**: a rigged, animated KayKit character (knight, barbarian, mage, rogue, hooded rogue) holding the gear you earned. Create it in the 3-step **Hero Forge**, or on the phone.
- **Townsfolk who each own one real-life habit** (`server/paris.js`, ADR 0004). Claude voices them through the hackathon gateway, and code filters every line against the care rules.

  | NPC | Habit | Grows |
  | --- | --- | --- |
  | Père Anselme | one-minute breath circle | Intelligence |
  | Coach Margaux | Seine Run Club | Dexterity, Constitution |
  | Maître Bastien | strength hour | Strength, Constitution |
  | Gus, the café | water, a cooked meal | Mana, Cooking |
  | Mo, Alan HQ | today's Just-Right Quest, a Long Rest | Wisdom |
  | Madame Colette | the Boutique | cosmetic gear for Écus |

- **Live town quiz**: everyone answers the same health-prevention question at once. Claude writes the questions, code checks them, and a right answer grows Intelligence.
- **Together counts**: meditating, running or training alongside another real Hero earns Écus and Charisma.
- **Social**: town chat, Friends (requests, live presence, cheers, raid invites) and emotes.
- **Co-op dungeons**: four biomes, aimed attacks, a live lobby and one-click invite links. Your Attributes, earned in real life, set your power. Nothing in a dungeon grows an Attribute.
- **Hero menu** (`C`), today's Quest (`Q`), dungeons (`M`), friends (`F`), and a **Fair Play & Just-Right demo** that explains the scoring.

### The Companion (phone, `companion/`)
An Expo app for iPhone and Android that carries your real-life data to your Hero (see `companion/README.md`):
- **Hero**: the same 3D Hero as in town, Level, XP, Attributes, gear, and customisation.
- **Train**: today's Just-Right Quest, live steps, and logging sports and check-ins. Every action shows exactly what it grew.
- **Learn**: the live quiz and Calm (guided breathing, together with others).
- **Settings**: the Companion code, permissions, a gentle daily reminder, and the Apple Watch link through an iOS Shortcut.

Only daily totals and what you log leave the phone. Pair it with a game account from either side: make a Hero on the phone, or type the code from the game.

### Health rules, enforced in code
- **Real life only**: Attributes grow only from real life (ADR 0003). Écus are spent, never grown, and can't buy Attributes or earned gear.
- **Daily caps**: each kind of activity counts a few times a day, so consistency matters more than volume. Rest days count, and nothing is ever taken away.
- **Care filter**: Claude's output passes `careSafe()` in `server/care.js`. No medical advice, no diagnosis, no shaming.
- **Just-Right sizing**: a short night or a raised resting heart rate always caps today's Quest at Light or Rest.

## Run it locally

Requirements: Node 22+, npm. Optional: Postgres (accounts live in memory without it). The hackathon Claude gateway is closed, so the built-in lines and questions are used.

```bash
npm install
AUTH_SECRET=dev-local-only npm run dev     # http://localhost:8080, hot reload, server restarts on change
```

Production build: `npm run build && NODE_ENV=production AUTH_SECRET=... npm start`.

| Variable | Needed | What for |
| --- | --- | --- |
| `AUTH_SECRET` | yes | signs login tokens; the server refuses to start without it |
| `PORT` | no | default `8080` |
| `DATABASE_URL` | no | Postgres for accounts and Heroes (on Qovery, an alias to the `postgres` service) |
| `HACKATHON_AI_BASE_URL`, `HACKATHON_AI_KEY` | no | Claude through the hackathon gateway (NPC lines, quiz questions). The key is a secret, never in the repo |
| `WEARABLE_DATA_DIR` | no | folder with the wearable dataset that drives Synthetic Heroes (default `context/data/thryve`, local only; the dataset was licensed for the hackathon only and is not part of this repo) |
| `SEED_TOKEN` | no | protects `POST /api/seed/synthetic` |

**Companion on your phone**: `cd companion && npm install && npx expo start` (add `--tunnel` on venue Wi-Fi), scan the QR code with Expo Go, and set the server address to your laptop (`http://<laptop-ip>:8080`) on the link screen. Details and the Android APK build are in `companion/README.md`.

**Landing site**: `cd site && npm install && npm run dev` (see `site/README.md`).

### Controls (world)
`WASD` / arrows move, `Shift` sprints, `Space` jumps (twice for a flip), `E` dashes, `1`–`4` emotes, `C` Hero menu, `Q` Quest, `M` dungeons, `F` friends, `Esc` closes a panel. Dungeon controls are shown in the dungeon HUD.

### Checks and scripts
- `scripts/check.sh`: the harness. It runs the data and secret guards plus all unit tests (`npm test`), and hooks run it too.
- `node scripts/e2e-link.mjs [server]`: end-to-end check that what the phone does shows on the Hero in town. It works against a preview URL.
- `node scripts/seed-wearables.mjs <dir> [server] [token]`: pushes the local wearable dataset to a running server at runtime. The data is never committed or baked into an image.

## Deploy

During the hackathon it ran on Qovery (now shut down): the `town` app (this repo's `Dockerfile`), the `site` app (`site/Dockerfile`) and a `postgres` database, with a preview environment and URL for every pull request. Both Dockerfiles still build and run anywhere that hosts a container; set `AUTH_SECRET` (and optionally `DATABASE_URL`).

## Repo map

| Path | What |
| --- | --- |
| `server/` | one Node process: Express API, Colyseus rooms (`town.js`, `dungeonRoom.js`), game rules (`hero.js`, `profile.js`, `gear.js`, `paris.js`, `quiz.js`, `meditation.js`, `friends.js`, `shop.js`), care filter, and tests (`*.test.js`) |
| `src/` | the 3D world (React Three Fiber): `main.jsx`, `TownWorld.jsx`, `ParisLandmarks.jsx`, `Hero.jsx` + `KayKitBody.jsx`, dungeons, HUD and modals, `HeroViewer.jsx` (`/hero?code=` for the phone) |
| `public/heroes/` | KayKit Adventurers models (CC0, Kay Lousberg, `LICENSE-KayKit.txt`), trimmed for phones |
| `companion/` | the Expo phone app |
| `site/` | the landing site (its own Qovery service) |
| `docs/` | `track.md` (brief and design), `design-sync.md` (world ↔ Companion checklist), `graphics.md`, `adr/` (decisions) |
| `GLOSSARY.md` | the domain language: Hero, Attribute, Check-in, Quest, Long Rest, Dungeon, Party, Companion… |
| `scripts/` | `check.sh`, e2e and seeding scripts |

## Credits
Characters and props: [KayKit Adventurers](https://kaylousberg.itch.io/kaykit-adventurers) by Kay Lousberg (CC0). Font: Nunito (Google Fonts). Synthetic wearable data: Thryve (hackathon licence, never committed).
