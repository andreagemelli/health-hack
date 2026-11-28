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

## Main track and side challenges
- **Main track** (every project): "Build a product that helps people stay healthy." Prizes €2,000 / €1,000 / €500.
- **Alan side challenges** (€200 each, winner drawn among teams that complete it): Play (ours); Mo (a companion that remembers, acts, speaks first); Spot it early (find an early health pattern in Thryve's wearable data and help the person act; must use Thryve's dataset).
- **Qovery side challenges** (do all three, winner drawn at random):
  - [ ] **Live on Qovery:** public URL the jury can open; checked automatically, must work at 18:00.
  - [ ] **Claude in production:** the deployed app calls Claude through the hackathon gateway: Anthropic SDK, base URL `HACKATHON_AI_BASE_URL`, key `HACKATHON_AI_KEY` (set on the Qovery service, key as a secret), model `claude-sonnet` (per the Qovery prompt). Show the feature in the demo.
  - [ ] **Ship like a team:** preview environments on, and at least one pull request with its own preview URL.
- Prompts for each step: team space at https://hackathon2026.qovery.com/.

## Deadlines
- **18:00** submissions close on Devpost: https://ai-health-hack-2.devpost.com
- 18:30 first pitch round · 19:45 final (top 5) · 20:30 winners

## Our direction (to stress-test in the grill session)
A health-stats RPG: devices and check-ins are classified into stats, an avatar levels up, earns credits, collects gear and joins simple raids and dungeons. Fantasy look in a friendly, Alan-like style, inventory mechanics borrowed from classic MMOs, and a parody tone. Healthy, not grinding:
- **Fair Play:** rank by balance and personal improvement, not volume.
- **Just-Right:** daily quests scale with sleep and recovery; rest earns rewards.
- **Player stats:** periodic check-ins (and, as a stretch, at-home fitness tests) as the character sheet.

Open questions: which topic leads the pitch, the stack, the name, what Claude does in production (narrator, quest generation, "why did I get this result?" explanations), and how the Thryve data populates the world.
