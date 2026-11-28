export function bestWave(biome) {
  try { return Number(localStorage.getItem(`hh_best_${biome}`)) || 0; } catch { return 0; }
}
