// A gathering: a habit done in the same place at the same time (Père Anselme's breath circle, the Seine Run Club).
// A session counts once it lasts minMs; overlapping with another Hero counts as "with others".
// `extra` rides along (e.g. steps at the start) so the caller can check real proof on finish. Never a competition.
export const MIN_MS = 60_000; // one minute of guided breathing
const STALE_MS = 5 * 60_000; // a session nobody finished is dropped

export function createCircle({ now = () => Date.now(), minMs = MIN_MS } = {}) {
  const sessions = new Map(); // code -> { name, startedAt, withOthers }

  const prune = () => {
    const t = now();
    for (const [code, s] of sessions) if (t - s.startedAt > STALE_MS) sessions.delete(code);
  };

  const markTogether = () => {
    if (sessions.size < 2) return;
    for (const s of sessions.values()) s.withOthers = true;
  };

  return {
    start(code, name, extra = {}) {
      prune();
      sessions.set(code, { name: String(name || 'Hero').slice(0, 20), startedAt: now(), withOthers: false, extra });
      markTogether();
      return this.status(code);
    },

    // Who is breathing with you right now (names only, never stats).
    status(code) {
      prune();
      markTogether();
      const mine = sessions.get(code);
      return {
        meditating: !!mine,
        elapsedMs: mine ? now() - mine.startedAt : 0,
        minMs,
        extra: mine?.extra,
        others: [...sessions].filter(([c]) => c !== code).map(([, s]) => s.name),
      };
    },

    // Ends the session. counted=false if it was shorter than a minute (no penalty, just no growth).
    finish(code) {
      const s = sessions.get(code);
      sessions.delete(code);
      if (!s) return { counted: false, reason: 'not meditating' };
      if (now() - s.startedAt < minMs) return { counted: false, reason: 'too short', extra: s.extra };
      return { counted: true, withOthers: s.withOthers, extra: s.extra };
    },

    names: () => { prune(); return [...sessions.values()].map((s) => s.name); },
  };
}

// Steps grow the Hero at milestones of the day's total, so walking counts without rewarding raw volume:
// each milestone is one "walk" activity, and the daily activity cap still applies on top.
export const STEP_MILESTONE = 2_500;
export const STRIDE = 250; // every 250 steps: a little XP and a cheer in town
export const strides = (prevSteps, steps) => Math.max(0, Math.floor(steps / STRIDE) - Math.floor(prevSteps / STRIDE));
export const stepMilestones = (prevSteps, steps) =>
  Math.max(0, Math.floor(steps / STEP_MILESTONE) - Math.floor(prevSteps / STEP_MILESTONE));
