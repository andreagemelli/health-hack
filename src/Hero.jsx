import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html, RoundedBox } from '@react-three/drei';
import { GEAR_BY_ID } from '../server/gear.js';
import { resolveCollision } from '../server/collision.js';
import { Weapon, Shield, Headgear } from './gear3d.jsx';

// Chibi Hero in the spirit of brawler games and Memoji: big expressive head, chunky body, cel shading and
// ink outlines. Look (skin, hair style + colour, tunic, boots) and earned gear come from the player's profile.
const HEAD_Y = 1.28;
const HEAD_R = 0.42;

// Soft "personal avatar" shading: smooth, slightly glossy skin and hair, no outlines.
const Toon = ({ color, ...rest }) => <meshStandardMaterial color={color} roughness={0.55} {...rest} />;
const Skin = ({ color }) => <meshPhysicalMaterial color={color} roughness={0.5} sheen={0.6} sheenColor="#ffb4a8" clearcoat={0.08} />;
const HairMat = ({ color }) => <meshPhysicalMaterial color={color} roughness={0.38} clearcoat={0.35} clearcoatRoughness={0.4} />;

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

// Sculpted, chunky hair shapes in a brawler-game style: a big swept pompadour, a heavy mane, a bun, a tall crest.
function Hair({ style, color }) {
  const dark = useMemo(() => new THREE.Color(color).multiplyScalar(0.78).getStyle(), [color]);
  if (style === 'bald') return null;
  // the back and sides: sits behind the face, never over the brows
  const shell = (
    <mesh position={[0, HEAD_Y + 0.03, -0.06]} rotation={[-0.55, 0, 0]} castShadow>
      <sphereGeometry args={[HEAD_R + 0.035, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
      <HairMat color={style === 'mohawk' ? dark : color} />
    </mesh>
  );
  if (style === 'mohawk') {
    return (
      <group>
        {shell}
        <mesh position={[0, HEAD_Y + 0.42, -0.02]} rotation={[-0.35, 0, 0]} scale={[0.5, 1, 1.5]} castShadow>
          <sphereGeometry args={[0.22, 24, 18]} /><HairMat color={color} />
        </mesh>
        <mesh position={[0, HEAD_Y + 0.36, 0.26]} rotation={[0.7, 0, 0]} scale={[0.45, 0.6, 1]} castShadow>
          <sphereGeometry args={[0.18, 20, 14]} /><HairMat color={color} />
        </mesh>
      </group>
    );
  }
  if (style === 'bun') {
    return (
      <group>
        {shell}
        <mesh position={[0, HEAD_Y + 0.33, 0.12]} rotation={[0.25, 0, 0]} scale={[1.15, 0.4, 0.9]} castShadow>
          <sphereGeometry args={[0.36, 28, 18]} /><HairMat color={color} />
        </mesh>
        <mesh position={[0, HEAD_Y + 0.56, -0.12]} castShadow><sphereGeometry args={[0.19, 24, 18]} /><HairMat color={color} /></mesh>
        <mesh position={[0, HEAD_Y + 0.43, -0.08]} rotation={[Math.PI / 2.3, 0, 0]}><torusGeometry args={[0.12, 0.035, 10, 20]} /><HairMat color={dark} /></mesh>
      </group>
    );
  }
  // short and long share a big swept pompadour over the forehead
  return (
    <group>
      {shell}
      <mesh position={[0.02, HEAD_Y + 0.27, 0.06]} rotation={[0.2, 0, -0.08]} scale={[1.12, 0.55, 1.05]} castShadow>
        <sphereGeometry args={[0.36, 32, 22]} /><HairMat color={color} />
      </mesh>
      {/* the quiff: swept up and forward over the forehead */}
      <mesh position={[0.06, HEAD_Y + 0.46, 0.24]} rotation={[-0.55, 0, -0.18]} scale={[0.95, 0.62, 0.9]} castShadow>
        <sphereGeometry args={[0.26, 28, 20]} /><HairMat color={color} />
      </mesh>
      <mesh position={[0.16, HEAD_Y + 0.36, 0.38]} rotation={[0.6, 0, -0.5]} scale={[0.7, 0.45, 0.75]} castShadow>
        <sphereGeometry args={[0.18, 22, 16]} /><HairMat color={color} />
      </mesh>
      {[-1, 1].map((sx) => (
        <mesh key={sx} position={[sx * (HEAD_R - 0.02), HEAD_Y + 0.04, -0.02]} scale={[0.35, 0.95, 0.7]} castShadow>
          <sphereGeometry args={[0.2, 16, 14]} /><HairMat color={color} />
        </mesh>
      ))}
      {style === 'long' && (
        <mesh position={[0, HEAD_Y - 0.22, -0.2]} scale={[1.15, 1.1, 0.75]} castShadow>
          <capsuleGeometry args={[0.3, 0.35, 8, 20]} /><HairMat color={color} />
        </mesh>
      )}
    </group>
  );
}

function Face({ hero }) {
  const hair = hero.hair || '#5c4033';
  const brow = useMemo(() => new THREE.Color(hero.hairStyle === 'bald' ? '#3b2a24' : hair).multiplyScalar(0.6).getStyle(), [hair, hero.hairStyle]);
  const skinDark = useMemo(() => new THREE.Color(hero.skin || '#ffe0c7').multiplyScalar(0.85).getStyle(), [hero.skin]);
  const z = HEAD_R;
  return (
    <group position={[0, HEAD_Y, 0]}>
      {[-0.15, 0.15].map((x) => (
        <group key={x} position={[x, 0.02, z - 0.07]}>
          <mesh scale={[0.9, 1.2, 0.55]}><sphereGeometry args={[0.1, 22, 18]} /><meshStandardMaterial color="#ffffff" roughness={0.3} /></mesh>
          <mesh position={[-Math.sign(x) * 0.008, -0.005, 0.05]} scale={[1, 1.15, 0.35]}><sphereGeometry args={[0.05, 18, 14]} /><meshStandardMaterial color={hero.eyes || '#5b3a29'} roughness={0.35} /></mesh>
          <mesh position={[-Math.sign(x) * 0.008, -0.005, 0.067]} scale={[1, 1.15, 0.3]}><sphereGeometry args={[0.03, 14, 12]} /><meshBasicMaterial color="#120c10" /></mesh>
          <mesh position={[0.02, 0.025, 0.08]}><sphereGeometry args={[0.014, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
          {/* thick, slightly angled brow: confident, not cute */}
          <mesh position={[Math.sign(x) * 0.01, 0.135, 0.05]} rotation={[0.2, 0, Math.PI / 2 + Math.sign(x) * 0.28]} scale={[1, 1, 0.7]}>
            <capsuleGeometry args={[0.032, 0.12, 6, 10]} /><meshStandardMaterial color={brow} roughness={0.6} />
          </mesh>
        </group>
      ))}
      {/* nose */}
      <mesh position={[0, -0.09, z + 0.01]} scale={[1, 0.85, 0.9]}><sphereGeometry args={[0.06, 16, 12]} /><Skin color={skinDark} /></mesh>
      {/* confident grin, a little lopsided */}
      <group position={[0.02, -0.19, z - 0.05]} rotation={[-0.3, 0, 0.12]}>
        <mesh scale={[1.3, 0.62, 0.35]} rotation={[0, 0, Math.PI]}><sphereGeometry args={[0.09, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#4a1822" roughness={0.6} /></mesh>
        <mesh position={[0, -0.004, 0.022]} scale={[1.15, 0.25, 0.3]}><sphereGeometry args={[0.09, 18, 8]} /><meshStandardMaterial color="#ffffff" roughness={0.3} /></mesh>
      </group>
      {hero.beard === 'stubble' && (
        <mesh position={[0, -0.24, 0.12]} scale={[1.05, 0.62, 0.8]}>
          <sphereGeometry args={[0.3, 24, 16]} /><meshStandardMaterial color={hair} transparent opacity={0.22} roughness={0.9} depthWrite={false} />
        </mesh>
      )}
      {hero.beard === 'beard' && (
        <group>
          <mesh position={[0, -0.33, 0.1]} scale={[1.05, 0.62, 0.85]} castShadow>
            <sphereGeometry args={[0.3, 28, 18]} /><HairMat color={hair} />
          </mesh>
          {[-1, 1].map((sx) => (
            <mesh key={sx} position={[sx * 0.33, -0.12, 0.05]} scale={[0.4, 1, 0.6]}><sphereGeometry args={[0.16, 14, 12]} /><HairMat color={hair} /></mesh>
          ))}
          <mesh position={[0, -0.135, z + 0.01]} scale={[1.9, 0.42, 0.55]}><sphereGeometry args={[0.07, 16, 10]} /><HairMat color={hair} /></mesh>
        </group>
      )}
      {(hero.glasses === 'round' || hero.glasses === 'square') && (
        <group position={[0, 0.02, z + 0.02]}>
          {[-0.15, 0.15].map((x) => (
            <mesh key={x} position={[x, 0, 0]} rotation={hero.glasses === 'square' ? [0, 0, Math.PI / 4] : [0, 0, 0]}>
              <torusGeometry args={[0.13, 0.022, 10, hero.glasses === 'square' ? 4 : 28]} /><meshStandardMaterial color="#2a2438" roughness={0.35} metalness={0.2} />
            </mesh>
          ))}
          <mesh><boxGeometry args={[0.08, 0.025, 0.02]} /><meshStandardMaterial color="#2a2438" /></mesh>
        </group>
      )}
    </group>
  );
}

export function Hero({ hero, me, preview, myPosRef, localControl }) {
  const ref = useRef();
  const body = useRef();
  const leftLeg = useRef();
  const rightLeg = useRef();
  const leftArm = useRef();
  const rightArm = useRef();
  const capeRef = useRef();
  const dustRefs = useRef([]);
  const vel = useRef({ x: 0, z: 0 });
  const jump = useRef({ y: 0, vy: 0, count: 0, squash: 0, prevSpace: false, flip: 0 });
  const dash = useRef({ timer: 0, cd: 0, prevE: false });
  const sendAccum = useRef(0);
  const lastSent = useRef({ x: hero.x, z: hero.z });
  const stridePhase = useRef(0);
  const head = useRef();
  const cape = GEAR_BY_ID[hero.cape];
  const skin = hero.skin || '#ffe0c7';
  const boots = hero.boots || '#4a3728';
  const tunic = hero.color || '#6fa8dc';
  const { gains, hop } = useGains(hero);

  useFrame(({ clock }, rawDt) => {
    if (!ref.current) return;
    const dt = Math.min(rawDt, 0.05);
    const t = clock.getElapsedTime();
    let vx = 0;
    let vz = 0;
    let sprinting = false;

    if (me && localControl && !preview) {
      const keys = localControl.keysRef.current;
      const yaw = localControl.yawRef.current || 0;
      let fwd = 0;
      let right = 0;
      if (keys.has('w') || keys.has('arrowup')) fwd += 1;
      if (keys.has('s') || keys.has('arrowdown')) fwd -= 1;
      if (keys.has('a') || keys.has('arrowleft')) right -= 1;
      if (keys.has('d') || keys.has('arrowright')) right += 1;
      sprinting = keys.has('shift');
      const maxSpeed = sprinting ? 8.2 : 5.2;

      let targetVx = 0;
      let targetVz = 0;
      if (fwd !== 0 || right !== 0) {
        if (localControl.clickTargetRef) localControl.clickTargetRef.current = null;
        const mag = Math.hypot(fwd, right);
        const nf = fwd / mag;
        const nr = right / mag;
        targetVx = (-Math.sin(yaw) * nf + Math.cos(yaw) * nr) * maxSpeed;
        targetVz = (-Math.cos(yaw) * nf - Math.sin(yaw) * nr) * maxSpeed;
      } else if (localControl.clickTargetRef?.current) {
        const ct = localControl.clickTargetRef.current;
        const cdx = ct.x - ref.current.position.x;
        const cdz = ct.z - ref.current.position.z;
        const cd = Math.hypot(cdx, cdz);
        if (cd < 0.25) {
          localControl.clickTargetRef.current = null;
        } else {
          const sp = Math.min(maxSpeed, cd * 4.5);
          targetVx = (cdx / cd) * sp;
          targetVz = (cdz / cd) * sp;
        }
      }

      // Quick Dash (E key) with 1.5s cooldown
      const eDown = keys.has('e');
      dash.current.cd = Math.max(0, dash.current.cd - dt);
      dash.current.timer = Math.max(0, dash.current.timer - dt);
      if (eDown && !dash.current.prevE && dash.current.cd <= 0) {
        dash.current.timer = 0.18;
        dash.current.cd = 1.5;
        jump.current.squash = -0.15;
      }
      dash.current.prevE = eDown;
      const dashMult = dash.current.timer > 0 ? 2.1 : 1;

      // Smooth acceleration / deceleration inertia
      const accel = 1 - Math.exp(-16 * dt);
      vel.current.x += (targetVx * dashMult - vel.current.x) * accel;
      vel.current.z += (targetVz * dashMult - vel.current.z) * accel;
      vx = vel.current.x;
      vz = vel.current.z;

      const next = resolveCollision(ref.current.position.x + vx * dt, ref.current.position.z + vz * dt);
      ref.current.position.x = next.x;
      ref.current.position.z = next.z;

      // Spacebar jump + mid-air double-jump with flip & squash/stretch
      const spaceDown = keys.has(' ');
      if (spaceDown && !jump.current.prevSpace && jump.current.count < 2) {
        jump.current.vy = jump.current.count === 0 ? 6.4 : 5.8;
        jump.current.count += 1;
        jump.current.squash = -0.18;
        if (jump.current.count === 2) jump.current.flip = Math.PI * 2;
      }
      jump.current.prevSpace = spaceDown;
      if (jump.current.y > 0 || jump.current.vy > 0) {
        jump.current.vy -= 18 * dt;
        jump.current.y += jump.current.vy * dt;
        if (jump.current.y <= 0) {
          jump.current.y = 0;
          jump.current.vy = 0;
          jump.current.count = 0;
          jump.current.flip = 0;
          jump.current.squash = 0.22;
        }
      }
      if (jump.current.flip > 0) {
        jump.current.flip = Math.max(0, jump.current.flip - dt * 14);
      }
      jump.current.squash *= Math.exp(-14 * dt);

      // Stream smooth target to server at ~16 Hz
      sendAccum.current += dt;
      if (sendAccum.current >= 0.06) {
        sendAccum.current = 0;
        const moved = Math.hypot(next.x - lastSent.current.x, next.z - lastSent.current.z);
        if (moved > 0.04) {
          lastSent.current = { x: next.x, z: next.z };
          localControl.onSendMove(next);
        }
      }
    } else {
      const dx = hero.x - ref.current.position.x;
      const dz = hero.z - ref.current.position.z;
      const alpha = 1 - Math.exp(-14 * dt);
      const stepX = dx * alpha;
      const stepZ = dz * alpha;
      ref.current.position.x += stepX;
      ref.current.position.z += stepZ;
      vx = dt > 0 ? stepX / dt : 0;
      vz = dt > 0 ? stepZ / dt : 0;
    }

    if (me && myPosRef) {
      myPosRef.current.x = ref.current.position.x;
      myPosRef.current.z = ref.current.position.z;
    }

    hop.current = Math.max(0, hop.current - dt * 2);
    const speed = Math.hypot(vx, vz);
    const moving = speed > 0.25;
    const speedRatio = Math.min(1.5, speed / 5.2);

    // Smooth shortest-arc yaw rotation
    if (moving) {
      const targetYaw = Math.atan2(vx, vz);
      const diff = ((targetYaw - ref.current.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      ref.current.rotation.y += diff * (1 - Math.exp(-14 * dt));
      stridePhase.current += dt * (8 + speedRatio * 5.5);
    }

    // Procedural body bounce, forward lean, and squash/stretch
    if (body.current) {
      const walkBob = moving && jump.current.y <= 0.01
        ? Math.abs(Math.sin(stridePhase.current)) * (0.09 + speedRatio * 0.04)
        : Math.sin(t * 2.5) * 0.025;
      body.current.position.y = Math.sin(hop.current * Math.PI) * 0.6 + jump.current.y + walkBob;
      const targetLean = moving ? speedRatio * 0.14 : 0;
      body.current.rotation.x = (body.current.rotation.x - jump.current.flip) + (targetLean - (body.current.rotation.x - jump.current.flip)) * (1 - Math.exp(-12 * dt)) + jump.current.flip;
      const sq = jump.current.squash;
      body.current.scale.set(1 + sq, 1 - sq, 1 + sq);
    }

    // Articulated leg & arm swing
    const swingAmp = moving ? Math.min(0.85, 0.45 + speedRatio * 0.25) : 0;
    const swing = moving ? Math.sin(stridePhase.current) * swingAmp : 0;
    const limbLerp = 1 - Math.exp(-16 * dt);
    if (leftLeg.current) leftLeg.current.rotation.x += (swing - leftLeg.current.rotation.x) * limbLerp;
    if (rightLeg.current) rightLeg.current.rotation.x += (-swing - rightLeg.current.rotation.x) * limbLerp;
    if (leftArm.current) leftArm.current.rotation.x += (-swing * 0.75 - leftArm.current.rotation.x) * limbLerp;
    if (rightArm.current) rightArm.current.rotation.x += (swing * 0.75 - rightArm.current.rotation.x) * limbLerp;

    // Dynamic cape flutter
    if (capeRef.current) {
      const flutter = 0.18 + speedRatio * 0.42 + Math.sin(t * (moving ? 14 : 3.5)) * (moving ? 0.12 : 0.04);
      capeRef.current.rotation.x += (flutter - capeRef.current.rotation.x) * (1 - Math.exp(-10 * dt));
    }

    // Footstep dust puffs when running / sprinting
    dustRefs.current.forEach((m, i) => {
      if (!m) return;
      if (moving && jump.current.y <= 0.05 && speed > 2.2) {
        const phase = (t * (sprinting ? 4.2 : 2.8) + i * 0.33) % 1;
        m.visible = true;
        m.position.set(Math.sin(i * 2.1) * 0.14, 0.08 + phase * 0.28, -0.25 - phase * 0.55);
        const s = (1 - phase) * (sprinting ? 0.22 : 0.15);
        m.scale.set(s, s, s);
        m.material.opacity = (1 - phase) * 0.45;
      } else {
        m.visible = false;
      }
    });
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
        {/* stubby legs and chunky boots */}
        {[[leftLeg, -0.14], [rightLeg, 0.14]].map(([legRef, x]) => (
          <group key={x} ref={legRef} position={[x * 1.15, 0.32, 0]}>
            <mesh position={[0, -0.05, 0]} castShadow><capsuleGeometry args={[0.1, 0.08, 6, 12]} /><Toon color={tunic} /></mesh>
            <RoundedBox args={[0.24, 0.2, 0.34]} radius={0.08} position={[0, -0.22, 0.04]} castShadow>
              <Toon color={boots} />
            </RoundedBox>
          </group>
        ))}

        {/* round torso */}
        <mesh position={[0, 0.62, 0]} scale={[1.18, 1, 0.9]} castShadow>
          <capsuleGeometry args={[0.31, 0.22, 10, 24]} />
          <Toon color={tunic} />
        </mesh>
        <mesh position={[0, 0.46, 0]} castShadow>
          <cylinderGeometry args={[0.36, 0.36, 0.09, 24]} />
          <Toon color="#5c4033" />
        </mesh>
        <RoundedBox args={[0.14, 0.11, 0.05]} radius={0.02} position={[0, 0.46, 0.3]}>
          <meshStandardMaterial color="#ffd166" metalness={0.4} roughness={0.3} />
        </RoundedBox>

        {cape && (
          <mesh ref={capeRef} position={[0, 0.62, -0.3]} rotation={[0.2, 0, 0]} castShadow>
            <boxGeometry args={[0.5, 0.62, 0.05]} />
            <Toon color={cape.color} emissive={cape.glow ? cape.color : '#000'} emissiveIntensity={0.3} />
          </mesh>
        )}

        {/* arms with round mitten hands, gear in the hands */}
        <group ref={leftArm} position={[-0.43, 0.82, 0]}>
          <mesh position={[0, -0.04, 0]} castShadow><sphereGeometry args={[0.13, 18, 14]} /><Toon color={tunic} /></mesh>
          <mesh position={[0, -0.17, 0]} castShadow><capsuleGeometry args={[0.085, 0.12, 6, 12]} /><Skin color={skin} /></mesh>
          <mesh position={[0, -0.32, 0.02]} scale={[1, 0.95, 1.05]} castShadow><sphereGeometry args={[0.14, 20, 16]} /><Skin color={skin} /></mesh>
          <group scale={1.35}><Shield item={GEAR_BY_ID[hero.shield]} /></group>
        </group>
        <group ref={rightArm} position={[0.43, 0.82, 0]}>
          <mesh position={[0, -0.04, 0]} castShadow><sphereGeometry args={[0.13, 18, 14]} /><Toon color={tunic} /></mesh>
          <mesh position={[0, -0.17, 0]} castShadow><capsuleGeometry args={[0.085, 0.12, 6, 12]} /><Skin color={skin} /></mesh>
          <mesh position={[0, -0.32, 0.02]} scale={[1, 0.95, 1.05]} castShadow><sphereGeometry args={[0.14, 20, 16]} /><Skin color={skin} /></mesh>
          <group scale={1.4} rotation={[-0.9, 0, 0]} position={[0, 0.05, 0.08]}><Weapon item={GEAR_BY_ID[hero.weapon]} /></group>
        </group>

        {/* big expressive head */}
        <group ref={head}>
          <mesh position={[0, HEAD_Y, 0]} castShadow>
            <sphereGeometry args={[HEAD_R, 40, 32]} />
            <Skin color={skin} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * (HEAD_R - 0.02), HEAD_Y - 0.02, 0]} castShadow>
              <sphereGeometry args={[0.09, 14, 12]} /><Skin color={skin} />
            </mesh>
          ))}
          <Face hero={hero} />
          <Hair style={hero.hairStyle || 'short'} color={hero.hair || '#5c4033'} />
          {/* gear3d headgear was made for a 0.27 head at y 1.18: scale it onto this head */}
          <group position={[0, HEAD_Y - 1.18 * (HEAD_R / 0.27), 0]} scale={HEAD_R / 0.27}>
            <Headgear item={GEAR_BY_ID[hero.head]} />
          </group>
        </group>
      </group>
      {/* Footstep dust puffs */}
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(el) => { dustRefs.current[i] = el; }} visible={false}>
          <sphereGeometry args={[0.5, 8, 8]} />
          <meshBasicMaterial color="#f8fafc" transparent opacity={0.4} />
        </mesh>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <circleGeometry args={[0.5, 24]} />
        <meshBasicMaterial color="#000" transparent opacity={0.16} />
      </mesh>
      {!preview && hero.meditating && <Html zIndexRange={[5, 0]} position={[0, 2.75, 0]} center className="label calm">Meditating</Html>}
      {!preview && <Html zIndexRange={[5, 0]} position={[0, 2.3, 0]} center className={`label${me ? ' me' : ''}${hero.synthetic ? ' synthetic' : ''}`}>
        {hero.level > 1 ? `Lv ${hero.level} · ` : ''}{hero.name}{hero.linked ? ` · ${hero.steps.toLocaleString()} steps` : ''}
      </Html>}
      {gains.map((g) => (
        <Html key={g.id} position={[0, 2.85, 0]} center className={`gain ${g.kind}`}>{g.text}</Html>
      ))}
    </group>
  );
}
