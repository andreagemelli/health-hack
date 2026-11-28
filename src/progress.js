const keyFor = (biome, username) => {
  const u = String(username || '').trim().toLowerCase();
  return u ? `hh_best_${u}_${biome}` : `hh_best_${biome}`;
};

export function bestWave(biome, username = '', serverWaves = null) {
  const srv = Number(serverWaves?.[biome]) || 0;
  let loc = 0;
  try { loc = Number(localStorage.getItem(keyFor(biome, username))) || 0; } catch {}
  return Math.max(srv, loc);
}

export function saveBestWave(biome, wave, username = '') {
  const w = Number(wave) || 0;
  if (w <= 0) return;
  try {
    const k = keyFor(biome, username);
    const prev = Number(localStorage.getItem(k)) || 0;
    if (w > prev) localStorage.setItem(k, String(w));
  } catch {}
}
