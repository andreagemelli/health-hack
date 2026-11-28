// What a Companion (or the web Check-in button) sends. Daily summaries only: no raw samples, no location.
// ponytail: in-memory and keyed by a 5-char pairing code anyone could guess; per-hero tokens + DB if this outlives the demo.
import crypto from 'node:crypto';
export const CODE = /^[A-HJ-NP-Z2-9]{5}$/; // no 0/O/1/I to keep codes readable
export const WATER_CAP = 20; // glasses per day that still count

export const issued = new Map(); // code -> issued at (ms): handed to an app that has no Hero in town yet
export const MAX_ISSUED = 1000;
export const ISSUED_TTL_MS = 24 * 60 * 60 * 1000;
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
// A code for the app-first flow: the phone creates it, the world binds to it later. Pass one to re-issue it after a restart.
// Unused codes (not bound, no data) expire after ISSUED_TTL_MS; returns null when MAX_ISSUED live codes are out.
export function issueCode(want, { isBound = () => false, now = Date.now() } = {}) {
  for (const [c, at] of issued) if (now - at > ISSUED_TTL_MS && !latest.has(c) && !isBound(c)) issued.delete(c);
  let code = String(want || '').toUpperCase();
  if (!CODE.test(code)) do code = Array.from(crypto.randomBytes(5), (b) => CHARS[b % CHARS.length]).join(''); while (issued.has(code) || latest.has(code));
  if (!issued.has(code) && issued.size >= MAX_ISSUED) return null;
  issued.set(code, now);
  return code;
}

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
    // Finished workouts from any source: [{ id, type: 'Running' | 'soccer' | ..., withOthers? }], at most 10 per call.
    workouts: Array.isArray(body.workouts)
      ? body.workouts.slice(0, 10).filter((w) => w && w.id && w.type)
        .map((w) => ({ id: String(w.id).slice(0, 64), type: String(w.type).slice(0, 40), withOthers: w.withOthers === true }))
      : undefined,
  };
  if (!s.workouts?.length) delete s.workouts;
  return s.steps === undefined && s.sleepMinutes === undefined && s.restingHr === undefined && !s.checkin && !s.workouts ? null : s;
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
