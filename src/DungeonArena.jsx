import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';

const PILLARS = [
  { x: -5, z: -5, r: 1.15 },
  { x: 5, z: -5, r: 1.15 },
  { x: -5, z: 5, r: 1.15 },
  { x: 5, z: 5, r: 1.15 },
];

function HpBar({ hp, maxHp, color = '#4ade80' }) {
  const pct = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));
  return (
    <div style={{ width: 46, height: 6, background: 'rgba(0,0,0,0.6)', borderRadius: 4, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.2)' }}>
      <div style={{ width: `${pct}%`, height: '100%', background: color, transition: 'width 0.1s linear' }} />
    </div>
  );
}

function ArenaHero({ hero, me }) {
  const ref = useRef();
  const body = useRef();
  const leftLeg = useRef();
  const rightLeg = useRef();
  const leftArm = useRef();
  const rightArm = useRef();

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const dx = hero.x - ref.current.position.x;
    const dz = hero.z - ref.current.position.z;
    ref.current.position.x += dx * 0.35;
    ref.current.position.z += dz * 0.35;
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
          <span className={`label${me ? ' me' : ''}`}>{hero.name}{!hero.alive ? ' (Down)' : ''}</span>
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
    ref.current.position.x += (enemy.x - ref.current.position.x) * 0.35;
    ref.current.position.z += (enemy.z - ref.current.position.z) * 0.35;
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

function TorchPillar({ x, z, idx }) {
  const lightRef = useRef();
  useFrame(({ clock }) => {
    if (lightRef.current) {
      lightRef.current.intensity = 7.5 + Math.sin(clock.getElapsedTime() * 9 + idx * 2) * 1.5;
    }
  });
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 1.3, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.85, 0.95, 2.6, 8]} />
        <meshStandardMaterial color="#525675" roughness={0.85} />
      </mesh>
      <mesh position={[0, 2.75, 0]}><sphereGeometry args={[0.25, 10, 10]} /><meshBasicMaterial color="#fb923c" /></mesh>
      <pointLight ref={lightRef} position={[0, 3.1, 0]} color="#fb923c" intensity={8} distance={10} />
    </group>
  );
}

function DungeonCamera({ target }) {
  useFrame(({ camera }) => {
    const tx = target ? target.x * 0.5 : 0;
    const tz = target ? target.z * 0.5 : 0;
    camera.position.x += (tx - camera.position.x) * 0.12;
    camera.position.y += (16 - camera.position.y) * 0.12;
    camera.position.z += (tz + 14 - camera.position.z) * 0.12;
    camera.lookAt(tx, 0.5, tz);
  });
  return null;
}

export function DungeonArena({ state, myId, onPointerMoveDir }) {
  const me = myId ? state.heroes[myId] : null;
  const dragging = useRef(false);

  const steerTo = (pt) => {
    if (!me || !onPointerMoveDir) return;
    const dx = pt.x - me.x;
    const dz = pt.z - me.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.3) onPointerMoveDir(0, 0);
    else onPointerMoveDir(dx / d, dz / d);
  };

  return (
    <>
      <color attach="background" args={['#141522']} />
      <fog attach="fog" args={['#141522', 26, 52]} />
      <hemisphereLight args={['#a5b4fc', '#1e1b4b', 0.85]} />
      <directionalLight position={[8, 16, 8]} intensity={1.1} castShadow shadow-mapSize={[1024, 1024]} />

      {/* Stone arena floor (drag to dodge, release to auto-shoot!) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        onPointerDown={(e) => { dragging.current = true; steerTo(e.point); }}
        onPointerMove={(e) => { if (dragging.current) steerTo(e.point); }}
        onPointerUp={() => { dragging.current = false; onPointerMoveDir?.(0, 0); }}
        onPointerLeave={() => { if (dragging.current) { dragging.current = false; onPointerMoveDir?.(0, 0); } }}
      >
        <planeGeometry args={[24, 24]} />
        <meshStandardMaterial color="#2b2d3c" roughness={0.9} />
      </mesh>
      <gridHelper args={[24, 12, '#3f4259', '#35374a']} position={[0, 0.01, 0]} />

      {/* Perimeter walls */}
      {[
        [0, 1, -12.3, 25, 2, 0.6],
        [0, 1, 12.3, 25, 2, 0.6],
        [-12.3, 1, 0, 0.6, 2, 25],
        [12.3, 1, 0, 0.6, 2, 25],
      ].map(([x, y, z, w, h, d], i) => (
        <mesh key={i} position={[x, y, z]} castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial color="#474a66" roughness={0.85} />
        </mesh>
      ))}

      {/* 4 Torch-lit Pillars with flicker */}
      {PILLARS.map((p, i) => <TorchPillar key={i} x={p.x} z={p.z} idx={i} />)}

      {Object.entries(state.heroes).map(([id, h]) => <ArenaHero key={id} hero={h} me={id === myId} />)}
      {Object.entries(state.enemies).map(([id, e]) => <ArenaEnemy key={id} enemy={e} />)}
      {Object.entries(state.projectiles).map(([id, p]) => <ArenaProjectile key={id} proj={p} />)}
      <DungeonCamera target={me} />
    </>
  );
}
