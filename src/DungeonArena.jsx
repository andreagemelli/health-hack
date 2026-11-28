import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';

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

function HpBar({ hp, maxHp, color = '#4ade80' }) {
  const pct = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));
  return (
    <div style={{ width: 46, height: 6, background: 'rgba(0,0,0,0.6)', borderRadius: 4, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.2)' }}>
      <div style={{ width: `${pct}%`, height: '100%', background: color, transition: 'width 0.1s linear' }} />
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
    if (moving) ref.current.rotation.y = Math.atan2(dx, dz);
    if (body.current) {
      body.current.position.y = hero.alive
        ? (moving ? Math.abs(Math.sin(t * 12)) * 0.1 : Math.sin(t * 3) * 0.03)
        : -0.35;
    }
    const swing = hero.alive && moving ? Math.sin(t * 12) * 0.6 : 0;
    if (leftLeg.current) leftLeg.current.rotation.x = swing;
    if (rightLeg.current) rightLeg.current.rotation.x = -swing;
    if (leftArm.current) leftArm.current.rotation.x = -swing * 0.7;
    if (rightArm.current) rightArm.current.rotation.x = swing * 0.7;
  });

  const tunic = hero.alive ? hero.color : '#64748b';
  return (
    <group ref={ref} position={[hero.x, 0, hero.z]}>
      {hero.shield > 0 && (
        <mesh position={[0, 0.85, 0]}>
          <sphereGeometry args={[0.76, 16, 12]} />
          <meshBasicMaterial color="#6fc3ff" transparent opacity={0.25} wireframe />
        </mesh>
      )}
      <group ref={body}>
        <group ref={leftLeg} position={[-0.14, 0.28, 0]}>
          <mesh position={[0, -0.14, 0.03]} castShadow><boxGeometry args={[0.16, 0.26, 0.22]} /><meshStandardMaterial color="#4a3728" roughness={0.8} /></mesh>
        </group>
        <group ref={rightLeg} position={[0.14, 0.28, 0]}>
          <mesh position={[0, -0.14, 0.03]} castShadow><boxGeometry args={[0.16, 0.26, 0.22]} /><meshStandardMaterial color="#4a3728" roughness={0.8} /></mesh>
        </group>
        <mesh position={[0, 0.62, 0]} castShadow><cylinderGeometry args={[0.26, 0.34, 0.62, 12]} /><meshStandardMaterial color={tunic} roughness={0.6} /></mesh>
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
      <Html position={[0, 1.95, 0]} center>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, pointerEvents: 'none' }}>
          <span className={`label${me ? ' me' : ''}`}>Lv{hero.level ?? 1} {hero.name}{!hero.alive ? ' (Down)' : ''}</span>
          <HpBar hp={hero.hp} maxHp={hero.maxHp} color={me ? '#4ade80' : '#60a5fa'} />
        </div>
      </Html>
    </group>
  );
}

function ArenaEnemy({ enemy }) {
  const ref = useRef();
  const prevHp = useRef(enemy.hp);
  const flash = useRef(0);
  const isBoss = enemy.kind === 'boss';
  const isGoblin = enemy.kind === 'goblin';

  useFrame(({ clock }, dt) => {
    if (!ref.current) return;
    if (enemy.hp < prevHp.current) flash.current = 0.14;
    prevHp.current = enemy.hp;
    flash.current = Math.max(0, flash.current - dt);
    const alpha = 1 - Math.exp(-14 * dt);
    ref.current.position.x += (enemy.x - ref.current.position.x) * alpha;
    ref.current.position.z += (enemy.z - ref.current.position.z) * alpha;
    ref.current.position.y = Math.abs(Math.sin(clock.getElapsedTime() * (isBoss ? 3 : 6))) * (isBoss ? 0.14 : 0.24);
  });

  const scale = isBoss ? 1.85 : isGoblin ? 1.05 : 0.9;
  const bodyColor = flash.current > 0 ? '#ffffff' : isBoss ? '#7c3aed' : isGoblin ? '#dc2626' : '#22c55e';

  return (
    <group ref={ref} position={[enemy.x, 0, enemy.z]} scale={scale}>
      {enemy.kind === 'slime' ? (
        <mesh position={[0, 0.38, 0]} castShadow>
          <sphereGeometry args={[0.48, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65]} />
          <meshStandardMaterial color={bodyColor} roughness={0.25} />
        </mesh>
      ) : (
        <>
          <mesh position={[0, 0.55, 0]} castShadow>
            <coneGeometry args={[0.42, 0.95, 8]} />
            <meshStandardMaterial color={bodyColor} roughness={0.45} />
          </mesh>
          <mesh position={[-0.22, 1.05, 0]} rotation={[0, 0, 0.4]}>
            <coneGeometry args={[0.1, 0.3, 6]} />
            <meshStandardMaterial color="#fde047" />
          </mesh>
          <mesh position={[0.22, 1.05, 0]} rotation={[0, 0, -0.4]}>
            <coneGeometry args={[0.1, 0.3, 6]} />
            <meshStandardMaterial color="#fde047" />
          </mesh>
        </>
      )}
      <mesh position={[-0.14, 0.55, 0.36]}><sphereGeometry args={[0.06, 8, 8]} /><meshBasicMaterial color="#fef08a" /></mesh>
      <mesh position={[0.14, 0.55, 0.36]}><sphereGeometry args={[0.06, 8, 8]} /><meshBasicMaterial color="#fef08a" /></mesh>
      <Html position={[0, isBoss ? 1.45 : 1.25, 0]} center>
        <HpBar hp={enemy.hp} maxHp={enemy.maxHp} color={isBoss ? '#f59e0b' : '#ef4444'} />
      </Html>
    </group>
  );
}

function ArenaProjectile({ proj }) {
  return (
    <group position={[proj.x, 0.75, proj.z]}>
      <mesh>
        <sphereGeometry args={[proj.fromEnemy ? 0.22 : 0.16, 10, 10]} />
        <meshBasicMaterial color={proj.color || (proj.fromEnemy ? '#ff4d6d' : '#ffd166')} />
      </mesh>
      <mesh>
        <sphereGeometry args={[proj.fromEnemy ? 0.32 : 0.25, 8, 8]} />
        <meshBasicMaterial color={proj.color || (proj.fromEnemy ? '#ff4d6d' : '#ffd166')} transparent opacity={0.28} />
      </mesh>
    </group>
  );
}

function ArenaLoot({ item }) {
  const ref = useRef();
  const isHeal = item.kind === 'heal';
  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.rotation.y = clock.getElapsedTime() * 2.5;
    ref.current.position.y = 0.45 + Math.sin(clock.getElapsedTime() * 5) * 0.12;
  });
  return (
    <group ref={ref} position={[item.x, 0.45, item.z]}>
      <mesh>
        <octahedronGeometry args={[0.26, 0]} />
        <meshBasicMaterial color={isHeal ? '#4ade80' : '#f59e0b'} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.38, 8, 8]} />
        <meshBasicMaterial color={isHeal ? '#4ade80' : '#f59e0b'} transparent opacity={0.22} />
      </mesh>
    </group>
  );
}

function TorchPillar({ x, z, r, idx, theme }) {
  const lightRef = useRef();
  useFrame(({ clock }) => {
    if (lightRef.current) {
      lightRef.current.intensity = 7.5 + Math.sin(clock.getElapsedTime() * 9 + idx * 2) * 1.5;
    }
  });
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 1.3, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[r * 0.75, r * 0.85, 2.6, 8]} />
        <meshStandardMaterial color={theme.pillar} roughness={0.85} />
      </mesh>
      <mesh position={[0, 2.75, 0]}><sphereGeometry args={[0.25, 10, 10]} /><meshBasicMaterial color={theme.torch} /></mesh>
      <pointLight ref={lightRef} position={[0, 3.1, 0]} color={theme.torch} intensity={8} distance={10} />
    </group>
  );
}

function DungeonOrbitCamera({ posRef, active, yawRef }) {
  const ctrlRef = useRef();
  const prev = useRef(null);
  useFrame(({ camera }) => {
    const ctrl = ctrlRef.current;
    if (!ctrl || !active || !posRef?.current) return;
    const { x, z } = posRef.current;
    if (!prev.current) {
      prev.current = { x, z };
      ctrl.target.set(x, 0.6, z);
      camera.position.set(x, 15, z + 13);
      ctrl.update();
      return;
    }
    const dx = x - prev.current.x;
    const dz = z - prev.current.z;
    if (dx !== 0 || dz !== 0) {
      ctrl.target.x += dx;
      ctrl.target.z += dz;
      camera.position.x += dx;
      camera.position.z += dz;
      prev.current.x = x;
      prev.current.z = z;
    }
    ctrl.update();
    if (yawRef) {
      yawRef.current = Math.atan2(camera.position.x - ctrl.target.x, camera.position.z - ctrl.target.z);
    }
  });
  return (
    <OrbitControls
      ref={ctrlRef}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      minPolarAngle={0.3}
      maxPolarAngle={Math.PI / 2.3}
      minDistance={9}
      maxDistance={26}
    />
  );
}

export function DungeonArena({ state, myId, yawRef }) {
  const theme = BIOME_THEMES[state.biome] || BIOME_THEMES.crypt;
  const myPosRef = useRef({ x: 0, z: 0 });
  const me = myId ? state.heroes[myId] : null;

  return (
    <>
      <color attach="background" args={[theme.bg]} />
      <fog attach="fog" args={[theme.fog, 26, 54]} />
      <hemisphereLight args={[theme.ambientTop, theme.ambientBot, 0.95]} />
      <directionalLight position={[8, 16, 8]} intensity={1.15} castShadow shadow-mapSize={[1024, 1024]} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[24, 24]} />
        <meshStandardMaterial color={theme.floor} roughness={0.9} />
      </mesh>
      <gridHelper args={[24, 12, theme.grid1, theme.grid2]} position={[0, 0.01, 0]} />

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

      {Object.entries(state.heroes).map(([id, h]) => <ArenaHero key={id} hero={h} me={id === myId} myPosRef={myPosRef} />)}
      {Object.entries(state.enemies).map(([id, e]) => <ArenaEnemy key={id} enemy={e} />)}
      {Object.entries(state.projectiles).map(([id, p]) => <ArenaProjectile key={id} proj={p} />)}
      {Object.entries(state.loot || {}).map(([id, item]) => <ArenaLoot key={id} item={item} />)}
      <DungeonOrbitCamera posRef={myPosRef} active={Boolean(me)} yawRef={yawRef} />
    </>
  );
}
