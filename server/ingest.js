// What a Companion (or the web Check-in button) sends. Daily summaries only: no raw samples, no location.
// ponytail: in-memory and keyed by a 5-char pairing code anyone could guess; per-hero tokens + DB if this outlives the demo.
export const CODE = /^[A-HJ-NP-Z2-9]{5}$/; // no 0/O/1/I to keep codes readable
export const WATER_CAP = 20; // glasses per day that still count

export const latest = new Map(); // code -> { steps, water, sleepMinutes, restingHr, at }

const num = (v, max) => (Number.isFinite(v) && v >= 0 && v <= max ? Math.round(v) : undefined);

// Returns a clean summary, or null when the payload can't be trusted at all.
export function parseSummary(body) {
  const code = String(body?.code || '').toUpperCase();
  if (!CODE.test(code)) return null;
  const s = {
    code,
    steps: num(body.steps, 200_000),
    sleepMinutes: num(body.sleepMinutes, 24 * 60),
    restingHr: num(body.restingHr, 250),
    checkin: body.checkin === 'water' ? 'water' : undefined,
  };
  return s.steps === undefined && s.sleepMinutes === undefined && s.restingHr === undefined && !s.checkin ? null : s;
}

// Merges a summary into the code's running day. Steps are day totals (never go down); water counts Check-ins.
export function merge(code, s) {
  const prev = latest.get(code) || { steps: 0, water: 0 };
  const next = { ...prev, at: Date.now() };
  if (s.steps !== undefined) next.steps = Math.max(prev.steps, s.steps);
  if (s.sleepMinutes !== undefined) next.sleepMinutes = s.sleepMinutes;
  if (s.restingHr !== undefined) next.restingHr = s.restingHr;
  if (s.checkin === 'water') next.water = Math.min(WATER_CAP, prev.water + 1);
  latest.set(code, next);
  return { prev, next };
}
