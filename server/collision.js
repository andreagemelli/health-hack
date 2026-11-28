export const TOWN_RADIUS = 21.2;

export const OBSTACLES = [
  { type: 'circle', x: 0, z: 0, r: 1.4 }, // center well
  { type: 'box', x: 0, z: -7, hw: 2.55, hd: 2.05 }, // inn
  { type: 'circle', x: 2.6, z: -5.0, r: 0.7 }, // Gus NPC
  { type: 'box', x: 7.5, z: -3.5, hw: 1.5, hd: 0.7 }, // dungeon portal archway
  // 4 lantern posts
  { type: 'circle', x: -4.5, z: 3.2, r: 0.45 },
  { type: 'circle', x: 4.5, z: 3.2, r: 0.45 },
  { type: 'circle', x: -4.5, z: -3.2, r: 0.45 },
  { type: 'circle', x: 4.5, z: -3.2, r: 0.45 },
  // 8 trees
  ...[-10, 9, -7, 11, 3, -13, 13, -4].map((x, i) => ({
    type: 'circle',
    x,
    z: [-4, -8, 9, 6, 12, 3, -2, -12][i],
    r: 0.85,
  })),
];

export function resolveCollision(x, z) {
  let nx = x;
  let nz = z;

  for (const obs of OBSTACLES) {
    if (obs.type === 'circle') {
      const dx = nx - obs.x;
      const dz = nz - obs.z;
      const dist = Math.hypot(dx, dz);
      if (dist < obs.r) {
        const angle = dist > 0.0001 ? Math.atan2(dz, dx) : 0;
        nx = obs.x + Math.cos(angle) * obs.r;
        nz = obs.z + Math.sin(angle) * obs.r;
      }
    } else if (obs.type === 'box') {
      const dx = nx - obs.x;
      const dz = nz - obs.z;
      if (Math.abs(dx) < obs.hw && Math.abs(dz) < obs.hd) {
        const penX = obs.hw - Math.abs(dx);
        const penZ = obs.hd - Math.abs(dz);
        if (penX < penZ) {
          nx = obs.x + (dx >= 0 ? obs.hw : -obs.hw);
        } else {
          nz = obs.z + (dz >= 0 ? obs.hd : -obs.hd);
        }
      }
    }
  }

  const r = Math.hypot(nx, nz);
  if (r > TOWN_RADIUS) {
    nx = (nx / r) * TOWN_RADIUS;
    nz = (nz / r) * TOWN_RADIUS;
  }

  return { x: nx, z: nz };
}
