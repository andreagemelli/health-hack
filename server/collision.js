export const TOWN_RADIUS = 56;

// River geometry matches TownWorld.jsx (plane at [0, 0.03, 18.5], rotation [-PI/2, 0, -0.15], width 52, depth 6.2)
const RIVER_SLOPE = Math.tan(0.15);
const RIVER_Z0 = 18.5;
const RIVER_HALF_W = 3.25;
const POND = { x: -15, z: 24, r: 8.6 };

// Climbable 3D platforms (bridge, fountain tiers, roofs, parkour ledges, river stepping stones, boulders)
export const PLATFORMS = [
  // Walkable wooden bridge across the Azure River
  { type: 'box', x: 0, z: 18.5, hw: 1.75, hd: 3.9, y: 0.48 },
  // River stepping-stone pillars (parkour river crossing)
  { type: 'circle', x: 6.2, z: 19.4, r: 1.05, y: 0.85 },
  { type: 'circle', x: 9.2, z: 19.9, r: 1.05, y: 1.65 },
  { type: 'circle', x: 12.2, z: 20.3, r: 1.05, y: 0.95 },
  // Heartstone Plaza Fountain tiers
  { type: 'circle', x: 0, z: 0, r: 1.85, y: 0.72 },
  { type: 'circle', x: 0, z: 0, r: 0.85, y: 1.82 },
  // Tavern climb route: barrels -> awning -> tavern roof
  { type: 'circle', x: -1.65, z: -4.85, r: 0.85, y: 0.82 },
  { type: 'box', x: 0, z: -4.82, hw: 1.0, hd: 0.6, y: 2.08 },
  { type: 'box', x: 0, z: -7, hw: 2.6, hd: 2.05, y: 3.15 },
  // Alan HQ balconies -> roof terrace
  { type: 'box', x: -16, z: -12.2, hw: 1.15, hd: 0.9, y: 1.25 },
  { type: 'box', x: -13.1, z: -15, hw: 0.9, hd: 1.15, y: 2.75 },
  { type: 'box', x: -16, z: -17.8, hw: 1.15, hd: 0.9, y: 4.35 },
  { type: 'circle', x: -16, z: -15, r: 2.45, y: 5.85 },
  // Market stall canopies
  { type: 'box', x: -11, z: -10, hw: 1.6, hd: 1.1, y: 2.62 },
  { type: 'box', x: -15.5, z: -8.5, hw: 1.6, hd: 1.1, y: 2.62 },
  // Ruines de Lutèce levitating parkour slabs
  { type: 'box', x: 20.4, z: 24, hw: 1.1, hd: 1.1, y: 1.25 },
  { type: 'box', x: 24, z: 20.4, hw: 1.1, hd: 1.1, y: 2.65 },
  { type: 'box', x: 27.6, z: 24, hw: 1.1, hd: 1.1, y: 4.05 },
  { type: 'box', x: 24, z: 27.6, hw: 1.25, hd: 1.25, y: 5.4 },
  // Climbable boulders
  ...[
    [-18, 6, 1.1], [15, -12, 1.0], [-6, -26, 1.3], [26, 16, 1.2],
    [-30, 20, 1.3], [10, 22, 1.0], [32, -4, 1.3], [-20, -24, 1.3],
  ].map(([x, z, r]) => ({ type: 'circle', x, z, r, y: 0.95 })),
];

// Core plaza coordinates (well, inn, Gus, dungeon portal, 4 plaza lanterns) are preserved
// for backwards compatibility with server/town.js and tests.
// Obstacles with `topY` allow landing/walking on top when y >= topY - 0.25.
export const OBSTACLES = [
  { type: 'circle', x: 0, z: 0, r: 1.85, topY: 0.72 }, // Heartstone Plaza fountain
  { type: 'box', x: 0, z: -7, hw: 2.75, hd: 2.25, topY: 3.15 }, // Hearth & Kettle Tavern
  { type: 'circle', x: 2.6, z: -5.0, r: 0.7 }, // Gus NPC
  { type: 'box', x: 7.5, z: -3.5, hw: 1.55, hd: 0.75 }, // Arcane Dungeon Portal
  // 4 plaza lantern posts
  { type: 'circle', x: -4.5, z: 3.2, r: 0.45 },
  { type: 'circle', x: 4.5, z: 3.2, r: 0.45 },
  { type: 'circle', x: -4.5, z: -3.2, r: 0.45 },
  { type: 'circle', x: 4.5, z: -3.2, r: 0.45 },
  // Alan HQ & Marché stalls (NW)
  { type: 'circle', x: -16, z: -15, r: 2.4, topY: 5.85 }, // Alan HQ tower
  { type: 'box', x: -11, z: -10, hw: 1.6, hd: 1.1, topY: 2.62 }, // market stall 1
  { type: 'box', x: -15.5, z: -8.5, hw: 1.6, hd: 1.1, topY: 2.62 }, // market stall 2
  // Arc de Triomphe piers & strength yard (E)
  { type: 'box', x: 19.8, z: 7, hw: 0.9, hd: 1.5 },
  { type: 'box', x: 24.2, z: 7, hw: 0.9, hd: 1.5 },
  { type: 'box', x: 21, z: 11.6, hw: 0.8, hd: 0.25 }, // squat rack
  { type: 'circle', x: 16.5, z: 10.5, r: 0.6 }, // training dummy 1
  { type: 'circle', x: 18.5, z: 11.5, r: 0.6 }, // training dummy 2
  // Eiffel Tower legs (W)
  ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => ({ type: 'circle', x: -33 + sx * 3.1, z: 2 + sz * 3.1, r: 0.75 })),
  // Notre-Dame (S of the Seine)
  { type: 'box', x: 6, z: 34.25, hw: 3.1, hd: 5.25 },
  // Louvre pyramid, small pyramids & Morris column (NE)
  { type: 'box', x: 20, z: -16, hw: 2.35, hd: 2.35 },
  { type: 'circle', x: 15.7, z: -16, r: 0.7 },
  { type: 'circle', x: 24.3, z: -16, r: 0.7 },
  { type: 'circle', x: 20, z: -20.3, r: 0.7 },
  { type: 'circle', x: 16.4, z: -11.2, r: 0.65 },
  // Canal Saint-Martin by Alan HQ, crossed by the footbridge at z -16..-14
  { type: 'box', x: -22.5, z: -23, hw: 1.1, hd: 7 },
  { type: 'box', x: -22.5, z: -10, hw: 1.1, hd: 4 },
  // Ruines de Lutèce (SE)
  { type: 'circle', x: 24, z: 24, r: 1.5 }, // central obelisk pedestal
  // Original & expanded trees (trunks)
  ...[
    [-10, -4], [9, -8], [-7, 9], [11, 6],
    [3, 12], [-13, 3], [13, -2], [-4, -12],
    [-26, -18], [-8, -22], [6, -20], [16, -24], [28, -10],
    [30, 2], [32, 16], [14, 28], [-12, 26], [-34, -10],
    [-20, 28], [34, -22], [-32, 24], [38, 10], [-38, -2],
    [12, -32], [-16, -32], [28, 34], [-26, -30], [40, -14], [-40, 14],
  ].map(([x, z]) => ({ type: 'circle', x, z, r: 0.85 })),
  // Boulders (climbable!)
  ...[
    [-18, 6, 1.2], [15, -12, 1.1], [-6, -26, 1.5], [26, 16, 1.3],
    [-30, 20, 1.4], [10, 22, 1.1], [32, -4, 1.5], [-20, -24, 1.4],
  ].map(([x, z, r]) => ({ type: 'circle', x, z, r, topY: 0.95 })),
];

function insidePlatform(p, x, z) {
  if (p.type === 'circle') return Math.hypot(x - p.x, z - p.z) <= p.r;
  return Math.abs(x - p.x) <= p.hw && Math.abs(z - p.z) <= p.hd;
}

// Returns the highest climbable surface y at (x, z) reachable from currentY.
export function getGroundHeight(x, z, currentY = 0) {
  let best = 0;
  for (const p of PLATFORMS) {
    if (p.y > best && p.y <= currentY + 0.5 && insidePlatform(p, x, z)) {
      best = p.y;
    }
  }
  return best;
}

function isOnBridge(x, z) {
  return Math.abs(x) <= 1.72 && z >= 14.5 && z <= 22.6;
}

export function resolveCollision(x, z, y = 0) {
  let nx = x;
  let nz = z;

  for (const obs of OBSTACLES) {
    if (obs.topY != null && y >= obs.topY - 0.25) continue;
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

  // Keep Heroes out of the Azure River and Waterfall Pond unless on the bridge,
  // on a stepping-stone pillar, or jumping cleanly over the water.
  const groundH = getGroundHeight(nx, nz, y);
  const safeAboveWater = isOnBridge(nx, nz) || groundH >= 0.45 || y >= 0.55;
  if (!safeAboveWater) {
    // Pond check
    const pdx = nx - POND.x;
    const pdz = nz - POND.z;
    const pdist = Math.hypot(pdx, pdz);
    if (pdist < POND.r) {
      const angle = pdist > 0.0001 ? Math.atan2(pdz, pdx) : -Math.PI / 2;
      nx = POND.x + Math.cos(angle) * POND.r;
      nz = POND.z + Math.sin(angle) * POND.r;
    }
    // River channel check
    if (nx >= -26 && nx <= 26 && !isOnBridge(nx, nz)) {
      const centerZ = RIVER_Z0 + nx * RIVER_SLOPE;
      const dz = nz - centerZ;
      if (Math.abs(dz) < RIVER_HALF_W) {
        nz = centerZ + (dz >= 0 ? RIVER_HALF_W : -RIVER_HALF_W);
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

export function isWalkable(x, z) {
  const res = resolveCollision(x, z, 0);
  return Math.hypot(res.x - x, res.z - z) < 0.05;
}

export function hasClearPath(x1, z1, x2, z2) {
  const dist = Math.hypot(x2 - x1, z2 - z1);
  const steps = Math.max(2, Math.ceil(dist / 0.6));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (!isWalkable(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t)) return false;
  }
  return true;
}
