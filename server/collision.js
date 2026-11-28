export const TOWN_RADIUS = 52;

// Straight, clean East-West brook at z = 17.5 (north bank z = 14.6, south bank z = 20.4)
// Zero diagonal mismatch; visually framed by stone/grass embankments and wooden fences.
export const RIVER_Z = 17.5;
export const RIVER_NORTH_BANK = 14.6;
export const RIVER_SOUTH_BANK = 20.4;

// Climbable 3D platforms matching exact visual geometry in TownWorld.jsx
export const PLATFORMS = [
  // Stone & timber arch bridge on the south road (x = 0, z = 17.5)
  { type: 'box', x: 0, z: 17.5, hw: 1.9, hd: 3.4, y: 0.45 },
  // Natural flat river stepping stones east of the bridge
  { type: 'circle', x: 6.5, z: 17.5, r: 1.05, y: 0.42 },
  { type: 'circle', x: 9.5, z: 17.5, r: 1.05, y: 0.62 },
  { type: 'circle', x: 12.5, z: 17.5, r: 1.05, y: 0.42 },
  // Heartstone Plaza Fountain tiers
  { type: 'circle', x: 0, z: 0, r: 1.85, y: 0.68 },
  { type: 'circle', x: 0, z: 0, r: 0.85, y: 1.78 },
  // Sage's Grove stone circle dais
  { type: 'circle', x: -6, z: 2, r: 2.8, y: 0.14 },
  // Tavern climb route: crates/barrels -> awning -> tavern roof
  { type: 'circle', x: -1.7, z: -4.85, r: 0.85, y: 0.78 },
  { type: 'box', x: 0, z: -4.82, hw: 1.05, hd: 0.6, y: 2.02 },
  { type: 'box', x: 0, z: -7, hw: 2.6, hd: 2.05, y: 3.1 },
  // Northern Watchtower (-16, -14): timber scaffolding ledges -> lookout balcony
  { type: 'box', x: -16, z: -11.2, hw: 1.2, hd: 0.9, y: 1.2 },
  { type: 'box', x: -13.1, z: -14, hw: 0.9, hd: 1.2, y: 2.65 },
  { type: 'box', x: -16, z: -16.8, hw: 1.2, hd: 0.9, y: 4.15 },
  { type: 'circle', x: -16, z: -14, r: 2.45, y: 5.65 },
  // Market stall roofs (NW lane)
  { type: 'box', x: -10.5, z: -8.5, hw: 1.6, hd: 1.1, y: 2.55 },
  { type: 'box', x: -14.8, z: -7.2, hw: 1.6, hd: 1.1, y: 2.55 },
  // Blacksmith Forge (East lane: 18, 4)
  { type: 'box', x: 15.2, z: 3.2, hw: 0.85, hd: 0.85, y: 1.0 },
  { type: 'box', x: 18, z: 4, hw: 2.6, hd: 2.0, y: 3.1 },
  // South Meadow Ancient Stone Ruin Parkour (14, 27) — dry ground south of the river!
  { type: 'box', x: 10.6, z: 27, hw: 1.1, hd: 1.1, y: 1.15 },
  { type: 'box', x: 14, z: 23.6, hw: 1.1, hd: 1.1, y: 2.45 },
  { type: 'box', x: 17.4, z: 27, hw: 1.1, hd: 1.1, y: 3.85 },
  { type: 'box', x: 14, z: 30.4, hw: 1.3, hd: 1.3, y: 5.1 },
  // Climbable mossy boulders (all on dry land!)
  ...[
    [-19, 6, 1.15], [14, -10, 1.05], [-5, -23, 1.3], [24, 10, 1.2],
    [-18, 26, 1.3], [6, 25, 1.05], [27, -4, 1.35], [-21, -21, 1.3],
  ].map(([x, z, r]) => ({ type: 'circle', x, z, r, y: 0.9 })),
];

// Core plaza coordinates (well, inn, Gus, dungeon portal, 4 plaza lanterns) preserved for tests.
export const OBSTACLES = [
  { type: 'circle', x: 0, z: 0, r: 1.85, topY: 0.68 }, // Plaza fountain
  { type: 'box', x: 0, z: -7, hw: 2.75, hd: 2.25, topY: 3.1 }, // Hearth & Kettle Tavern
  { type: 'circle', x: 2.6, z: -5.0, r: 0.7 }, // Gus NPC
  { type: 'box', x: 7.5, z: -3.5, hw: 1.55, hd: 0.75 }, // Arcane Dungeon Portal
  // 4 plaza lantern posts
  { type: 'circle', x: -4.5, z: 3.2, r: 0.45 },
  { type: 'circle', x: 4.5, z: 3.2, r: 0.45 },
  { type: 'circle', x: -4.5, z: -3.2, r: 0.45 },
  { type: 'circle', x: 4.5, z: -3.2, r: 0.45 },
  // Northern Watchtower & Market Stalls (NW)
  { type: 'circle', x: -16, z: -14, r: 2.3, topY: 5.65 },
  { type: 'box', x: -10.5, z: -8.5, hw: 1.6, hd: 1.1, topY: 2.55 },
  { type: 'box', x: -14.8, z: -7.2, hw: 1.6, hd: 1.1, topY: 2.55 },
  // Blacksmith Forge & Training Yard (East)
  { type: 'box', x: 18, z: 4, hw: 2.5, hd: 1.9, topY: 3.1 },
  { type: 'circle', x: 14.5, z: 7.5, r: 0.55 }, // training dummy 1
  { type: 'circle', x: 16.5, z: 8.5, r: 0.55 }, // training dummy 2
  // Adventurer's Campfire Overlook (HIGH DRY GROUND in West Meadow: -24, -4)
  { type: 'circle', x: -24, z: -4, r: 1.05 }, // stone campfire ring
  { type: 'box', x: -27.5, z: -5.5, hw: 1.6, hd: 1.4 }, // canvas tent
  // Herbalist Cottage (NE: 18, -14)
  { type: 'box', x: 18, z: -14, hw: 2.3, hd: 1.9 },
  // South Meadow Ruin central column (14, 27)
  { type: 'circle', x: 14, z: 27, r: 1.45 },
  // Trees (all carefully placed on dry land, away from roads and river!)
  ...[
    [-10, -3], [10, -8], [-8, 9], [11, 9],
    [4, 11], [-13, 3], [13, -1], [-4, -13],
    [-21, 4], [-25, -16], [-8, -20], [7, -19], [16, -22], [26, -8],
    [28, 3], [28, 11], [22, 24], [-10, 25], [-26, 8], [-32, -10],
    [-20, 29], [4, 31], [31, -18], [-28, 25], [34, 8], [-34, 2],
    [11, -29], [-15, -29], [25, 32], [-24, -27], [35, -12], [-34, -18],
  ].map(([x, z]) => ({ type: 'circle', x, z, r: 0.85 })),
  // Climbable mossy boulders
  ...[
    [-19, 6, 1.2], [14, -10, 1.1], [-5, -23, 1.4], [24, 10, 1.25],
    [-18, 26, 1.35], [6, 25, 1.1], [27, -4, 1.4], [-21, -21, 1.35],
  ].map(([x, z, r]) => ({ type: 'circle', x, z, r, topY: 0.9 })),
];

function insidePlatform(p, x, z) {
  if (p.type === 'circle') return Math.hypot(x - p.x, z - p.z) <= p.r;
  return Math.abs(x - p.x) <= p.hw && Math.abs(z - p.z) <= p.hd;
}

export function getGroundHeight(x, z, currentY = 0) {
  let best = 0;
  for (const p of PLATFORMS) {
    if (p.y > best && p.y <= currentY + 0.5 && insidePlatform(p, x, z)) {
      best = p.y;
    }
  }
  return best;
}

export function isOverWater(x, z) {
  return z > RIVER_NORTH_BANK && z < RIVER_SOUTH_BANK;
}

function isOnBridgeOrSteppingStone(x, z) {
  if (Math.abs(x) <= 1.9 && z >= RIVER_NORTH_BANK - 0.5 && z <= RIVER_SOUTH_BANK + 0.5) return true;
  return (
    Math.hypot(x - 6.5, z - RIVER_Z) <= 1.1 ||
    Math.hypot(x - 9.5, z - RIVER_Z) <= 1.1 ||
    Math.hypot(x - 12.5, z - RIVER_Z) <= 1.1
  );
}

// Smooth collision: never teleports across the river.
// Blocks entering the brook unless crossing the bridge or hopping on stepping stones.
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

  // Water boundary: only allow crossing over the brook on the bridge or stepping stones.
  // Keeping this active even while jumping prevents flying into mid-river and snapping/teleporting!
  const onSafeCrossing = isOnBridgeOrSteppingStone(nx, nz);
  const jumpingBetweenStones = y > 0.35 && nx >= 4.5 && nx <= 14.5;
  if (isOverWater(nx, nz) && !onSafeCrossing && !jumpingBetweenStones) {
    nz = nz < RIVER_Z ? RIVER_NORTH_BANK : RIVER_SOUTH_BANK;
  }

  const r = Math.hypot(nx, nz);
  if (r > TOWN_RADIUS) {
    nx = (nx / r) * TOWN_RADIUS;
    nz = (nz / r) * TOWN_RADIUS;
  }

  return { x: nx, z: nz };
}

// Returns true if (x, z) is on dry, unobstructed ground (not inside any obstacle or river).
export function isWalkable(x, z) {
  if (isOverWater(x, z)) return false;
  const res = resolveCollision(x, z, 0);
  return Math.hypot(res.x - x, res.z - z) < 0.05;
}

// Checks whether a straight walking segment from (x1, z1) to (x2, z2) is free of obstacles & water.
export function hasClearPath(x1, z1, x2, z2) {
  const dist = Math.hypot(x2 - x1, z2 - z1);
  const steps = Math.max(2, Math.ceil(dist / 0.6));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (!isWalkable(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t)) return false;
  }
  return true;
}
