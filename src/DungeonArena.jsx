import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { fxBus } from './fx.js';

export const BIOME_THEMES = {
  meadow: {
    name: 'Whispering Meadow',
    bg: '#b7e4f9',
    fog: '#b7e4f9',
    floor: '#7ec868',
    grid1: '#68b354',
    grid2: '#73be5e',
    wall: '#8b6343',
    pillar: '#7a5230',
    torch: '#fde047',
    ambientTop: '#ffffff',
    ambientBot: '#86efac',
    pillars: [{ x: -4.5, z: 0, r: 1.1 }, { x: 4.5, z: 0, r: 1.1 }, { x: 0, z: -5.5, r: 1.1 }],
  },
  crypt: {
    name: 'Shadow Crypt',
    bg: '#141522',
    fog: '#141522',
    floor: '#2b2d3c',
    grid1: '#3f4259',
    grid2: '#35374a',
    wall: '#474a66',
    pillar: '#525675',
    torch: '#fb923c',
    ambientTop: '#a5b4fc',
    ambientBot: '#1e1b4b',
    pillars: [{ x: -5, z: -5, r: 1.15 }, { x: 5, z: -5, r: 1.15 }, { x: -5, z: 5, r: 1.15 }, { x: 5, z: 5, r: 1.15 }],
  },
  volcano: {
    name: 'Ember Caldera',
    bg: '#240b0b',
    fog: '#240b0b',
    floor: '#3f1d1d',
    grid1: '#f97316',
    grid2: '#7c2d12',
    wall: '#292524',
    pillar: '#44403c',
    torch: '#ef4444',
    ambientTop: '#fdba74',
    ambientBot: '#7f1d1d',
    pillars: [{ x: 0, z: 0, r: 1.6 }, { x: -6, z: -4, r: 1.1 }, { x: 6, z: 4, r: 1.1 }],
  },
  citadel: {
    name: 'Astral Citadel',
    bg: '#13092b',
    fog: '#13092b',
    floor: '#25174a',
    grid1: '#a855f7',
    grid2: '#4c1d95',
    wall: '#3b1f6e',
    pillar: '#6d28d9',
    torch: '#e879f9',
    ambientTop: '#e9d5ff',
    ambientBot: '#2e1065',
    pillars: [
      { x: -5.5, z: -5.5, r: 1.1 }, { x: 5.5, z: -5.5, r: 1.1 },
      { x: -5.5, z: 5.5, r: 1.1 }, { x: 5.5, z: 5.5, r: 1.1 },
      { x: 0, z: 0, r: 1.25 },
    ],
  },
};

const ENEMY_COLORS = { slime: '#22c55e', goblin: '#dc2626', boss: '#7c3aed' };

function HpBar({ hp, maxHp, color = '#4ade80', width = 46 }) {
  const pct = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));
  return (
    <div className="hpbar3d" style={{ width }}>
      <div style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

function ArenaHero({ hero, me, myPosRef }) {
  const ref = useRef();
  const body = useRef();
  const leftLeg = useRef();
  const rightLeg = useRef();
  const leftArm = useRef();
  const rightArm = useRef();
  const flash = useRef(0);
  const tunicMat = useRef();

  useEffect(() => fxBus.on((events) => {
    for (const e of events) if (e.t === 'hurt' && e.id === hero.id) flash.current = 0.15;
  }), [hero.id]);

  useFrame(({ clock }, dt) => {
    if (!ref.current) return;
    const dx = hero.x - ref.current.position.x;
    const dz = hero.z - ref.current.position.z;
    const alpha = 1 - Math.exp(-14 * dt);
    ref.current.position.x += dx * alpha;
    ref.current.position.z += dz * alpha;
    if (me && myPosRef) {
      myPosRef.current.x = ref.current.position.x;
      myPosRef.current.z = ref.current.position.z;
    }
    const moving = Math.hypot(dx, dz) > 0.02;
    const t = clock.getElapsedTime();
    if (moving && hero.alive) ref.current.rotation.y = Math.atan2(dx, dz);
    if (body.current) {
      body.current.position.y = hero.alive ? (moving ? Math.abs(Math.sin(t * 12)) * 0.1 : Math.sin(t * 3) * 0.03) : 0.12;
      const lie = hero.alive ? 0 : -Math.PI / 2;
      body.current.rotation.x += (lie - body.current.rotation.x) * Math.min(1, dt * 8);
    }
    const swing = hero.alive && moving ? Math.sin(t * 12) * 0.6 : 0;
    if (leftLeg.current) leftLeg.current.rotation.x = swing;
    if (rightLeg.current) rightLeg.current.rotation.x = -swing;
    if (leftArm.current) leftArm.current.rotation.x = -swing * 0.7;
    if (rightArm.current) rightArm.current.rotation.x = swing * 0.7;
    flash.current = Math.max(0, flash.current - dt);
    if (tunicMat.current) tunicMat.current.emissive.set(flash.current > 0 ? '#ff2d2d' : '#000000');
  });

  const tunic = hero.alive ? hero.color : '#64748b';
  const [start] = useState(() => [hero.x, 0, hero.z]);
  return (
    <group ref={ref} position={start}>
      {me && hero.alive && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[0.55, 0.68, 32]} />
          <meshBasicMaterial color="#4ade80" transparent opacity={0.75} />
        </mesh>
      )}
      {!hero.alive && (
        <>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
            <ringGeometry args={[1.25, 1.4, 40]} />
            <meshBasicMaterial color="#fbbf24" transparent opacity={0.35} />
          </mesh>
          {hero.revive > 0 && (
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
              <ringGeometry args={[1.25, 1.4, 40, 1, Math.PI / 2, Math.PI * 2 * hero.revive]} />
              <meshBasicMaterial color="#4ade80" />
            </mesh>
          )}
        </>
      )}
      {hero.shield > 0 && (
        <mesh position={[0, 0.85, 0]}>
          <sphereGeometry args={[0.8, 18, 14]} />
          <meshBasicMaterial color="#6fc3ff" transparent opacity={0.22} />
        </mesh>
      )}
      <group ref={body}>
        <group ref={leftLeg} position={[-0.14, 0.28, 0]}>
          <mesh position={[0, -0.14, 0.03]} castShadow><boxGeometry args={[0.16, 0.26, 0.22]} /><meshStandardMaterial color="#4a3728" roughness={0.8} /></mesh>
        </group>
        <group ref={rightLeg} position={[0.14, 0.28, 0]}>
          <mesh position={[0, -0.14, 0.03]} castShadow><boxGeometry args={[0.16, 0.26, 0.22]} /><meshStandardMaterial color="#4a3728" roughness={0.8} /></mesh>
        </group>
        <mesh position={[0, 0.62, 0]} castShadow><cylinderGeometry args={[0.26, 0.34, 0.62, 12]} /><meshStandardMaterial ref={tunicMat} color={tunic} roughness={0.6} /></mesh>
        <mesh position={[0, 0.46, 0]} castShadow><cylinderGeometry args={[0.32, 0.33, 0.1, 12]} /><meshStandardMaterial color="#5c4033" roughness={0.7} /></mesh>
        <mesh position={[0, 0.46, 0.32]}><boxGeometry args={[0.12, 0.1, 0.04]} /><meshStandardMaterial color="#ffd166" metalness={0.4} roughness={0.3} /></mesh>
        <mesh position={[0, 0.6, -0.28]} rotation={[0.18, 0, 0]} castShadow><boxGeometry args={[0.46, 0.58, 0.06]} /><meshStandardMaterial color="#3b4d6b" roughness={0.8} /></mesh>
        <group ref={leftArm} position={[-0.36, 0.78, 0]}>
          <mesh position={[0, -0.16, 0]} castShadow><capsuleGeometry args={[0.08, 0.22, 4, 8]} /><meshStandardMaterial color={tunic} roughness={0.65} /></mesh>
          <mesh position={[-0.08, -0.22, 0.12]} rotation={[Math.PI / 2, 0, -0.3]} castShadow><cylinderGeometry args={[0.2, 0.2, 0.06, 12]} /><meshStandardMaterial color="#b0b8c4" metalness={0.35} roughness={0.4} /></mesh>
        </group>
        <group ref={rightArm} position={[0.36, 0.78, 0]}>
          <mesh position={[0, -0.16, 0]} castShadow><capsuleGeometry args={[0.08, 0.22, 4, 8]} /><meshStandardMaterial color={tunic} roughness={0.65} /></mesh>
          <mesh position={[0.02, -0.28, 0.22]} rotation={[Math.PI / 3, 0, 0]} castShadow><boxGeometry args={[0.05, 0.48, 0.05]} /><meshStandardMaterial color="#fde047" metalness={0.5} roughness={0.2} /></mesh>
        </group>
        <mesh position={[0, 1.18, 0]} castShadow><sphereGeometry args={[0.27, 16, 16]} /><meshStandardMaterial color="#ffe0c7" roughness={0.6} /></mesh>
        <mesh position={[0, 1.28, -0.03]} castShadow><sphereGeometry args={[0.28, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} /><meshStandardMaterial color="#5c4033" roughness={0.75} /></mesh>
        {[-0.09, 0.09].map((ex) => (
          <group key={ex} position={[ex, 1.2, 0.23]}>
            <mesh><sphereGeometry args={[0.045, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
            <mesh position={[0, 0, 0.025]}><sphereGeometry args={[0.026, 8, 8]} /><meshBasicMaterial color="#23324a" /></mesh>
          </group>
        ))}
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <circleGeometry args={[0.42, 20]} />
        <meshBasicMaterial color="#000" transparent opacity={0.22} />
      </mesh>
      <Html position={[0, 1.95, 0]} center zIndexRange={[5, 0]}>
        <div className="arena-tag">
          <span className={`label${me ? ' me' : ''}`}>Lv{hero.level ?? 1} {hero.name}</span>
          {hero.alive ? (
            <HpBar hp={hero.hp} maxHp={hero.maxHp} color={me ? '#4ade80' : '#60a5fa'} />
          ) : (
            <span className="label down">{hero.revive > 0 ? 'Reviving…' : 'Down: stand close to revive'}</span>
          )}
        </div>
      </Html>
    </group>
  );
}

function ArenaEnemy({ enemy }) {
  const ref = useRef();
  const inner = useRef();
  const mat = useRef();
  const prevHp = useRef(enemy.hp);
  const flash = useRef(0);
  const isBoss = enemy.kind === 'boss';
  const isGoblin = enemy.kind === 'goblin';
  const baseScale = isBoss ? 1.85 : isGoblin ? 1.05 : 0.9;
  const enraged = isBoss && enemy.hp < enemy.maxHp / 2;

  useFrame(({ clock }, dt) => {
    if (!ref.current) return;
    if (enemy.hp < prevHp.current) flash.current = 0.12;
    prevHp.current = enemy.hp;
    flash.current = Math.max(0, flash.current - dt);
    const alpha = 1 - Math.exp(-14 * dt);
    ref.current.position.x += (enemy.x - ref.current.position.x) * alpha;
    ref.current.position.z += (enemy.z - ref.current.position.z) * alpha;
    const t = clock.getElapsedTime();
    const spawning = enemy.spawn > 0;
    const grow = spawning ? Math.max(0.05, 1 - enemy.spawn / 0.9) : 1;
    const s = ref.current.userData.s = ((ref.current.userData.s ?? 0.05) + (grow - (ref.current.userData.s ?? 0.05)) * Math.min(1, dt * 10));
    if (inner.current) {
      inner.current.position.y = spawning ? 0 : Math.abs(Math.sin(t * (isBoss ? 3 : 6))) * (isBoss ? 0.14 : 0.24);
      const squash = enemy.kind === 'slime' && !spawning ? 1 + Math.sin(t * 12) * 0.08 : 1;
      inner.current.scale.set(baseScale * s * squash, baseScale * s / squash, baseScale * s * squash);
    }
    if (mat.current) {
      mat.current.emissive.set(flash.current > 0 ? '#ffffff' : enraged ? '#ff1f1f' : '#000000');
      mat.current.emissiveIntensity = flash.current > 0 ? 1.2 : enraged ? 0.35 + Math.sin(t * 10) * 0.2 : 0;
    }
  });

  const bodyColor = ENEMY_COLORS[enemy.kind] || '#22c55e';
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
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <circleGeometry args={[isBoss ? 0.95 : 0.45, 20]} />
        <meshBasicMaterial color="#000" transparent opacity={0.22} />
      </mesh>
      <group ref={inner} scale={0.05}>
        {enemy.kind === 'slime' ? (
          <mesh position={[0, 0.38, 0]} castShadow>
            <sphereGeometry args={[0.48, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65]} />
            <meshStandardMaterial ref={mat} color={bodyColor} roughness={0.25} transparent opacity={0.92} />
          </mesh>
        ) : (
          <>
            <mesh position={[0, 0.55, 0]} castShadow>
              <coneGeometry args={[0.42, 0.95, 8]} />
              <meshStandardMaterial ref={mat} color={bodyColor} roughness={0.45} />
            </mesh>
            <mesh position={[-0.22, 1.05, 0]} rotation={[0, 0, 0.4]}><coneGeometry args={[0.1, 0.3, 6]} /><meshStandardMaterial color="#fde047" /></mesh>
            <mesh position={[0.22, 1.05, 0]} rotation={[0, 0, -0.4]}><coneGeometry args={[0.1, 0.3, 6]} /><meshStandardMaterial color="#fde047" /></mesh>
            {isBoss && (
              <mesh position={[0, 1.12, 0]}>
                <cylinderGeometry args={[0.2, 0.26, 0.16, 6, 1, true]} />
                <meshStandardMaterial color="#fbbf24" metalness={0.7} roughness={0.25} side={2} />
              </mesh>
            )}
          </>
        )}
        <mesh position={[-0.14, 0.55, 0.36]}><sphereGeometry args={[0.06, 8, 8]} /><meshBasicMaterial color={enraged ? '#ff4d4d' : '#fef08a'} /></mesh>
        <mesh position={[0.14, 0.55, 0.36]}><sphereGeometry args={[0.06, 8, 8]} /><meshBasicMaterial color={enraged ? '#ff4d4d' : '#fef08a'} /></mesh>
      </group>
      {!spawning && !isBoss && (
        <Html position={[0, 1.25, 0]} center zIndexRange={[4, 0]}>
          <HpBar hp={enemy.hp} maxHp={enemy.maxHp} color="#ef4444" width={38} />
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
      ) : (
        <>
          <mesh rotation={[Math.PI / 2, 0, 0]}><capsuleGeometry args={[0.07, 0.42, 4, 8]} /><meshBasicMaterial color="#fffbe6" /></mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.18]}><capsuleGeometry args={[0.13, 0.5, 4, 8]} /><meshBasicMaterial color={color} transparent opacity={0.45} /></mesh>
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
  return (
    <group ref={ref} position={start}>
      <group>
        <mesh><octahedronGeometry args={[0.22, 0]} /><meshBasicMaterial color="#4ade80" /></mesh>
        <mesh><octahedronGeometry args={[0.34, 0]} /><meshBasicMaterial color="#86efac" transparent opacity={0.35} /></mesh>
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <ringGeometry args={[0.28, 0.4, 24]} />
        <meshBasicMaterial color="#4ade80" transparent opacity={0.5} />
      </mesh>
    </group>
  );
}

function TorchPillar({ x, z, r, idx, theme }) {
  const lightRef = useRef();
  const flame = useRef();
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (lightRef.current) lightRef.current.intensity = 7.5 + Math.sin(t * 9 + idx * 2) * 1.5;
    if (flame.current) {
      const s = 1 + Math.sin(t * 14 + idx) * 0.12;
      flame.current.scale.set(s, 1.2 + Math.sin(t * 11 + idx) * 0.2, s);
    }
  });
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 1.3, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[r * 0.75, r * 0.85, 2.6, 8]} />
        <meshStandardMaterial color={theme.pillar} roughness={0.85} />
      </mesh>
      <mesh position={[0, 2.66, 0]}><cylinderGeometry args={[r * 0.82, r * 0.75, 0.14, 8]} /><meshStandardMaterial color={theme.wall} roughness={0.85} /></mesh>
      <mesh ref={flame} position={[0, 2.9, 0]}><coneGeometry args={[0.2, 0.45, 8]} /><meshBasicMaterial color={theme.torch} /></mesh>
      <pointLight ref={lightRef} position={[0, 3.1, 0]} color={theme.torch} intensity={8} distance={10} />
    </group>
  );
}

// Fixed Archero-style follow camera (WASD stays screen-aligned) with a little look-ahead and hit shake.
function FollowCamera({ posRef, myId }) {
  const shake = useRef(0);
  const look = useRef(null);
  useEffect(() => fxBus.on((events) => {
    for (const e of events) {
      if (e.t === 'hurt' && e.id === myId) shake.current = Math.min(0.6, shake.current + e.a / 40);
      if (e.t === 'kill' && e.k === 'boss') shake.current = 0.9;
      if (e.t === 'nova' && e.id === myId) shake.current = Math.max(shake.current, 0.15);
    }
  }), [myId]);
  useFrame(({ camera }, dt) => {
    const { x, z } = posRef.current;
    if (!look.current) {
      look.current = { x, z };
      camera.position.set(x, 15, z + 11);
    }
    const a = 1 - Math.exp(-6 * dt);
    look.current.x += (x - look.current.x) * a;
    look.current.z += (z - look.current.z) * a;
    shake.current = Math.max(0, shake.current - dt * 1.8);
    const s = shake.current * shake.current;
    const jx = (Math.random() - 0.5) * s;
    const jz = (Math.random() - 0.5) * s;
    camera.position.set(look.current.x * 0.85 + jx, 15, look.current.z * 0.85 + 11 + jz);
    camera.lookAt(look.current.x * 0.85 + jx, 0, look.current.z * 0.85 - 0.5 + jz);
  });
  return null;
}

let fxSeq = 0;

const DamageNumber = memo(function DamageNumber({ fx, onDone }) {
  const ref = useRef();
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += dt;
    if (ref.current) ref.current.position.set(fx.x + fx.jx, 1.5 + t.current * 1.6, fx.z);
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

function EffectsLayer({ myId }) {
  const [items, setItems] = useState([]);
  useEffect(() => fxBus.on((events) => {
    const add = [];
    for (const e of events) {
      const id = ++fxSeq;
      const jx = (Math.random() - 0.5) * 0.5;
      if (e.t === 'hit') add.push({ id, type: 'num', x: e.x, z: e.z, jx, text: e.c ? `${e.a}!` : `${e.a}`, crit: e.c });
      else if (e.t === 'hurt' && e.id === myId) add.push({ id, type: 'num', x: e.x, z: e.z, jx: 0, text: `-${e.a}`, hurt: true });
      else if (e.t === 'kill') {
        const boss = e.k === 'boss';
        add.push({ id, type: 'burst', x: e.x, z: e.z, n: boss ? 26 : 10, speed: boss ? 6 : 3.5, size: boss ? 0.2 : 0.13, life: boss ? 1.1 : 0.6, color: ENEMY_COLORS[e.k] || '#fff' });
        add.push({ id: ++fxSeq, type: 'ring', x: e.x, z: e.z, radius: boss ? 6 : 1.6, color: boss ? '#fbbf24' : '#ffffff' });
      } else if (e.t === 'loot') add.push({ id, type: 'num', x: e.x, z: e.z, jx: 0, text: '+25', heal: true });
      else if (e.t === 'nova') add.push({ id, type: 'ring', x: e.x, z: e.z, radius: 5, color: '#ffd166' });
      else if (e.t === 'revive') add.push({ id, type: 'ring', x: e.x, z: e.z, radius: 2.5, color: '#4ade80' });
      else if (e.t === 'down') add.push({ id, type: 'burst', x: e.x, z: e.z, n: 12, speed: 2.5, size: 0.12, life: 0.8, color: '#94a3b8' });
    }
    if (add.length) setItems((cur) => [...cur, ...add].slice(-70));
  }), [myId]);
  const done = useCallback((id) => setItems((cur) => cur.filter((i) => i.id !== id)), []);
  return items.map((fx) => {
    if (fx.type === 'num') return <DamageNumber key={fx.id} fx={fx} onDone={done} />;
    if (fx.type === 'burst') return <Burst key={fx.id} fx={fx} onDone={done} />;
    return <Shockwave key={fx.id} fx={fx} onDone={done} />;
  });
}

export function DungeonArena({ state, myId }) {
  const theme = BIOME_THEMES[state.biome] || BIOME_THEMES.crypt;
  const myPosRef = useRef({ x: 0, z: 2.5 });

  return (
    <>
      <color attach="background" args={[theme.bg]} />
      <fog attach="fog" args={[theme.fog, 26, 54]} />
      <hemisphereLight args={[theme.ambientTop, theme.ambientBot, 0.95]} />
      <directionalLight
        position={[8, 16, 8]}
        intensity={1.15}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
      />

      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[24, 24]} />
        <meshStandardMaterial color={theme.floor} roughness={0.9} />
      </mesh>
      <gridHelper args={[24, 12, theme.grid1, theme.grid2]} position={[0, 0.01, 0]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <planeGeometry args={[80, 80]} />
        <meshBasicMaterial color={theme.bg} />
      </mesh>

      {[
        [0, 1, -12.3, 25, 2, 0.6],
        [0, 1, 12.3, 25, 2, 0.6],
        [-12.3, 1, 0, 0.6, 2, 25],
        [12.3, 1, 0, 0.6, 2, 25],
      ].map(([x, y, z, w, h, d], i) => (
        <mesh key={i} position={[x, y, z]} castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial color={theme.wall} roughness={0.85} />
        </mesh>
      ))}

      {theme.pillars.map((p, i) => <TorchPillar key={i} x={p.x} z={p.z} r={p.r} idx={i} theme={theme} />)}

      {Object.entries(state.heroes).map(([id, h]) => <ArenaHero key={id} hero={{ ...h, id }} me={id === myId} myPosRef={myPosRef} />)}
      {Object.entries(state.enemies).map(([id, e]) => <ArenaEnemy key={id} enemy={e} />)}
      {Object.entries(state.projectiles).map(([id, p]) => <ArenaProjectile key={id} proj={p} />)}
      {Object.entries(state.loot || {}).map(([id, l]) => <ArenaLoot key={id} loot={l} />)}
      <EffectsLayer myId={myId} />
      <FollowCamera posRef={myPosRef} myId={myId} />
    </>
  );
}
