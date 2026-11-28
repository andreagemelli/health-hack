# ADR 0004: Fantasy Paris, Écus, and townsfolk who each own a habit

Date: 2026-11-28 · Status: accepted

The town becomes **Lumière**, a fantasy Paris: the Eiffel Tower over the Champ de Mars, Notre-Dame across the Seine, the Arc de Triomphe, the Louvre pyramid, Sacré-Cœur on its hill, Haussmann rooftops all around, and Alan HQ by the canal. Each landmark is the habitat of one NPC (`server/paris.js`). The NPC walks a daily routine there, Claude voices it through the gateway, and it owns one real-life habit that is best done together:

| NPC | Habitat | Habit | Grows | In play |
| --- | --- | --- | --- | --- |
| Père Anselme | Notre-Dame parvis | one-minute breath circle (time-checked) | Intelligence | more spell bolts; spell kills drop Écus |
| Coach Margaux | Champ de Mars | Seine Run Club (counts once the Companion's steps rise by 200) | Dexterity, Constitution | quicker feet, more HP |
| Maître Bastien | Arc de Triomphe | strength hour | Strength, Constitution | harder hits |
| Gus | Café du Chaudron | water, a cooked meal | Mana, Cooking | potions |
| Mo | Alan HQ | today's Just-Right Quest, a Long Rest | Wisdom | spells recharge faster |
| Madame Colette | Louvre Boutique | shop and gifts | (Charisma lowers prices) | cosmetic gear |

**Écus** are the town's coin. They come from play (each cleared Catacombs wave, coins dropped by spell kills) and from doing a habit **together**: another real Hero in the same gathering, or standing near the same NPC, or a team sport. They never come from raw volume, and the daily activity caps still apply. They buy cosmetic Boutique pieces, which, unlike earned gear, can be given to another Hero standing next to you.

This keeps ADR 0003: Attributes still grow only from real life. Écus are spent, never grown, and no Attribute or earned gear can be bought.

## Consequences
- The social loop is physical: meeting up in town (and in real life) is what earns Écus and Charisma, so the shop rewards company, not grind.
- A run-down player loses nothing: gatherings can be left at any time with no penalty, and Mo's Quest still caps the tier after a short night.
- Workouts from any source (wearables, other apps, other agents) arrive at `POST /api/ingest` as `workouts: [{ id, type, withOthers? }]`; `sportActivity()` in `server/profile.js` maps the sport name to an activity, and each `id` counts once.
