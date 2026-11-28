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
    <div style={{ width: 44, height: 6, background: 'rgba(0,0,0,0.55)', borderRadius: 4, overflow: 'hidden' }}>
      <div style={{ width: `${pct}%`, height: '100%', background: color }} />
    </div>
  );
}

function ArenaHero({ hero, me }) {
  const ref = useRef();
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const dx = hero.x - ref.current.position.x;
    const dz = hero.z - ref.current.position.z;
    ref.current.position.x += dx * 0.35;
    ref.current.position.z += dz * 0.35;
    if (Math.hypot(dx, dz) > 0.02) {
      ref.current.rotation.y = Math.atan2(dx, dz);
    }
    ref.current.position.y = hero.alive ? Math.sin(clock.getElapsedTime() * 6) * 0.04 : -0.35;
  });

  return (
    <group ref={ref} position={[hero.x, 0, hero.z]}>
      {hero.shield > 0 && (
        <mesh position={[0, 0.8, 0]}>
          <sphereGeometry args={[0.72, 16, 12]} />
          <meshBasicMaterial color="#6fc3ff" transparent opacity={0.22} wireframe />
        </mesh>
      )}
      <mesh position={[0, 0.6, 0]} castShadow>
        <cylinderGeometry args={[0.25, 0.34, 0.65, 12]} />
        <meshStandardMaterial color={hero.alive ? hero.color : '#64748b'} roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.15, 0]} castShadow>
        <sphereGeometry args={[0.26, 16, 16]} />
        <meshStandardMaterial color="#ffe0c7" roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.25, -0.02]} castShadow>
        <sphereGeometry args={[0.27, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        <meshStandardMaterial color="#5c4033" roughness={0.75} />
      </mesh>
      <Html position={[0, 1.85, 0]} center>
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
  const isBoss = enemy.kind === 'boss';
  const isGoblin = enemy.kind === 'goblin';
  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.position.x += (enemy.x - ref.current.position.x) * 0.35;
    ref.current.position.z += (enemy.z - ref.current.position.z) * 0.35;
    ref.current.position.y = Math.abs(Math.sin(clock.getElapsedTime() * (isBoss ? 3 : 6))) * (isBoss ? 0.12 : 0.22);
  });

  const scale = isBoss ? 1.85 : isGoblin ? 1.05 : 0.9;
  const bodyColor = isBoss ? '#7c3aed' : isGoblin ? '#dc2626' : '#22c55e';

  return (
    <group ref={ref} position={[enemy.x, 0, enemy.z]} scale={scale}>
      {enemy.kind === 'slime' ? (
        <mesh position={[0, 0.38, 0]} castShadow>
          <sphereGeometry args={[0.48, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65]} />
          <meshStandardMaterial color={bodyColor} roughness={0.3} />
        </mesh>
      ) : (
        <>
          <mesh position={[0, 0.55, 0]} castShadow>
            <coneGeometry args={[0.42, 0.95, 8]} />
            <meshStandardMaterial color={bodyColor} roughness={0.5} />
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
      {/* Glowing eyes */}
      <mesh position={[-0.14, 0.55, 0.36]}>
        <sphereGeometry args={[0.06, 8, 8]} />
        <meshBasicMaterial color="#fef08a" />
      </mesh>
      <mesh position={[0.14, 0.55, 0.36]}>
        <sphereGeometry args={[0.06, 8, 8]} />
        <meshBasicMaterial color="#fef08a" />
      </mesh>
      <Html position={[0, isBoss ? 1.45 : 1.25, 0]} center>
        <HpBar hp={enemy.hp} maxHp={enemy.maxHp} color={isBoss ? '#f59e0b' : '#ef4444'} />
      </Html>
    </group>
  );
}

function ArenaProjectile({ proj }) {
  return (
    <mesh position={[proj.x, 0.75, proj.z]}>
      <sphereGeometry args={[proj.fromEnemy ? 0.22 : 0.16, 10, 10]} />
      <meshBasicMaterial color={proj.color || (proj.fromEnemy ? '#ff4d6d' : '#ffd166')} />
    </mesh>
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

export function DungeonArena({ state, myId }) {
  const me = myId ? state.heroes[myId] : null;
  return (
    <>
      <color attach="background" args={['#141522']} />
      <fog attach="fog" args={['#141522', 26, 52]} />
      <hemisphereLight args={['#a5b4fc', '#1e1b4b', 0.85]} />
      <directionalLight position={[8, 16, 8]} intensity={1.1} castShadow shadow-mapSize={[1024, 1024]} />

      {/* Stone arena floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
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

      {/* 4 Torch-lit Pillars */}
      {PILLARS.map((p, i) => (
        <group key={i} position={[p.x, 0, p.z]}>
          <mesh position={[0, 1.3, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.85, 0.95, 2.6, 8]} />
            <meshStandardMaterial color="#525675" roughness={0.85} />
          </mesh>
          <mesh position={[0, 2.75, 0]}>
            <sphereGeometry args={[0.25, 10, 10]} />
            <meshBasicMaterial color="#fb923c" />
          </mesh>
          <pointLight position={[0, 3.1, 0]} color="#fb923c" intensity={8} distance={9} />
        </group>
      ))}

      {Object.entries(state.heroes).map(([id, h]) => <ArenaHero key={id} hero={h} me={id === myId} />)}
      {Object.entries(state.enemies).map(([id, e]) => <ArenaEnemy key={id} enemy={e} />)}
      {Object.entries(state.projectiles).map(([id, p]) => <ArenaProjectile key={id} proj={p} />)}
      <DungeonCamera target={me} />
    </>
  );
}
