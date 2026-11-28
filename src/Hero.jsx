import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html, RoundedBox } from '@react-three/drei';
import { GEAR_BY_ID } from '../server/gear.js';
import { resolveCollision } from '../server/collision.js';
import { Weapon, Shield, Headgear } from './gear3d.jsx';

// Chibi Hero in the spirit of brawler games and Memoji: big expressive head, chunky body, cel shading and
// ink outlines. Look (skin, hair style + colour, tunic, boots) and earned gear come from the player's profile.
const INK = '#1d1b3a';
const HEAD_Y = 1.28;
const HEAD_R = 0.42;

// One shared 3-step gradient: flat toon light bands instead of smooth plastic shading.
const toonRamp = (() => {
  const tex = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 185, 185, 185, 255, 255, 255, 255, 255]), 3, 1);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
})();

const Toon = ({ color, ...rest }) => <meshToonMaterial color={color} gradientMap={toonRamp} {...rest} />;
const inkMaterial = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });

// Ink outline (inverted hull): a back-face copy of the parent mesh, grown by t world units. Place inside a <mesh>.
function Ink({ t = 0.03 }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const ink = ref.current;
    const geo = ink?.parent?.geometry;
    if (!geo) return;
    ink.geometry = geo;
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    ink.scale.setScalar(1 + t / Math.max(0.05, geo.boundingSphere.radius));
  });
  return <mesh ref={ref} material={inkMaterial} raycast={() => null} />;
}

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

function Hair({ style, color }) {
  const dark = useMemo(() => new THREE.Color(color).multiplyScalar(0.8).getStyle(), [color]);
  if (style === 'bald') return null;
  const cap = (
    <mesh position={[0, HEAD_Y + 0.06, -0.02]} castShadow>
      <sphereGeometry args={[HEAD_R + 0.03, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
      <Toon color={color} /><Ink />
    </mesh>
  );
  const fringe = [-0.2, -0.06, 0.08, 0.21].map((x, i) => (
    <mesh key={x} position={[x, HEAD_Y + 0.2 - (i % 2) * 0.03, 0.31]} rotation={[0.5, 0, x * 0.6]} castShadow>
      <sphereGeometry args={[0.12, 12, 10]} />
      <Toon color={color} />
    </mesh>
  ));
  if (style === 'mohawk') {
    return (
      <group>
        <mesh position={[0, HEAD_Y + 0.05, -0.02]}><sphereGeometry args={[HEAD_R + 0.01, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.42]} /><Toon color={dark} /></mesh>
        {[-0.24, -0.08, 0.08, 0.24].map((z, i) => (
          <mesh key={z} position={[0, HEAD_Y + 0.45 - Math.abs(z) * 0.4, z]} rotation={[z * -1.2, 0, 0]} castShadow>
            <coneGeometry args={[0.09, 0.32 - i * 0.02, 8]} /><Toon color={color} /><Ink t={0.022} />
          </mesh>
        ))}
      </group>
    );
  }
  return (
    <group>
      {cap}
      {fringe}
      {style === 'long' && (
        <mesh position={[0, HEAD_Y - 0.28, -0.18]} castShadow>
          <capsuleGeometry args={[0.3, 0.38, 6, 16]} />
          <Toon color={color} /><Ink />
        </mesh>
      )}
      {style === 'bun' && (
        <group>
          <mesh position={[0, HEAD_Y + 0.48, -0.12]} castShadow><sphereGeometry args={[0.16, 16, 14]} /><Toon color={color} /><Ink /></mesh>
          <mesh position={[0, HEAD_Y + 0.38, -0.1]} rotation={[Math.PI / 2.4, 0, 0]}><torusGeometry args={[0.1, 0.03, 8, 16]} /><Toon color={dark} /></mesh>
        </group>
      )}
    </group>
  );
}

function Face({ hair }) {
  const brow = useMemo(() => new THREE.Color(hair || '#5c4033').multiplyScalar(0.7).getStyle(), [hair]);
  return (
    <group position={[0, HEAD_Y, 0]}>
      {[-0.15, 0.15].map((x) => (
        <group key={x} position={[x, 0.02, HEAD_R - 0.04]}>
          <mesh scale={[1, 1.2, 0.5]}><sphereGeometry args={[0.095, 16, 14]} /><meshBasicMaterial color="#ffffff" /><Ink t={0.012} /></mesh>
          <mesh position={[0.01, -0.015, 0.04]} scale={[1, 1.15, 0.5]}><sphereGeometry args={[0.062, 14, 12]} /><meshBasicMaterial color="#3b2a24" /></mesh>
          <mesh position={[0.035, 0.03, 0.07]}><sphereGeometry args={[0.022, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[0, 0.17, 0.02]} rotation={[0, 0, x > 0 ? -0.18 : 0.18]}>
            <capsuleGeometry args={[0.022, 0.1, 4, 8]} />
            <meshBasicMaterial color={brow} />
          </mesh>
        </group>
      ))}
      {[-0.25, 0.25].map((x) => (
        <mesh key={x} position={[x, -0.13, HEAD_R - 0.1]} scale={[1, 0.6, 0.3]}>
          <sphereGeometry args={[0.07, 10, 8]} /><meshBasicMaterial color="#ff7a7a" transparent opacity={0.45} />
        </mesh>
      ))}
      <mesh position={[0, -0.17, HEAD_R - 0.06]} rotation={[0, 0, Math.PI]}>
        <torusGeometry args={[0.07, 0.018, 8, 16, Math.PI]} /><meshBasicMaterial color="#7a2e3a" />
      </mesh>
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
          <group key={x} ref={legRef} position={[x, 0.32, 0]}>
            <mesh position={[0, -0.06, 0]} castShadow><capsuleGeometry args={[0.08, 0.1, 4, 10]} /><Toon color={tunic} /></mesh>
            <RoundedBox args={[0.2, 0.18, 0.28]} radius={0.07} position={[0, -0.22, 0.03]} castShadow>
              <Toon color={boots} /><Ink />
            </RoundedBox>
          </group>
        ))}

        {/* round torso */}
        <mesh position={[0, 0.6, 0]} castShadow>
          <capsuleGeometry args={[0.3, 0.2, 8, 20]} />
          <Toon color={tunic} /><Ink />
        </mesh>
        <mesh position={[0, 0.46, 0]} castShadow>
          <cylinderGeometry args={[0.305, 0.305, 0.08, 20]} />
          <Toon color="#5c4033" />
        </mesh>
        <RoundedBox args={[0.12, 0.1, 0.05]} radius={0.02} position={[0, 0.46, 0.3]}>
          <meshStandardMaterial color="#ffd166" metalness={0.4} roughness={0.3} />
        </RoundedBox>

        {cape && (
          <mesh ref={capeRef} position={[0, 0.62, -0.3]} rotation={[0.2, 0, 0]} castShadow>
            <boxGeometry args={[0.5, 0.62, 0.05]} />
            <Toon color={cape.color} emissive={cape.glow ? cape.color : '#000'} emissiveIntensity={0.3} /><Ink t={0.022} />
          </mesh>
        )}

        {/* arms with round mitten hands, gear in the hands */}
        <group ref={leftArm} position={[-0.36, 0.78, 0]}>
          <mesh position={[0, -0.12, 0]} castShadow><capsuleGeometry args={[0.085, 0.14, 4, 10]} /><Toon color={tunic} /><Ink t={0.022} /></mesh>
          <mesh position={[0, -0.28, 0.02]} castShadow><sphereGeometry args={[0.1, 14, 12]} /><Toon color={skin} /><Ink t={0.022} /></mesh>
          <group scale={1.35}><Shield item={GEAR_BY_ID[hero.shield]} /></group>
        </group>
        <group ref={rightArm} position={[0.36, 0.78, 0]}>
          <mesh position={[0, -0.12, 0]} castShadow><capsuleGeometry args={[0.085, 0.14, 4, 10]} /><Toon color={tunic} /><Ink t={0.022} /></mesh>
          <mesh position={[0, -0.28, 0.02]} castShadow><sphereGeometry args={[0.1, 14, 12]} /><Toon color={skin} /><Ink t={0.022} /></mesh>
          <group scale={1.4} rotation={[-0.9, 0, 0]} position={[0, 0.05, 0.08]}><Weapon item={GEAR_BY_ID[hero.weapon]} /></group>
        </group>

        {/* big expressive head */}
        <group ref={head}>
          <mesh position={[0, HEAD_Y, 0]} castShadow>
            <sphereGeometry args={[HEAD_R, 28, 24]} />
            <Toon color={skin} /><Ink />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * (HEAD_R - 0.02), HEAD_Y - 0.02, 0]} castShadow>
              <sphereGeometry args={[0.08, 10, 10]} /><Toon color={skin} />
            </mesh>
          ))}
          <Face hair={hero.hair} />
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
