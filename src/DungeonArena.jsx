import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { fxBus } from './fx.js';
import { Hero } from './Hero.jsx';
import { KayKitBody } from './KayKitBody.jsx';
import { BiomeArchitecture, BiomeParticles, BiomePillar } from './DungeonBiomes.jsx';
import {
  Boulder, CameraRig, Cloud, LanternPost, SkyAndVista, StylizedTree,
  makeCobbleTexture, makeDirtTexture, makeGrassTexture,
} from './TownWorld.jsx';

// Dungeons are built from the same kit as the town (painted textures, sky, trees, boulders, lanterns, the same
// sun-and-sky light rig, the same Hero and camera), so a run feels like a corner of Emerald Vale, not another game.
// Each biome only changes the tint, the light and the props around the walls.
// Pillar positions mirror server/dungeonRoom.js BIOMES: the server owns collision.
export const BIOME_THEMES = {
  meadow: {
    name: 'Whispering Meadow',
    bg: '#1c3b28', cardBg: '#275938',
    sky: '#ffffff', fog: '#cfe6f5', fogNear: 40, fogFar: 130,
    hemi: ['#b8e1ff', '#3a6b35', 1.15], sun: ['#fff6e0', 1.65], fill: ['#93c5fd', 0.45],
    floor: 'grass', floorTint: '#ffffff', outer: 'grass', outerTint: '#ffffff', wall: '#d6cbb5', roof: '#2c4a7c',
    torch: '#4ade80', decor: 'meadow',
    pillars: [{ x: -4.5, z: 0, r: 1.1 }, { x: 4.5, z: 0, r: 1.1 }, { x: 0, z: -5.5, r: 1.1 }],
  },
  crypt: {
    name: 'Shadow Crypt',
    bg: '#1e1b4b', cardBg: '#2e2968',
    sky: '#4a5080', fog: '#2a2f4a', fogNear: 26, fogFar: 95,
    hemi: ['#a5b4fc', '#1e1b4b', 0.8], sun: ['#c7d2fe', 0.95], fill: ['#818cf8', 0.45],
    floor: 'cobble', floorTint: '#9aa2c4', outer: 'dirt', outerTint: '#5d6380', wall: '#8890b0', roof: '#3b3f6b',
    torch: '#818cf8', decor: 'crypt',
    pillars: [{ x: -5, z: -5, r: 1.15 }, { x: 5, z: -5, r: 1.15 }, { x: -5, z: 5, r: 1.15 }, { x: 5, z: 5, r: 1.15 }],
  },
  volcano: {
    name: 'Ember Caldera',
    bg: '#45120b', cardBg: '#7a2214',
    sky: '#e0785a', fog: '#4a1d14', fogNear: 26, fogFar: 95,
    hemi: ['#fdba74', '#7f1d1d', 0.85], sun: ['#ffb37a', 1.25], fill: ['#ef4444', 0.45],
    floor: 'dirt', floorTint: '#8b4d38', outer: 'dirt', outerTint: '#5e2c22', wall: '#7a6660', roof: '#7f1d1d',
    torch: '#fb923c', decor: 'volcano',
    pillars: [{ x: 0, z: 0, r: 1.6 }, { x: -6, z: -4, r: 1.1 }, { x: 6, z: 4, r: 1.1 }],
  },
  citadel: {
    name: 'Astral Citadel',
    bg: '#1c1042', cardBg: '#341c78',
    sky: '#5d42a8', fog: '#1b1140', fogNear: 28, fogFar: 105,
    hemi: ['#e9d5ff', '#2e1065', 0.95], sun: ['#f0e6ff', 1.2], fill: ['#38bdf8', 0.55],
    floor: 'cobble', floorTint: '#6c56b8', outer: 'cobble', outerTint: '#1f1448', wall: '#a596d6', roof: '#4c1d95',
    torch: '#38bdf8', decor: 'citadel',
    pillars: [
      { x: -5.5, z: -5.5, r: 1.1 }, { x: 5.5, z: -5.5, r: 1.1 },
      { x: -5.5, z: 5.5, r: 1.1 }, { x: 5.5, z: 5.5, r: 1.1 },
      { x: 0, z: 0, r: 1.25 },
    ],
  },
};

// Client copy of server/dungeonRoom.js resolveArenaPos (that module pulls in the Colyseus server), used to predict
// your own Hero's movement between server updates.
const ARENA_HALF = 11.5;
function resolveArenaPos(x, z, pillars) {
  let nx = Math.max(-ARENA_HALF, Math.min(ARENA_HALF, x));
  let nz = Math.max(-ARENA_HALF, Math.min(ARENA_HALF, z));
  for (const p of pillars) {
    const dx = nx - p.x;
    const dz = nz - p.z;
    const d = Math.hypot(dx, dz);
    if (d < p.r) {
      const a = d > 0.0001 ? Math.atan2(dz, dx) : 0;
      nx = p.x + Math.cos(a) * p.r;
      nz = p.z + Math.sin(a) * p.r;
    }
  }
  return { x: nx, z: nz };
}

const ENEMY_COLORS = { slime: '#2e8b57', goblin: '#b91c1c', boss: '#5b21b6' };

// Cohesive rigged KayKit enemy presets matching the Hero art style with distinct sizes & silhouettes.
const ENEMY_PRESET = {
  slime: {
    model: 'rogue',
    tint: '#2e8b57',
    scale: [0.66, 0.56, 0.66], // compact, agile green raider
    weapon: 'sword_1handed',
    shield: null,
    hpY: 1.55,
  },
  goblin: {
    model: 'rogue_hooded',
    tint: '#b91c1c',
    scale: [0.78, 0.74, 0.78], // hooded crimson crossbow raider
    weapon: 'crossbow_1handed',
    shield: null,
    hpY: 1.85,
  },
  boss: {
    model: 'barbarian',
    tint: '#5b21b6',
    scale: [1.34, 1.44, 1.34], // towering Dread Warlord
    weapon: 'sword_2handed_color',
    shield: 'shield_spikes_color',
    hpY: 3.4,
  },
};

function HpBar({ hp, maxHp, color = '#4ade80', width = 46 }) {
  const pct = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));
  return (
    <div className="hpbar3d" style={{ width }}>
      <div style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

function ArenaEnemy({ enemy }) {
  const ref = useRef();
  const inner = useRef();
  const prevHp = useRef(enemy.hp);
  const flash = useRef(0);
  const motion = useRef({ speed: 0, air: false, hitT: 0 });
  const emissiveRef = useRef({ color: '#000000', intensity: 0 });
  const isBoss = enemy.kind === 'boss';
  const preset = ENEMY_PRESET[enemy.kind] || ENEMY_PRESET.slime;
  const enraged = isBoss && enemy.hp < enemy.maxHp / 2;
  const enemyHero = useMemo(() => ({
    name: `${enemy.kind}-${Math.round(enemy.x)}`,
    model: preset.model,
    cape: isBoss ? 'shadow_cape' : '',
    head: isBoss ? 'crown' : '',
  }), [enemy.kind, preset.model, isBoss]);

  useFrame(({ clock }, dt) => {
    if (!ref.current) return;
    if (enemy.hp < prevHp.current) {
      flash.current = 0.14;
      motion.current.hitT = 0.2;
    }
    prevHp.current = enemy.hp;
    flash.current = Math.max(0, flash.current - dt);
    motion.current.hitT = Math.max(0, motion.current.hitT - dt);

    const dx = enemy.x - ref.current.position.x;
    const dz = enemy.z - ref.current.position.z;
    const alpha = 1 - Math.exp(-14 * dt);
    const stepX = dx * alpha;
    const stepZ = dz * alpha;
    ref.current.position.x += stepX;
    ref.current.position.z += stepZ;

    const spd = dt > 0 ? Math.hypot(stepX, stepZ) / dt : 0;
    motion.current.speed = enemy.spawn > 0 ? 0 : Math.max(spd, 2.2);

    if (Math.hypot(dx, dz) > 0.03) {
      const targetYaw = Math.atan2(dx, dz);
      const diff = ((targetYaw - ref.current.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      ref.current.rotation.y += diff * (1 - Math.exp(-12 * dt));
    }

    const t = clock.getElapsedTime();
    const spawning = enemy.spawn > 0;
    const grow = spawning ? Math.max(0.05, 1 - enemy.spawn / 0.9) : 1;
    const s = ref.current.userData.s = ((ref.current.userData.s ?? 0.05) + (grow - (ref.current.userData.s ?? 0.05)) * Math.min(1, dt * 10));
    if (inner.current) {
      inner.current.scale.set(s, s, s);
    }
    emissiveRef.current.color = flash.current > 0 ? '#ffffff' : enraged ? '#dc2626' : '#000000';
    emissiveRef.current.intensity = flash.current > 0 ? 0.9 : enraged ? 0.35 + Math.sin(t * 10) * 0.2 : 0;
  });

  const spawning = enemy.spawn > 0;
  const [start] = useState(() => [enemy.x, 0, enemy.z]);
  return (
    <group ref={ref} position={start}>
      {spawning && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
          <ringGeometry args={[isBoss ? 1.3 : 0.55, isBoss ? 1.6 : 0.75, 32]} />
          <meshBasicMaterial color="#ff4d6d" transparent opacity={0.4 + Math.sin(enemy.spawn * 20) * 0.3} />
        </mesh>
      )}
      {isBoss && !spawning && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
          <ringGeometry args={[1.05, 1.28, 32]} />
          <meshBasicMaterial color={enraged ? '#ef4444' : '#a855f7'} transparent opacity={0.75} />
        </mesh>
      )}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <circleGeometry args={[isBoss ? 1.05 : 0.52, 20]} />
        <meshBasicMaterial color="#000" transparent opacity={0.26} />
      </mesh>
      <group ref={inner} scale={0.05}>
        <KayKitBody
          hero={enemyHero}
          motion={motion}
          scaleOverride={preset.scale}
          tintColor={preset.tint}
          emissiveRef={emissiveRef}
          weaponFileOverride={preset.weapon}
          shieldFileOverride={preset.shield}
        />
      </group>
      {!spawning && !isBoss && (
        <Html position={[0, preset.hpY, 0]} center zIndexRange={[4, 0]}>
          <HpBar hp={enemy.hp} maxHp={enemy.maxHp} color="#ef4444" width={40} />
        </Html>
      )}
    </group>
  );
}

// Projectiles are extrapolated from their velocity every frame so they glide at 60fps between 20Hz server patches.
function ArenaProjectile({ proj }) {
  const ref = useRef();
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    if (g.userData.sx !== proj.x || g.userData.sz !== proj.z) {
      g.userData.sx = proj.x;
      g.userData.sz = proj.z;
      g.position.x += (proj.x - g.position.x) * 0.6;
      g.position.z += (proj.z - g.position.z) * 0.6;
    }
    g.position.x += (proj.vx || 0) * dt;
    g.position.z += (proj.vz || 0) * dt;
  });
  const color = proj.color || (proj.fromEnemy ? '#ff4d6d' : '#ffd166');
  const [start] = useState(() => [proj.x, 0.75, proj.z]);
  const [rot] = useState(() => [0, Math.atan2(proj.vx || 0, proj.vz || 1), 0]);
  return (
    <group ref={ref} position={start} rotation={rot}>
      {proj.fromEnemy ? (
        <>
          <mesh><sphereGeometry args={[0.2, 10, 10]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh><sphereGeometry args={[0.32, 10, 10]} /><meshBasicMaterial color={color} transparent opacity={0.55} /></mesh>
        </>
      ) : proj.kind === 'orb' ? (
        <>
          <mesh><sphereGeometry args={[0.24, 12, 10]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh><sphereGeometry args={[0.42, 12, 10]} /><meshBasicMaterial color={color} transparent opacity={0.58} /></mesh>
        </>
      ) : proj.kind === 'wave' ? (
        <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2 - 0.8]}>
          <ringGeometry args={[0.5, 0.85, 16, 1, 0, 1.6]} />
          <meshBasicMaterial color={color} transparent opacity={0.85} side={2} />
        </mesh>
      ) : (
        <>
          <mesh rotation={[Math.PI / 2, 0, 0]}><capsuleGeometry args={[0.06, 0.52, 4, 8]} /><meshBasicMaterial color="#fffbe6" /></mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.22]}><capsuleGeometry args={[0.12, 0.58, 4, 8]} /><meshBasicMaterial color={color} transparent opacity={0.45} /></mesh>
        </>
      )}
    </group>
  );
}

function ArenaLoot({ loot }) {
  const ref = useRef();
  useFrame(({ clock }, dt) => {
    const g = ref.current;
    if (!g) return;
    const a = 1 - Math.exp(-12 * dt);
    g.position.x += (loot.x - g.position.x) * a;
    g.position.z += (loot.z - g.position.z) * a;
    const t = clock.getElapsedTime();
    g.children[0].position.y = 0.55 + Math.sin(t * 4) * 0.12;
    g.children[0].rotation.y = t * 2.5;
  });
  const [start] = useState(() => [loot.x, 0, loot.z]);
  const coin = loot.kind === 'coin'; // an Écu from a spell kill
  const c = coin ? '#ffd166' : '#4ade80';
  return (
    <group ref={ref} position={start}>
      <group>
        {coin
          ? <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.24, 0.24, 0.06, 18]} /><meshStandardMaterial color={c} metalness={0.8} roughness={0.25} emissive="#b7791f" emissiveIntensity={0.4} /></mesh>
          : <mesh><octahedronGeometry args={[0.22, 0]} /><meshBasicMaterial color={c} /></mesh>}
        <mesh><octahedronGeometry args={[0.34, 0]} /><meshBasicMaterial color={coin ? '#fde68a' : '#86efac'} transparent opacity={0.35} /></mesh>
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <ringGeometry args={[0.28, 0.4, 24]} />
        <meshBasicMaterial color={c} transparent opacity={0.5} />
      </mesh>
    </group>
  );
}


// ---------- Arena dressing, from the town kit ----------
const TEX = { grass: makeGrassTexture, cobble: makeCobbleTexture, dirt: makeDirtTexture };
function useGroundTexture(kind, repeat) {
  return useMemo(() => {
    const t = TEX[kind]();
    t.repeat.set(repeat, repeat);
    return t;
  }, [kind, repeat]);
}

// Stone column with a brazier on top: same low-poly stone as the town's watchtower and lantern posts.
function TorchPillar({ x, z, r, idx, theme }) {
  const lightRef = useRef();
  const flame = useRef();
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (lightRef.current) lightRef.current.intensity = 6 + Math.sin(t * 9 + idx * 2) * 1.2;
    if (flame.current) {
      const s = 0.9 + Math.sin(t * 13 + idx) * 0.16;
      flame.current.scale.set(s, s * 1.25, s);
    }
  });
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[r * 0.95, r * 1.02, 0.4, 8]} />
        <meshStandardMaterial color={theme.wall} roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0, 1.45, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[r * 0.66, r * 0.78, 2.3, 8]} />
        <meshStandardMaterial color={theme.wall} roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0, 2.68, 0]} castShadow>
        <cylinderGeometry args={[r * 0.85, r * 0.7, 0.24, 8]} />
        <meshStandardMaterial color="#64748b" roughness={0.88} flatShading />
      </mesh>
      <mesh position={[0, 2.9, 0]}>
        <cylinderGeometry args={[0.42, 0.3, 0.26, 6]} />
        <meshStandardMaterial color="#1e293b" roughness={0.6} metalness={0.4} />
      </mesh>
      <mesh ref={flame} position={[0, 3.25, 0]}>
        <coneGeometry args={[0.3, 0.75, 6]} />
        <meshStandardMaterial color={theme.torch} emissive={theme.torch} emissiveIntensity={2.2} />
      </mesh>
      <pointLight ref={lightRef} position={[0, 3.4, 0]} color={theme.torch} intensity={6} distance={11} />
    </group>
  );
}

// Crenellated curtain wall around the arena with watchtower-style corner towers and a gate arch at the south.
const WALL = 12.3;
function ArenaWalls({ theme, cobble }) {
  const merlons = useMemo(() => {
    const list = [];
    for (let i = -11; i <= 11; i += 2) {
      list.push([i, -WALL], [i, WALL], [-WALL, i], [WALL, i]);
    }
    return list.filter(([x, z]) => !(z === WALL && Math.abs(x) < 2.5));
  }, []);
  const segments = [
    [0, -WALL, 25, 0.8], [-WALL, 0, 0.8, 25], [WALL, 0, 0.8, 25],
    [-7.25, WALL, 10.5, 0.8], [7.25, WALL, 10.5, 0.8],
  ];
  return (
    <group>
      {segments.map(([x, z, w, d], i) => (
        <mesh key={i} position={[x, 0.8, z]} castShadow receiveShadow>
          <boxGeometry args={[w, 1.6, d]} />
          <meshStandardMaterial map={cobble} color={theme.wall} roughness={0.9} />
        </mesh>
      ))}
      {merlons.map(([x, z], i) => (
        <mesh key={i} position={[x, 1.85, z]} castShadow>
          <boxGeometry args={[0.9, 0.5, 0.9]} />
          <meshStandardMaterial color={theme.wall} roughness={0.9} flatShading />
        </mesh>
      ))}
      {[[-WALL, -WALL], [WALL, -WALL], [-WALL, WALL], [WALL, WALL]].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 1.6, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[1.2, 1.4, 3.2, 10]} />
            <meshStandardMaterial color={theme.wall} roughness={0.9} flatShading />
          </mesh>
          <mesh position={[0, 3.45, 0]} castShadow>
            <cylinderGeometry args={[1.45, 1.3, 0.5, 10]} />
            <meshStandardMaterial color="#64748b" roughness={0.88} flatShading />
          </mesh>
          <mesh position={[0, 4.6, 0]} castShadow>
            <coneGeometry args={[1.6, 1.9, 10]} />
            <meshStandardMaterial color={theme.roof} roughness={0.78} flatShading />
          </mesh>
          <mesh position={[0, 2.3, 0]}>
            <boxGeometry args={[2.5, 0.5, 0.12]} />
            <meshStandardMaterial color="#fef08a" emissive={theme.torch} emissiveIntensity={0.9} />
          </mesh>
        </group>
      ))}
      {/* South gate: the arch you came through, like the town's Arcane Dungeon Gate */}
      <group position={[0, 0, WALL]}>
        {[-1.9, 1.9].map((x) => (
          <mesh key={x} position={[x, 1.1, 0]} castShadow><boxGeometry args={[0.8, 2.2, 1.0]} /><meshStandardMaterial color="#334155" roughness={0.82} /></mesh>
        ))}
        <mesh position={[0, 2.4, 0]} castShadow><boxGeometry args={[4.6, 0.45, 1.1]} /><meshStandardMaterial color="#1e293b" roughness={0.82} /></mesh>
        {[-1.9, 1.9].map((x) => (
          <mesh key={x} position={[x, 1.1, -0.52]}><boxGeometry args={[0.14, 1.6, 0.04]} /><meshBasicMaterial color="#c084fc" /></mesh>
        ))}
        <mesh position={[0, 1.1, 0.2]}>
          <planeGeometry args={[3, 2.2]} />
          <meshBasicMaterial color="#4f46e5" transparent opacity={0.55} />
        </mesh>
      </group>
    </group>
  );
}

// Props scattered outside the walls. Deterministic so every player in the party sees the same place.
function ringSpots(n, seed, minR = 15, spread = 18) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.sin(i * 12.9898 + seed) * 0.25;
    let r = minR + ((Math.sin(i * 78.233 + seed) * 0.5 + 0.5) * spread);
    let x = Math.cos(a) * r;
    let z = Math.sin(a) * r;
    const m = Math.max(Math.abs(x), Math.abs(z));
    if (m < 14.5) { x *= 14.5 / m; z *= 14.5 / m; }
    out.push({ x, z, s: 0.9 + ((i * 7) % 5) * 0.12, i });
  }
  return out;
}

function Crystal({ position, scale = 1, color }) {
  const ref = useRef();
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.getElapsedTime();
    ref.current.rotation.y = t * 0.6 + position[0];
    ref.current.position.y = position[1] + Math.sin(t * 1.6 + position[2]) * 0.25;
  });
  return (
    <mesh ref={ref} position={position} scale={[scale, scale * 1.8, scale]} castShadow>
      <octahedronGeometry args={[0.8, 0]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.3} roughness={0.2} metalness={0.3} />
    </mesh>
  );
}

function LavaVent({ position, scale = 1 }) {
  const glow = useRef();
  useFrame(({ clock }) => {
    if (glow.current) glow.current.emissiveIntensity = 1.6 + Math.sin(clock.getElapsedTime() * 3 + position[0]) * 0.5;
  });
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 1.6, 0]} castShadow>
        <coneGeometry args={[2.6, 3.2, 7]} />
        <meshStandardMaterial color="#44302b" roughness={0.95} flatShading />
      </mesh>
      <mesh position={[0, 3.15, 0]}>
        <cylinderGeometry args={[0.7, 0.9, 0.2, 7]} />
        <meshStandardMaterial ref={glow} color="#fb923c" emissive="#ea580c" emissiveIntensity={1.8} />
      </mesh>
    </group>
  );
}

function Decor({ theme }) {
  const trees = useMemo(() => ringSpots(26, 1.3), []);
  const rocks = useMemo(() => ringSpots(12, 4.1, 14.8, 10), []);
  const near = useMemo(() => ringSpots(10, 7.7, 14.6, 4), []);
  const kinds = ['oak', 'pine', 'blossom'];
  switch (theme.decor) {
    case 'meadow':
      return (
        <>
          {trees.map((p) => <StylizedTree key={p.i} position={[p.x, 0, p.z]} scale={p.s * 1.15} kind={kinds[p.i % 3]} />)}
          {rocks.map((p) => <Boulder key={p.i} position={[p.x, 0, p.z]} scale={p.s} />)}
          <Cloud startX={-40} y={24} z={-34} scale={1.7} speed={0.3} />
          <Cloud startX={20} y={27} z={-26} scale={1.4} speed={0.22} />
          <Cloud startX={44} y={22} z={20} scale={1.5} speed={0.26} />
        </>
      );
    case 'crypt':
      return (
        <>
          {trees.map((p) => <StylizedTree key={p.i} position={[p.x, 0, p.z]} scale={p.s * 1.25} kind="pine" />)}
          {rocks.map((p) => <Boulder key={p.i} position={[p.x, 0, p.z]} scale={p.s * 1.1} />)}
          {near.map((p) => (
            <mesh key={p.i} position={[p.x, 0.5, p.z]} rotation={[0, p.i, (p.i % 3 - 1) * 0.12]} castShadow>
              <boxGeometry args={[0.7, 1.0, 0.22]} />
              <meshStandardMaterial color="#8890b0" roughness={0.9} flatShading />
            </mesh>
          ))}
          {[[-15, -15], [15, -15], [-15, 15], [15, 15]].map(([x, z]) => <LanternPost key={`${x},${z}`} position={[x, 0, z]} />)}
        </>
      );
    case 'volcano':
      return (
        <>
          {trees.filter((p) => p.i % 3 === 0).map((p) => <LavaVent key={p.i} position={[p.x * 1.15, 0, p.z * 1.15]} scale={p.s} />)}
          {trees.filter((p) => p.i % 3 !== 0).map((p) => <Boulder key={p.i} position={[p.x, 0, p.z]} scale={p.s * 1.4} />)}
          {near.map((p) => (
            <mesh key={p.i} rotation={[-Math.PI / 2, 0, 0]} position={[p.x, 0.02, p.z]}>
              <circleGeometry args={[0.8 + (p.i % 3) * 0.4, 10]} />
              <meshStandardMaterial color="#fb923c" emissive="#ea580c" emissiveIntensity={1.4} />
            </mesh>
          ))}
        </>
      );
    default:
      return (
        <>
          {trees.filter((p) => p.i % 2 === 0).map((p) => <StylizedTree key={p.i} position={[p.x, 0, p.z]} scale={p.s * 1.2} kind="pine" />)}
          {trees.filter((p) => p.i % 2 === 1).map((p) => (
            <Crystal key={p.i} position={[p.x, 2.2 + (p.i % 4) * 0.6, p.z]} scale={p.s * 0.9} color={p.i % 4 === 1 ? '#38bdf8' : '#c084fc'} />
          ))}
          {rocks.map((p) => <Boulder key={p.i} position={[p.x, 0, p.z]} scale={p.s} />)}
        </>
      );
  }
}

// Hit shake for the whole world (the town camera rig stays in charge of the camera itself).
function ShakeGroup({ myId, children }) {
  const ref = useRef();
  const shake = useRef(0);
  useEffect(() => fxBus.on((events) => {
    for (const e of events) {
      if (e.t === 'hurt' && e.id === myId) shake.current = Math.min(0.6, shake.current + e.a / 40);
      if (e.t === 'kill' && e.k === 'boss') shake.current = 0.9;
      if (e.t === 'nova' && e.id === myId) shake.current = Math.max(shake.current, 0.15);
    }
  }), [myId]);
  useFrame((_, dt) => {
    shake.current = Math.max(0, shake.current - dt * 1.8);
    const s = shake.current * shake.current;
    if (ref.current) ref.current.position.set((Math.random() - 0.5) * s, 0, (Math.random() - 0.5) * s);
  });
  return <group ref={ref}>{children}</group>;
}

const WEAPON_BY_KIND = { sword: 'iron_sword', bow: 'hunter_bow', staff: 'sage_staff' };

// A dungeon Hero is the town Hero (same model, look, gear and animations), plus run-only overlays.
function ArenaHero({ id, h, look, me, myPosRef, predict }) {
  const hero = {
    ...look,
    weapon: WEAPON_BY_KIND[h.weaponKind] || look?.weapon || 'wood_sword',
    name: h.name, color: h.color, level: h.level ?? 1, x: h.x, z: h.z,
    mana: 0, steps: 0, linked: false, meditating: false, synthetic: false,
  };
  return (
    <Hero hero={hero} me={me} myPosRef={me ? myPosRef : undefined} predict={me ? predict : undefined} fxId={id} down={!h.alive}>
      {h.parryActive > 0 && (
        <mesh position={[0, 1.0, 0]}>
          <sphereGeometry args={[1.1, 18, 14]} />
          <meshBasicMaterial color="#ffd166" transparent opacity={0.34} wireframe />
        </mesh>
      )}
      {!h.alive && (
        <>
          <mesh position={[0, 2.2, 0]}>
            <cylinderGeometry args={[0.18, 0.45, 4.4, 12, 1, true]} />
            <meshBasicMaterial color="#fbbf24" transparent opacity={0.18} side={2} depthWrite={false} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
            <ringGeometry args={[1.25, 1.4, 40]} />
            <meshBasicMaterial color="#fbbf24" transparent opacity={0.35} />
          </mesh>
          {h.revive > 0 && (
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
              <ringGeometry args={[1.25, 1.4, 40, 1, Math.PI / 2, Math.PI * 2 * h.revive]} />
              <meshBasicMaterial color="#4ade80" />
            </mesh>
          )}
        </>
      )}
      {h.shield > 0 && (
        <mesh position={[0, 0.95, 0]}>
          <sphereGeometry args={[0.95, 18, 14]} />
          <meshBasicMaterial color="#6fc3ff" transparent opacity={0.2} depthWrite={false} />
        </mesh>
      )}
      <Html position={[0, 2.02, 0]} center zIndexRange={[5, 0]}>
        {h.alive
          ? <HpBar hp={h.hp} maxHp={h.maxHp} color={me ? '#4ade80' : '#60a5fa'} />
          : <span className="label down">{h.revive > 0 ? 'Reviving…' : 'Down: stand close to revive'}</span>}
      </Html>
    </Hero>
  );
}

function AimReticle({ aimRef, myPosRef, color = '#ffd166' }) {
  const ringRef = useRef();
  const arrowRef = useRef();
  useFrame(({ clock }) => {
    const a = aimRef.current;
    const p = myPosRef.current;
    if (!ringRef.current || !arrowRef.current) return;
    if (!a.active) {
      ringRef.current.visible = false;
      arrowRef.current.visible = false;
      return;
    }
    ringRef.current.visible = true;
    ringRef.current.position.set(a.x, 0.04, a.z);
    const pulse = 1 + Math.sin(clock.getElapsedTime() * 8) * 0.07;
    ringRef.current.scale.set(pulse, pulse, 1);

    const dx = a.x - p.x;
    const dz = a.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.4) {
      arrowRef.current.visible = true;
      const nx = dx / d;
      const nz = dz / d;
      arrowRef.current.position.set(p.x + nx * 1.15, 0.05, p.z + nz * 1.15);
      arrowRef.current.rotation.y = Math.atan2(nx, nz);
    } else {
      arrowRef.current.visible = false;
    }
  });
  return (
    <>
      <group ref={ringRef} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh>
          <ringGeometry args={[0.32, 0.42, 24]} />
          <meshBasicMaterial color={color} transparent opacity={0.78} />
        </mesh>
        <mesh>
          <circleGeometry args={[0.07, 12]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.9} />
        </mesh>
      </group>
      <mesh ref={arrowRef} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.16, 0.34, 3]} />
        <meshBasicMaterial color={color} transparent opacity={0.85} />
      </mesh>
    </>
  );
}

export function DungeonArena({ state, myId, looks = {}, dirRef, yawRef, onAttack, mobile = false }) {
  const theme = BIOME_THEMES[state.biome] || BIOME_THEMES.crypt;
  const myPosRef = useRef({ x: 0, y: 0, z: 2.5 });
  const aimRef = useRef({ x: 0, z: 0, active: false });
  const holdingRef = useRef(false);
  const attackPtrRef = useRef(null);
  const floorTex = useGroundTexture(theme.floor, 6);
  const outerTex = useGroundTexture(theme.outer, 40);
  const wallTex = useGroundTexture('cobble', 3);
  const me = state.heroes[myId];
  const predict = useMemo(() => ({
    dirRef,
    speed: me?.speed,
    resolve: (x, z) => resolveArenaPos(x, z, theme.pillars),
  }), [dirRef, me?.speed, theme]);

  const fireAtAim = useCallback(() => {
    if (!onAttack) return;
    const p = myPosRef.current;
    const a = aimRef.current;
    const dx = a.x - p.x;
    const dz = a.z - p.z;
    if (Math.hypot(dx, dz) > 0.05) onAttack({ dx, dz });
    else onAttack();
  }, [onAttack]);

  // Hold left-click or right-side touch to chain combos smoothly at the Hero's fireDelay cadence.
  useEffect(() => {
    const id = setInterval(() => {
      if (holdingRef.current) fireAtAim();
    }, 105);
    const stop = (e) => {
      if (e && attackPtrRef.current !== null && e.pointerId !== undefined && e.pointerId !== attackPtrRef.current) return;
      holdingRef.current = false;
      attackPtrRef.current = null;
    };
    const stopAll = () => {
      holdingRef.current = false;
      attackPtrRef.current = null;
    };
    const noCtx = (e) => e.preventDefault();
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    window.addEventListener('blur', stopAll);
    window.addEventListener('contextmenu', noCtx);
    return () => {
      clearInterval(id);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
      window.removeEventListener('blur', stopAll);
      window.removeEventListener('contextmenu', noCtx);
    };
  }, [fireAtAim]);

  return (
    <>
      <fog attach="fog" args={[theme.fog, theme.fogNear, theme.fogFar]} />
      <hemisphereLight args={theme.hemi} />
      <directionalLight
        position={[28, 38, 18]}
        intensity={theme.sun[1]}
        color={theme.sun[0]}
        castShadow
        shadow-mapSize={mobile ? [512, 512] : [2048, 2048]}
        shadow-camera-left={-24}
        shadow-camera-right={24}
        shadow-camera-top={24}
        shadow-camera-bottom={-24}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-22, 14, -24]} intensity={theme.fill[1]} color={theme.fill[0]} />

      <SkyAndVista tint={theme.sky} />

      <ShakeGroup myId={myId}>
        {state.biome !== 'volcano' && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
            <circleGeometry args={[120, 64]} />
            <meshStandardMaterial map={outerTex} color={theme.outerTint} roughness={0.95} />
          </mesh>
        )}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.005, 0]}
          receiveShadow
        >
          <planeGeometry args={[24.6, 24.6]} />
          <meshStandardMaterial map={floorTex} color={theme.floorTint} roughness={0.92} />
        </mesh>
        {/* Full-screen invisible ground plane for aiming & attacking (including right-side mobile taps past the wall) */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.02, 0]}
          onPointerMove={(e) => {
            if (e.pointerType === 'touch' && attackPtrRef.current !== null && e.pointerId !== attackPtrRef.current) return;
            aimRef.current.x = e.point.x;
            aimRef.current.z = e.point.z;
            aimRef.current.active = true;
          }}
          onPointerOut={(e) => {
            if (e.pointerType !== 'touch') aimRef.current.active = false;
          }}
          onPointerDown={(e) => {
            if (e.pointerType !== 'touch' && e.button !== 0) return;
            e.stopPropagation();
            attackPtrRef.current = e.pointerId ?? null;
            aimRef.current.x = e.point.x;
            aimRef.current.z = e.point.z;
            aimRef.current.active = true;
            holdingRef.current = true;
            fireAtAim();
          }}
        >
          <planeGeometry args={[120, 120]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>

        {me?.alive && state.status === 'active' && (
          <AimReticle aimRef={aimRef} myPosRef={myPosRef} color={me.color || '#ffd166'} />
        )}

        <BiomeArchitecture biome={state.biome} theme={theme} cobble={wallTex} />
        {theme.pillars.map((p, i) => <BiomePillar key={i} biome={state.biome} x={p.x} z={p.z} r={p.r} idx={i} theme={theme} />)}
        <BiomeParticles biome={state.biome} />
        <Decor theme={theme} />

        {Object.entries(state.heroes).map(([id, h]) => (
          <ArenaHero key={id} id={id} h={h} look={looks[h.name] || {}} me={id === myId} myPosRef={myPosRef} predict={predict} />
        ))}
        {Object.entries(state.enemies).map(([id, e]) => <ArenaEnemy key={id} enemy={e} />)}
        {Object.entries(state.projectiles).map(([id, p]) => <ArenaProjectile key={id} proj={p} />)}
        {Object.entries(state.loot || {}).map(([id, l]) => <ArenaLoot key={id} loot={l} />)}
        <EffectsLayer myId={myId} />
      </ShakeGroup>

      <CameraRig posRef={myPosRef} active={Boolean(me)} yawRef={yawRef} rightOrbit />
    </>
  );
}

let fxSeq = 0;

const DamageNumber = memo(function DamageNumber({ fx, onDone }) {
  const ref = useRef();
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += dt;
    if (ref.current) ref.current.position.set(fx.x + fx.jx, (fx.y0 ?? 1.5) + t.current * 1.6, fx.z);
    if (t.current > 0.75) onDone(fx.id);
  });
  return (
    <group ref={ref}>
      <Html center zIndexRange={[6, 0]}>
        <span className={`dmg${fx.crit ? ' crit' : ''}${fx.heal ? ' heal' : ''}${fx.hurt ? ' hurt' : ''}`}>{fx.text}</span>
      </Html>
    </group>
  );
});

const Burst = memo(function Burst({ fx, onDone }) {
  const ref = useRef();
  const t = useRef(0);
  const parts = useRef(
    Array.from({ length: fx.n }, () => {
      const a = Math.random() * Math.PI * 2;
      const sp = fx.speed * (0.5 + Math.random());
      return { vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: 2 + Math.random() * 3 };
    }),
  );
  useFrame((_, dt) => {
    t.current += dt;
    const g = ref.current;
    if (!g) return;
    g.children.forEach((m, i) => {
      const p = parts.current[i];
      if (!p) return;
      p.vy -= 12 * dt;
      m.position.x += p.vx * dt;
      m.position.z += p.vz * dt;
      m.position.y = Math.max(0.05, m.position.y + p.vy * dt);
      const s = Math.max(0, 1 - t.current / fx.life);
      m.scale.setScalar(s);
    });
    if (t.current > fx.life) onDone(fx.id);
  });
  return (
    <group ref={ref} position={[fx.x, 0, fx.z]}>
      {parts.current.map((_, i) => (
        <mesh key={i} position={[0, 0.6, 0]}>
          <boxGeometry args={[fx.size, fx.size, fx.size]} />
          <meshBasicMaterial color={fx.color} />
        </mesh>
      ))}
    </group>
  );
});

const Shockwave = memo(function Shockwave({ fx, onDone }) {
  const ref = useRef();
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += dt;
    const k = t.current / 0.45;
    if (ref.current) {
      ref.current.scale.setScalar(0.3 + k * fx.radius);
      ref.current.material.opacity = Math.max(0, 0.8 * (1 - k));
    }
    if (k >= 1) onDone(fx.id);
  });
  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]} position={[fx.x, 0.05, fx.z]}>
      <ringGeometry args={[0.8, 1, 40]} />
      <meshBasicMaterial color={fx.color} transparent opacity={0.8} />
    </mesh>
  );
});

const SlashArc = memo(function SlashArc({ fx, onDone }) {
  const outerRef = useRef();
  const innerRef = useRef();
  const t = useRef(0);
  const dir = fx.combo === 2 ? -1 : 1;
  const dur = fx.heavy ? 0.34 : 0.24;
  useFrame((_, dt) => {
    t.current += dt;
    const k = Math.min(1, t.current / dur);
    const ease = 1 - Math.pow(1 - k, 3);
    const rotZ = -fx.a + (fx.heavy ? ease * Math.PI * 2.2 : (ease - 0.5) * 1.65 * dir);
    const sc = 0.65 + ease * 0.45;
    const op = Math.max(0, (1 - k * k) * 0.95);
    if (outerRef.current) {
      outerRef.current.rotation.z = rotZ;
      outerRef.current.scale.setScalar(sc);
      outerRef.current.material.opacity = op;
    }
    if (innerRef.current) {
      innerRef.current.rotation.z = rotZ - 0.14 * dir;
      innerRef.current.scale.setScalar(sc * 0.96);
      innerRef.current.material.opacity = op * 0.55;
    }
    if (k >= 1) onDone(fx.id);
  });
  const arc = fx.heavy ? Math.PI * 1.85 : Math.PI * 0.85;
  return (
    <group position={[fx.x, 0.92, fx.z]} rotation={[fx.combo === 2 ? 0.16 : -0.14, 0, 0]}>
      <mesh ref={outerRef} rotation={[-Math.PI / 2, 0, -fx.a]}>
        <ringGeometry args={[fx.r * 0.72, fx.r * 0.98, 28, 1, -arc / 2, arc]} />
        <meshBasicMaterial color={fx.heavy ? '#ffd166' : '#ffffff'} transparent opacity={0.95} side={2} />
      </mesh>
      <mesh ref={innerRef} rotation={[-Math.PI / 2, 0, -fx.a]}>
        <ringGeometry args={[fx.r * 0.42, fx.r * 0.74, 28, 1, -arc / 2, arc]} />
        <meshBasicMaterial color={fx.heavy ? '#fb923c' : '#93c5fd'} transparent opacity={0.5} side={2} />
      </mesh>
    </group>
  );
});

const CastFlash = memo(function CastFlash({ fx, onDone }) {
  const ref = useRef();
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += dt;
    const k = Math.min(1, t.current / 0.22);
    if (ref.current) {
      ref.current.scale.setScalar(0.35 + k * (fx.heavy ? 1.5 : 1.0));
      ref.current.material.opacity = Math.max(0, 0.85 * (1 - k));
    }
    if (k >= 1) onDone(fx.id);
  });
  const ox = Math.cos(fx.a || 0) * 0.85;
  const oz = Math.sin(fx.a || 0) * 0.85;
  return (
    <mesh ref={ref} position={[fx.x + ox, 0.95, fx.z + oz]} rotation={[0, -(fx.a || 0) + Math.PI / 2, 0]}>
      <ringGeometry args={[0.22, 0.45, 20]} />
      <meshBasicMaterial color={fx.color} transparent opacity={0.85} side={2} />
    </mesh>
  );
});

const SlamTelegraph = memo(function SlamTelegraph({ fx, onDone }) {
  const ref = useRef();
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += dt;
    const k = t.current / 1.1;
    if (ref.current) {
      ref.current.scale.setScalar(0.2 + k * 0.8);
      ref.current.material.opacity = 0.28 + Math.sin(k * 18) * 0.14;
    }
    if (k >= 1) onDone(fx.id);
  });
  return (
    <group position={[fx.x, 0.04, fx.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[fx.r - 0.15, fx.r, 36]} />
        <meshBasicMaterial color="#ef4444" transparent opacity={0.85} />
      </mesh>
      <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[fx.r, 32]} />
        <meshBasicMaterial color="#ef4444" transparent opacity={0.3} />
      </mesh>
    </group>
  );
});

const HazardPillarFx = memo(function HazardPillarFx({ fx, onDone }) {
  const ref = useRef();
  const t = useRef(0);
  const dur = 0.55;
  useFrame((_, dt) => {
    t.current += dt;
    const k = Math.min(1, t.current / dur);
    if (ref.current) {
      const h = fx.kind === 'spikes' ? Math.sin(k * Math.PI) * 1.4 : (1 - k * 0.4);
      ref.current.scale.set(1 + k * 0.35, Math.max(0.05, h), 1 + k * 0.35);
      ref.current.children.forEach((m) => {
        if (m.material) m.material.opacity = Math.max(0, 0.9 * (1 - k));
      });
    }
    if (k >= 1) onDone(fx.id);
  });
  if (fx.kind === 'spikes') {
    return (
      <group ref={ref} position={[fx.x, 0, fx.z]}>
        {[[-0.6, -0.5], [0.6, -0.5], [0, 0], [-0.5, 0.6], [0.5, 0.6]].map(([ox, oz], i) => (
          <mesh key={i} position={[ox, 0.75, oz]}>
            <coneGeometry args={[0.2, 1.5, 5]} />
            <meshBasicMaterial color="#e2e8f0" transparent opacity={0.95} />
          </mesh>
        ))}
      </group>
    );
  }
  const color = fx.kind === 'starfall' ? '#38bdf8' : '#fb923c';
  const height = fx.kind === 'starfall' ? 14 : 6.5;
  return (
    <group ref={ref} position={[fx.x, 0, fx.z]}>
      <mesh position={[0, height / 2, 0]}>
        <cylinderGeometry args={[fx.r * 0.38, fx.r * 0.65, height, 16, 1, true]} />
        <meshBasicMaterial color={color} transparent opacity={0.82} side={2} />
      </mesh>
      <mesh position={[0, height / 2, 0]}>
        <cylinderGeometry args={[fx.r * 0.16, fx.r * 0.28, height, 12]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.9} />
      </mesh>
    </group>
  );
});

function EffectsLayer({ myId }) {
  const [items, setItems] = useState([]);
  useEffect(() => fxBus.on((events) => {
    const add = [];
    for (const e of events) {
      const id = ++fxSeq;
      const jx = (Math.random() - 0.5) * 0.5;
      if (e.t === 'hit') {
        add.push({ id, type: 'num', x: e.x, z: e.z, jx, text: e.c ? `${e.a}!` : `${e.a}`, crit: e.c });
        add.push({ id: ++fxSeq, type: 'burst', x: e.x, z: e.z, n: e.c ? 7 : 4, speed: e.c ? 4.2 : 2.6, size: e.c ? 0.13 : 0.09, life: 0.28, color: e.c ? '#ffd166' : '#f8fafc' });
      } else if (e.t === 'shot' && e.w && e.w !== 'sword' && Number.isFinite(e.x)) {
        const color = e.w === 'staff' ? (e.heavy ? '#38bdf8' : '#c084fc') : (e.heavy ? '#ffd166' : '#fef08a');
        add.push({ id, type: 'cast', x: e.x, z: e.z, a: e.a || 0, heavy: e.heavy, color });
      } else if (e.t === 'hurt' && e.id === myId) add.push({ id, type: 'num', x: e.x, z: e.z, jx: 0, text: `-${e.a}`, hurt: true });
      else if (e.t === 'kill') {
        const boss = e.k === 'boss';
        add.push({ id, type: 'burst', x: e.x, z: e.z, n: boss ? 26 : 10, speed: boss ? 6 : 3.5, size: boss ? 0.2 : 0.13, life: boss ? 1.1 : 0.6, color: ENEMY_COLORS[e.k] || '#fff' });
        add.push({ id: ++fxSeq, type: 'ring', x: e.x, z: e.z, radius: boss ? 6 : 1.6, color: boss ? '#fbbf24' : '#ffffff' });
      } else if (e.t === 'loot' && e.k !== 'coin') add.push({ id, type: 'num', x: e.x, z: e.z, jx: 0, text: '+25', heal: true });
      else if (e.t === 'ecus' && e.id === myId) add.push({ id, type: 'num', x: e.x, z: e.z, jx: 0, text: `+${e.n} Écus`, crit: true });
      else if (e.t === 'nova') add.push({ id, type: 'ring', x: e.x, z: e.z, radius: 5, color: '#ffd166' });
      else if (e.t === 'slash') add.push({ id, type: 'slash', x: e.x, z: e.z, a: e.a || 0, r: e.r || 3.6, heavy: e.heavy, combo: e.combo || 1 });
      else if (e.t === 'blast') {
        add.push({ id, type: 'ring', x: e.x, z: e.z, radius: e.r || 2.5, color: '#c084fc' });
        add.push({ id: ++fxSeq, type: 'burst', x: e.x, z: e.z, n: 8, speed: 3.5, size: 0.14, life: 0.45, color: '#38bdf8' });
      } else if (e.t === 'parry') {
        add.push({ id, type: 'ring', x: e.x, z: e.z, radius: 2.2, color: '#ffd166' });
        add.push({ id: ++fxSeq, type: 'num', x: e.x, z: e.z, jx: 0, y0: 2.35, text: 'PARRY!', crit: 1 });
      } else if (e.t === 'telegraph') add.push({ id, type: 'telegraph', x: e.x, z: e.z, r: e.r || 3.3 });
      else if (e.t === 'spikes' || e.t === 'geyser' || e.t === 'starfall') {
        add.push({ id, type: 'hazard', kind: e.t, x: e.x, z: e.z, r: e.r || 2.2 });
        add.push({ id: ++fxSeq, type: 'ring', x: e.x, z: e.z, radius: (e.r || 2.2) * 1.25, color: e.t === 'starfall' ? '#38bdf8' : e.t === 'geyser' ? '#fb923c' : '#f87171' });
      } else if (e.t === 'warp') {
        add.push({ id, type: 'ring', x: e.x, z: e.z, radius: 2.2, color: '#e879f9' });
        add.push({ id: ++fxSeq, type: 'ring', x: e.toX, z: e.toZ, radius: 2.6, color: '#38bdf8' });
      }
      else if (e.t === 'revive') add.push({ id, type: 'ring', x: e.x, z: e.z, radius: 2.5, color: '#4ade80' });
      else if (e.t === 'down') add.push({ id, type: 'burst', x: e.x, z: e.z, n: 12, speed: 2.5, size: 0.12, life: 0.8, color: '#94a3b8' });
    }
    if (add.length) setItems((cur) => [...cur, ...add].slice(-80));
  }), [myId]);
  const done = useCallback((id) => setItems((cur) => cur.filter((i) => i.id !== id)), []);
  return items.map((fx) => {
    if (fx.type === 'num') return <DamageNumber key={fx.id} fx={fx} onDone={done} />;
    if (fx.type === 'burst') return <Burst key={fx.id} fx={fx} onDone={done} />;
    if (fx.type === 'slash') return <SlashArc key={fx.id} fx={fx} onDone={done} />;
    if (fx.type === 'cast') return <CastFlash key={fx.id} fx={fx} onDone={done} />;
    if (fx.type === 'hazard') return <HazardPillarFx key={fx.id} fx={fx} onDone={done} />;
    if (fx.type === 'telegraph') return <SlamTelegraph key={fx.id} fx={fx} onDone={done} />;
    return <Shockwave key={fx.id} fx={fx} onDone={done} />;
  });
}

