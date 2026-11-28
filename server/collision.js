export const TOWN_RADIUS = 56;

// World landmarks & collision shapes.
// Core plaza coordinates (well, inn, Gus, dungeon portal, 4 plaza lanterns) are preserved
// for backwards compatibility with server/town.js and tests.
export const OBSTACLES = [
  { type: 'circle', x: 0, z: 0, r: 1.85 }, // Heartstone Plaza fountain
  { type: 'box', x: 0, z: -7, hw: 2.75, hd: 2.25 }, // Hearth & Kettle Tavern
  { type: 'circle', x: 2.6, z: -5.0, r: 0.7 }, // Gus NPC
  { type: 'box', x: 7.5, z: -3.5, hw: 1.55, hd: 0.75 }, // Arcane Dungeon Portal
  // 4 plaza lantern posts
  { type: 'circle', x: -4.5, z: 3.2, r: 0.45 },
  { type: 'circle', x: 4.5, z: 3.2, r: 0.45 },
  { type: 'circle', x: -4.5, z: -3.2, r: 0.45 },
  { type: 'circle', x: 4.5, z: -3.2, r: 0.45 },
  // Sunspire Watchtower & Market Stalls (NW)
  { type: 'circle', x: -16, z: -15, r: 2.3 }, // watchtower base
  { type: 'box', x: -11, z: -10, hw: 1.6, hd: 1.1 }, // market stall 1
  { type: 'box', x: -15.5, z: -8.5, hw: 1.6, hd: 1.1 }, // market stall 2
  // Blacksmith Forge & Training Yard (E)
  { type: 'box', x: 21, z: 7, hw: 2.5, hd: 1.9 }, // forge building
  { type: 'circle', x: 16.5, z: 10.5, r: 0.6 }, // training dummy 1
  { type: 'circle', x: 18.5, z: 11.5, r: 0.6 }, // training dummy 2
  // Ancient Moonstone Ruins (SE)
  { type: 'circle', x: 24, z: 24, r: 1.5 }, // central obelisk pedestal
  // Campfire Glade (W)
  { type: 'circle', x: -24, z: 14, r: 1.1 }, // campfire ring
  { type: 'box', x: -27.5, z: 12.5, hw: 1.6, hd: 1.4 }, // adventurer tent
  // Cottage in the East Woods
  { type: 'box', x: 20, z: -16, hw: 2.3, hd: 1.9 },
  // Original & expanded trees (trunks)
  ...[
    [-10, -4], [9, -8], [-7, 9], [11, 6],
    [3, 12], [-13, 3], [13, -2], [-4, -12],
    [-22, -6], [-26, -18], [-8, -22], [6, -20], [16, -24], [28, -10],
    [30, 2], [32, 16], [14, 28], [-12, 26], [-28, 4], [-34, -10],
    [-20, 28], [4, 34], [34, -22], [-32, 24], [38, 10], [-38, -2],
    [12, -32], [-16, -32], [28, 34], [-26, -30], [40, -14], [-40, 14],
  ].map(([x, z]) => ({ type: 'circle', x, z, r: 0.85 })),
  // Boulders
  ...[
    [-18, 6, 1.2], [15, -12, 1.1], [-6, -26, 1.5], [26, 16, 1.3],
    [-30, 20, 1.4], [10, 22, 1.1], [32, -4, 1.5], [-20, -24, 1.4],
  ].map(([x, z, r]) => ({ type: 'circle', x, z, r })),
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
