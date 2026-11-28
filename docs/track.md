# Track: Play

Source: the organizers' challenge sheet and kickoff decks (Alan, Qovery, Thryve), 28 Nov 2026. The PDFs are kept locally in `context/`.

## The challenge
"Make health prevention a game people want to play." Pick a topic or bring your own. Every project needs two ingredients: **health prevention** and **a game mechanic**.

| Topic | Idea | Example demo |
| --- | --- | --- |
| 1. Fair Play | Keep people with very different activity levels equally engaged. Ranking by raw steps only rewards people who are already active. | The same group under today's step ranking and under our mechanic, side by side, with a "why did I get this result?" view per player. Someone at 3,000 steps a day who improves by 40% can beat someone at 12,000 who stays flat. |
| 2. Just-Right Challenge | Adapt each challenge to the person and the day: hard enough to motivate, never pushing someone who is run down. | One person on a good day and a bad day, then two people on the same day. Well rested: "walk 8,000 steps today". Poor sleep: "10-minute stretch". A rest day is a valid answer. |
| 3. Player stats (self-assessment) | Make people want to measure themselves regularly and honestly (weight and waist check-in, push-ups, sit-to-stand, balance, mobility…). Reward showing up and consistency, not the number. | AI that counts reps or coaches form, tests adapted to the person, a "fitness age" against people your age, a check-in people look forward to. |
| 4. Proof of Habit | Check a real-world habit happened, without feeling like surveillance. At least 3 habits, at least 2 signal kinds (phone motion, barometer, audio, pose, wearable), AI combines them into a confidence score: verified, retake or cheat. | Three habits verified live, one cheat caught, a kind "can you retake that?" for an unclear case. Signals processed on the spot, nothing stored. |
| 5. Own idea | Any other way to make prevention a game, with both ingredients. | |

## What the jury looks at (Play)
1. A live demo on realistic data.
2. The two ingredients: health prevention and a game mechanic.
3. Fun: would a player come back tomorrow?
4. Care: no pushing people who are run down, no shaming, no medical advice.

## Result
Third place on the main track, the Alan **Play** challenge and the Qovery **Claude in Production** challenge.

## Main track and side challenges
- **Main track** (every project): "Build a product that helps people stay healthy." Prizes €2,000 / €1,000 / €500.
- **Alan side challenges** (€200 each, winner drawn among teams that complete it): Play (ours); Mo (a companion that remembers, acts, speaks first); Spot it early (find an early health pattern in Thryve's wearable data and help the person act; must use Thryve's dataset).
- **Qovery side challenges** (do all three, winner drawn at random):
  - [x] **Live on Qovery:** public URL the jury can open; checked automatically, must work at 18:00.
  - [x] **Claude in production:** the deployed app calls Claude through the hackathon gateway: Anthropic SDK, base URL `HACKATHON_AI_BASE_URL`, key `HACKATHON_AI_KEY` (set on the Qovery service, key as a secret), model `claude-sonnet` (per the Qovery prompt). Show the feature in the demo.
  - [x] **Ship like a team:** preview environments on, and at least one pull request with its own preview URL.
- Prompts for each step: team space at https://hackathon2026.qovery.com/.

## Deadlines
- **18:00** submissions close on Devpost: https://ai-health-hack-2.devpost.com
- 18:30 first pitch round · 19:45 final (top 5) · 20:30 winners

## Our design (grill session, 28 Nov)
Terms are defined in `GLOSSARY.md`; the big decisions are in `docs/adr/` (0002 stack, 0003 real life grows the Hero).

**Lead topic: Just-Right Challenge.** The pitch opens with it. Fair Play survives in how Parties are matched. Player stats becomes Check-ins.

**Core loop.** Real life grows the Hero, and the game spends what real life earned:
- **Attributes:** Strength from the gym, Dexterity from cardio, Constitution from any sport, Wisdom from Long Rest and yoga, Intelligence from meditation and mind Check-ins, Charisma from doing things with others. Each one does something in the Catacombs (`ATTRIBUTE_INFO` in `server/hero.js`).
- **Profession:** Cooking grows from healthy-meal Check-ins and is optional.
- **Mana:** filled by water Check-ins. Only water counts; alcohol is never tracked.

**Today's Quest (Just-Right).** It has a tier: Rest, Light, Normal or Bold. Two signals set it: last night's Long Rest compared with the player's own 14-day baseline, and resting heart rate compared with their own baseline. Poor sleep or a raised resting heart rate always caps the tier at Light or Rest. The activity it asks for targets the Attribute the player has neglected most. The wording stays descriptive, never "you're sick".

**XP and Level.** XP comes from completing today's Quest (whatever its size), from the streak of days shown up (rest days count), and from beating your own 14-day baseline. Raw totals never earn XP.

**Never left out (enforced in code):**
- No Attribute ever drops and no progress is lost.
- Rest days don't break a streak.
- After days away, the first Quest back is tiny and gives the full reward, plus a "welcome back" chest.
- Small steps get small rewards: XP for every Check-in, cosmetic gear at 3, 7 and 14-day streaks.
- Heroes are never compared on raw totals.
- Parties are matched by Level, so a player who shows up less plays with Heroes at their own Level. Harder Dungeons drop better rewards.

**The world.**
- A shared real-time 3D town. Synthetic Heroes, driven by Thryve profiles, live alongside real players.
- When the player is away, their Hero mirrors their day: it walks when they walk and camps when they sleep. The player can also take control.
- **Dungeons** are pure play with friends, with no health task inside. The mechanic is survivors-like: waves come in, Heroes attack automatically, and each Hero has a class Ability the player triggers at the right moment. The difficulty scales with the Party's progression.
- **NPCs** live in a fantasy Paris (Lumière), one per landmark, each walking a routine and owning one habit best done together (ADR 0004). Claude voices them, and code filters what they say against the care rules. Claude does nothing else in production.
- **Écus**, the town's coin, come from the Catacombs and from doing habits together, and buy cosmetic gear at the Louvre Boutique or gifts for a Hero standing next to you.

**Joining.**
- Anyone can join from a QR code on the web, with a nickname only.
- A player who shares data starts from it. Everyone else answers a few lifestyle questions and gets a Starter Hero.
- The Companion is a native phone app, pitched as a Mo-style companion. It reads the phone's health store (Apple Health, Health Connect: anything a watch or app wrote there), sends daily summaries only (no raw samples, no location), and shows a preview of the Hero. It syncs whenever it's opened.
- The Alan app has no API, so nothing comes from it.
- Android audience members can install the Companion from an APK link. iPhone audience members join on the web.

**Data.** The Thryve dataset is loaded into the app's database at runtime by a seed script run from a laptop. It never goes into git or the Docker image. The database is wiped after the event.

**Built since** (see `README.md` for the full tour): the Companion runs in Expo Go on iPhone and Android (steps from the phone's sensor, Apple Watch through an iOS Shortcut), the town became Lumière with habit-owning townsfolk and Écus (ADR 0004), Heroes are rigged KayKit characters, and co-op dungeons, friends and chat are in.

**Named:** the game is Heroes of Lumière, the phone app is the Lumière Companion, the town is Lumière.

**Open:** the demo script.
