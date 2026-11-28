// Hero progress survives redeploys: every profile (Level, XP, Attributes, gear, Écus, look, log) and the
// account -> Companion code link are saved in Postgres and loaded back at startup.
// Saving is a periodic flush of what changed, plus a final flush on shutdown, so every code path that
// changes a profile is covered without touching it.
// ponytail: a crash between flushes loses up to FLUSH_MS of progress; save on each write if that ever matters.
export const FLUSH_MS = 5000;

export async function setupProfiles(db) {
  await db.query(`create table if not exists hero_profiles (
    code text primary key, username_key text, data jsonb not null, updated_at timestamptz not null default now())`);
  await db.query('create index if not exists hero_profiles_user on hero_profiles (username_key)');
}

// Fills the in-memory maps from the database. Returns how many Heroes came back.
export async function loadProfiles(db, { profiles, codeByUser, latest } = {}) {
  const { rows } = await db.query('select code, username_key, data from hero_profiles order by updated_at asc');
  for (const r of rows) {
    profiles.set(r.code, r.data);
    if (r.username_key) codeByUser.set(r.username_key, r.code);
    if (latest && r.data?.summary) latest.set(r.code, r.data.summary);
  }
  return rows.length;
}

// Writes every profile whose content changed since the last flush. `saved` remembers what is on disk.
export function makeFlusher(db, { profiles, codeByUser }) {
  const saved = new Map(); // code -> JSON last written
  let running = null;
  const flush = async () => {
    if (running) return running; // one flush at a time
    running = (async () => {
      const userByCode = new Map([...codeByUser].map(([u, c]) => [c, u]));
      let written = 0;
      for (const [code, p] of profiles) {
        const json = JSON.stringify(p);
        const user = userByCode.get(code) || null;
        if (saved.get(code) === `${user}|${json}`) continue;
        try {
          await db.query(
            `insert into hero_profiles (code, username_key, data, updated_at) values ($1, $2, $3, now())
             on conflict (code) do update set username_key = excluded.username_key, data = excluded.data, updated_at = now()`,
            [code, user, json],
          );
          saved.set(code, `${user}|${json}`);
          written += 1;
        } catch (e) {
          console.error('db: hero profile save failed', code, e.message);
        }
      }
      return written;
    })();
    try { return await running; } finally { running = null; }
  };
  // what was just loaded is already on disk
  flush.markSaved = () => {
    const userByCode = new Map([...codeByUser].map(([u, c]) => [c, u]));
    for (const [code, p] of profiles) saved.set(code, `${userByCode.get(code) || null}|${JSON.stringify(p)}`);
  };
  return flush;
}
