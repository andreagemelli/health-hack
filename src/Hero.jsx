import { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { GEAR_BY_ID } from '../server/gear.js';
import { Weapon, Shield, Headgear } from './gear3d.jsx';

// Floating "+N steps" / "+1 water" bubbles and a little hop whenever the Hero's real-life numbers rise.
function useGains(hero) {
  const prev = useRef({ steps: hero.steps, mana: hero.mana });
  const [gains, setGains] = useState([]);
  const hop = useRef(0);
  useEffect(() => {
    const add = [];
    if (hero.steps > prev.current.steps) add.push({ id: Math.random(), text: `+${hero.steps - prev.current.steps} steps`, kind: 'steps' });
    if (hero.mana > prev.current.mana) add.push({ id: Math.random(), text: '+1 water, Mana up', kind: 'mana' });
    prev.current = { steps: hero.steps, mana: hero.mana };
    if (!add.length) return;
    hop.current = 1;
    setGains((g) => [...g, ...add]);
    const ids = add.map((a) => a.id);
    setTimeout(() => setGains((g) => g.filter((x) => !ids.includes(x.id))), 2000);
  }, [hero.steps, hero.mana]);
  return { gains, hop };
}

export function Hero({ hero, me, preview, myPosRef }) {
  const ref = useRef();
  const body = useRef();
  const leftLeg = useRef();
  const rightLeg = useRef();
  const leftArm = useRef();
  const rightArm = useRef();
  const cape = GEAR_BY_ID[hero.cape];
  const { gains, hop } = useGains(hero);
  useFrame(({ clock }, dt) => {
    if (!ref.current) return;
    const dx = hero.x - ref.current.position.x;
    const dz = hero.z - ref.current.position.z;
    const alpha = 1 - Math.exp(-12 * dt);
    ref.current.position.x += dx * alpha;
    ref.current.position.z += dz * alpha;
    if (me && myPosRef) {
      myPosRef.current.x = ref.current.position.x;
      myPosRef.current.z = ref.current.position.z;
    }
    hop.current = Math.max(0, hop.current - dt * 2);
    const moving = Math.hypot(dx, dz) > 0.02;
    const t = clock.getElapsedTime();
    if (body.current) {
      const walkOrIdle = moving ? Math.abs(Math.sin(t * 10)) * 0.1 : Math.sin(t * 2.5) * 0.03;
      body.current.position.y = Math.sin(hop.current * Math.PI) * 0.6 + walkOrIdle;
    }
    const swing = moving ? Math.sin(t * 10) * 0.55 : 0;
    if (leftLeg.current) leftLeg.current.rotation.x = swing;
    if (rightLeg.current) rightLeg.current.rotation.x = -swing;
    if (leftArm.current) leftArm.current.rotation.x = -swing * 0.7;
    if (rightArm.current) rightArm.current.rotation.x = swing * 0.7;
    if (moving) {
      ref.current.rotation.y = Math.atan2(dx, dz);
    }
  });
  return (
    <group ref={ref} position={[hero.x, 0, hero.z]}>
      {hero.meditating && (
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.55, 0.85, 32]} />
          <meshBasicMaterial color="#a29cff" transparent opacity={0.8} />
        </mesh>
      )}
      {hero.mana > 0 && (
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.5, 0.5 + Math.min(0.5, hero.mana * 0.06), 32]} />
          <meshBasicMaterial color="#6fc3ff" transparent opacity={0.7} />
        </mesh>
      )}
      <group ref={body}>
        {/* Boots / Legs */}
        <group ref={leftLeg} position={[-0.14, 0.28, 0]}>
          <mesh position={[0, -0.14, 0.03]} castShadow>
            <boxGeometry args={[0.16, 0.26, 0.22]} />
            <meshStandardMaterial color={hero.boots || '#4a3728'} roughness={0.8} />
          </mesh>
        </group>
        <group ref={rightLeg} position={[0.14, 0.28, 0]}>
          <mesh position={[0, -0.14, 0.03]} castShadow>
            <boxGeometry args={[0.16, 0.26, 0.22]} />
            <meshStandardMaterial color={hero.boots || '#4a3728'} roughness={0.8} />
          </mesh>
        </group>

        {/* Tunic / Torso */}
        <mesh position={[0, 0.62, 0]} castShadow>
          <cylinderGeometry args={[0.26, 0.34, 0.62, 12]} />
          <meshStandardMaterial color={hero.color} roughness={0.65} />
        </mesh>
        {/* Belt + Buckle */}
        <mesh position={[0, 0.46, 0]} castShadow>
          <cylinderGeometry args={[0.32, 0.33, 0.1, 12]} />
          <meshStandardMaterial color="#5c4033" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.46, 0.32]}>
          <boxGeometry args={[0.12, 0.1, 0.04]} />
          <meshStandardMaterial color="#ffd166" metalness={0.4} roughness={0.3} />
        </mesh>

        {/* Cape */}
        {cape && (
          <mesh position={[0, 0.6, -0.28]} rotation={[0.18, 0, 0]} castShadow>
            <boxGeometry args={[0.46, 0.58, 0.06]} />
            <meshStandardMaterial color={cape.color} roughness={0.8} emissive={cape.glow ? cape.color : '#000'} emissiveIntensity={0.35} />
          </mesh>
        )}

        {/* Left Arm + Shield */}
        <group ref={leftArm} position={[-0.36, 0.78, 0]}>
          <mesh position={[0, -0.16, 0]} castShadow>
            <capsuleGeometry args={[0.08, 0.22, 4, 8]} />
            <meshStandardMaterial color={hero.color} roughness={0.65} />
          </mesh>
          <Shield item={GEAR_BY_ID[hero.shield]} />
        </group>

        {/* Right Arm + Sword */}
        <group ref={rightArm} position={[0.36, 0.78, 0]}>
          <mesh position={[0, -0.16, 0]} castShadow>
            <capsuleGeometry args={[0.08, 0.22, 4, 8]} />
            <meshStandardMaterial color={hero.color} roughness={0.65} />
          </mesh>
          <Weapon item={GEAR_BY_ID[hero.weapon]} />
        </group>

        {/* Head */}
        <mesh position={[0, 1.18, 0]} castShadow>
          <sphereGeometry args={[0.27, 16, 16]} />
          <meshStandardMaterial color={hero.skin || '#ffe0c7'} roughness={0.6} />
        </mesh>
        {/* Hair: style and colour come from the player's look */}
        {hero.hairStyle !== 'bald' && (
          <mesh position={[0, 1.28, -0.03]} castShadow>
            <sphereGeometry args={[0.28, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshStandardMaterial color={hero.hair || '#5c4033'} roughness={0.75} />
          </mesh>
        )}
        {hero.hairStyle === 'long' && (
          <mesh position={[0, 1.02, -0.17]} castShadow>
            <boxGeometry args={[0.5, 0.46, 0.14]} />
            <meshStandardMaterial color={hero.hair || '#5c4033'} roughness={0.75} />
          </mesh>
        )}
        {hero.hairStyle === 'bun' && (
          <mesh position={[0, 1.52, -0.12]} castShadow>
            <sphereGeometry args={[0.12, 12, 12]} />
            <meshStandardMaterial color={hero.hair || '#5c4033'} roughness={0.75} />
          </mesh>
        )}
        {hero.hairStyle === 'mohawk' && (
          <mesh position={[0, 1.5, 0]} castShadow>
            <boxGeometry args={[0.08, 0.16, 0.42]} />
            <meshStandardMaterial color={hero.hair || '#5c4033'} roughness={0.75} />
          </mesh>
        )}
        <Headgear item={GEAR_BY_ID[hero.head]} />
        {/* Eyes */}
        {[-0.09, 0.09].map((ex) => (
          <group key={ex} position={[ex, 1.2, 0.23]}>
            <mesh>
              <sphereGeometry args={[0.045, 8, 8]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            <mesh position={[0, 0, 0.025]}>
              <sphereGeometry args={[0.026, 8, 8]} />
              <meshBasicMaterial color="#23324a" />
            </mesh>
          </group>
        ))}
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <circleGeometry args={[0.45, 24]} />
        <meshBasicMaterial color="#000" transparent opacity={0.16} />
      </mesh>
      {!preview && hero.meditating && <Html zIndexRange={[5, 0]} position={[0, 2.5, 0]} center className="label calm">Meditating</Html>}
      {!preview && <Html zIndexRange={[5, 0]} position={[0, 2.05, 0]} center className={`label${me ? ' me' : ''}${hero.synthetic ? ' synthetic' : ''}`}>
        {hero.level > 1 ? `Lv ${hero.level} · ` : ''}{hero.name}{hero.linked ? ` · ${hero.steps.toLocaleString()} steps` : ''}
      </Html>}
      {gains.map((g) => (
        <Html key={g.id} zIndexRange={[5, 0]} position={[0, 2.6, 0]} center className={`gain ${g.kind}`}>{g.text}</Html>
      ))}
    </group>
  );
}
