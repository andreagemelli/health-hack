import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { resolveCollision, getGroundHeight } from '../server/collision.js';
import { deriveHeroStats } from '../server/stats.js';
import { KayKitBody } from './KayKitBody.jsx';
import { cheerBus, fxBus, sfx } from './fx.js';
import { moveIntent } from './touch.js';
import { CloudSun, Fire, Moon, Sun } from '@phosphor-icons/react';

// A Hero, in town and in dungeons alike: movement, jumps, dust and labels here; the body is a rigged KayKit character (KayKitBody.jsx)
// chosen in the player's look, holding the gear they earned. The coloured ring at its feet is the player's colour.

// Floating "+N steps" / "+1 water" bubbles and a little hop whenever the Hero's real-life numbers rise.
const GAIN_LABEL = { xp: 'XP', mana: 'Mana', ecus: 'Écus', cooking: 'Cooking', strength: 'STR', dexterity: 'DEX', constitution: 'CON', wisdom: 'WIS', intelligence: 'INT', charisma: 'CHA' };
const bubble = (setGains, add) => {
  setGains((g) => [...g, ...add]);
  const ids = add.map((a) => a.id);
  setTimeout(() => setGains((g) => g.filter((x) => !ids.includes(x.id))), 2200);
};

function useGains(hero, cheerId) {
  const prev = useRef({ steps: hero.steps, mana: hero.mana });
  const [gains, setGains] = useState([]);
  const hop = useRef(0);
  const hopAmp = useRef(1);
  // Server cheers: everyone in town sees this Hero jump and hears it when real life lands on it.
  useEffect(() => cheerId && cheerBus.on((m) => {
    if (m.id !== cheerId) return;
    const big = m.kind === 'together' || m.kind === 'grow';
    hop.current = 1;
    hopAmp.current = m.kind === 'together' ? 1.6 : m.kind === 'rep' ? 0.45 : big ? 1.2 : 0.8;
    sfx(m.kind === 'together' ? 'together' : m.kind === 'rep' ? 'rep' : m.kind === 'stride' ? 'stride' : 'cheer');
    const chips = Object.entries(m.gains || {}).map(([k, v]) => `+${v} ${GAIN_LABEL[k] || k}`).join(' · ');
    bubble(setGains, [{ id: Math.random(), text: chips ? `${m.text} · ${chips}` : m.text, kind: m.kind }]);
  }), [cheerId]);
  useEffect(() => {
    const add = [];
    if (hero.steps > prev.current.steps) add.push({ id: Math.random(), text: `+${hero.steps - prev.current.steps} steps`, kind: 'steps' });
    if (hero.mana > prev.current.mana) add.push({ id: Math.random(), text: '+1 water, Mana up', kind: 'mana' });
    prev.current = { steps: hero.steps, mana: hero.mana };
    if (!add.length) return;
    hop.current = 1;
    hopAmp.current = 1;
    bubble(setGains, add);
  }, [hero.steps, hero.mana]);
  return { gains, hop, hopAmp };
}

// Today's Just-Right tier, shown over the Hero so the whole town sees real life (sleep, resting HR) shaping the day.
const QUEST_TAG = { Rest: [Moon, 'Rest day'], Light: [CloudSun, 'Light day'], Normal: [Sun, 'Normal day'], Bold: [Fire, 'Bold day'] };

// In a dungeon the server owns positions. `predict` ({ dirRef, speed, resolve }) moves your own Hero at once with the
// same acceleration as in town, then eases it onto the server's position, so it feels the same as walking in town.
// `fxId` makes the body flinch on hits, `down` lays it on the floor, and children ride along (HP bar, rings).
// A soft lavender halo around Heroes doing a gathering together: the whole town sees that company counts.
function TogetherAura() {
  const ring = useRef();
  useFrame(({ clock }) => {
    if (!ring.current) return;
    const t = clock.getElapsedTime();
    const s = 1 + Math.sin(t * 2.2) * 0.08;
    ring.current.scale.set(s, s, 1);
    ring.current.material.opacity = 0.45 + Math.sin(t * 2.2) * 0.15;
  });
  return (
    <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
      <ringGeometry args={[0.85, 1.25, 40]} />
      <meshBasicMaterial color="#a29cff" transparent opacity={0.5} depthWrite={false} />
    </mesh>
  );
}

export function Hero({ hero, me, preview, myPosRef, localControl, predict, fxId, down, children, cheerId }) {
  const ref = useRef();
  const body = useRef();
  const leftLeg = useRef();
  const rightLeg = useRef();
  const leftArm = useRef();
  const rightArm = useRef();
  const capeRef = useRef();
  const motion = useRef({
    speed: 0, air: false, hitT: 0, down: false,
    attackT: 0, attackDur: 0.25, attackKind: 'sword', attackCombo: 1, attackHeavy: false, attackYaw: null,
    novaT: 0, parryT: 0,
  }); // drives the model's animation
  const dustRefs = useRef([]);
  const shadowRef = useRef();
  const airRingRef = useRef();
  const vel = useRef({ x: 0, z: 0 });
  const jump = useRef({ y: 0, vy: 0, count: 0, squash: 0, prevSpace: false, flip: 0, lean: 0, ringT: 0, ringY: 0, groundY: 0 });
  const dash = useRef({ timer: 0, cd: 0, prevE: false });
  const sendAccum = useRef(0);
  const lastSent = useRef({ x: hero.x, z: hero.z });
  const stridePhase = useRef(0);
  const { gains, hop, hopAmp } = useGains(hero, cheerId);
  const size = useRef(1);
  const lie = useRef(0);

  useEffect(() => fxId && fxBus.on((events) => {
    for (const e of events) {
      if (e.id !== fxId) continue;
      if (e.t === 'hurt') motion.current.hitT = 0.35;
      else if (e.t === 'shot') {
        const dur = e.heavy ? 0.34 : 0.25;
        motion.current.attackT = dur;
        motion.current.attackDur = dur;
        motion.current.attackKind = e.w || 'sword';
        motion.current.attackCombo = e.combo || 1;
        motion.current.attackHeavy = Boolean(e.heavy);
        if (Number.isFinite(e.a)) motion.current.attackYaw = Math.atan2(Math.cos(e.a), Math.sin(e.a));
        jump.current.squash = e.heavy ? -0.14 : -0.07;
      } else if (e.t === 'nova') {
        motion.current.novaT = 0.45;
        jump.current.squash = -0.18;
      } else if (e.t === 'parry') {
        motion.current.parryT = 0.32;
      }
    }
  }), [fxId]);

  // A Jump/Dash tap queued while this Hero is not the one being driven must not fire once it is.
  const driven = Boolean(me && localControl && !preview);
  const touchJumpRef = localControl?.touchJumpRef;
  const touchDashRef = localControl?.touchDashRef;
  useEffect(() => {
    const clear = () => {
      if (touchJumpRef) touchJumpRef.current = false;
      if (touchDashRef) touchDashRef.current = false;
    };
    clear();
    return clear;
  }, [driven, touchJumpRef, touchDashRef]);

  useFrame(({ clock }, rawDt) => {
    if (!ref.current) return;
    const dt = Math.min(rawDt, 0.05);
    const t = clock.getElapsedTime();
    let vx = 0;
    let vz = 0;
    let sprinting = false;

    if (me && localControl && !preview) {
      const stats = deriveHeroStats(hero);
      const keys = localControl.keysRef.current;
      const yaw = localControl.yawRef.current || 0;
      let fwd = 0;
      let right = 0;
      if (keys.has('w') || keys.has('arrowup')) fwd += 1;
      if (keys.has('s') || keys.has('arrowdown')) fwd -= 1;
      if (keys.has('a') || keys.has('arrowleft')) right -= 1;
      if (keys.has('d') || keys.has('arrowright')) right += 1;
      const intent = moveIntent(fwd, right, localControl.touchMoveRef?.current);
      sprinting = keys.has('shift') || intent.touchSprint;
      const maxSpeed = sprinting ? stats.townSprintSpeed : stats.townWalkSpeed;

      let targetVx = 0;
      let targetVz = 0;
      if (intent.fwd !== 0 || intent.right !== 0) {
        const nf = intent.fwd;
        const nr = intent.right;
        targetVx = (-Math.sin(yaw) * nf + Math.cos(yaw) * nr) * maxSpeed;
        targetVz = (-Math.cos(yaw) * nf - Math.sin(yaw) * nr) * maxSpeed;
      }

      // Quick Dash (E key or mobile Dash tap) — Dexterity lowers dash cooldown
      const touchDash = Boolean(localControl.touchDashRef?.current);
      if (touchDash && localControl.touchDashRef) localControl.touchDashRef.current = false;
      const eDown = keys.has('e');
      dash.current.cd = Math.max(0, dash.current.cd - dt);
      dash.current.timer = Math.max(0, dash.current.timer - dt);
      if (((eDown && !dash.current.prevE) || touchDash) && dash.current.cd <= 0) {
        dash.current.timer = 0.18;
        dash.current.cd = stats.townDashCd;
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

      const next = resolveCollision(ref.current.position.x + vx * dt, ref.current.position.z + vz * dt, jump.current.y);
      ref.current.position.x = next.x;
      ref.current.position.z = next.z;

      const groundY = getGroundHeight(next.x, next.z, jump.current.y);
      jump.current.groundY = groundY;

      // Spacebar or mobile Jump tap + higher mid-air double-jump — Strength & Constitution boost jump power
      const touchJump = Boolean(localControl.touchJumpRef?.current);
      if (touchJump && localControl.touchJumpRef) localControl.touchJumpRef.current = false;
      const spaceDown = keys.has(' ');
      if (((spaceDown && !jump.current.prevSpace) || touchJump) && jump.current.count < 2) {
        if (jump.current.count === 0) {
          jump.current.vy = stats.jumpPower;
        } else {
          jump.current.vy = stats.doubleJumpPower;
          jump.current.flip = Math.PI * 2;
          jump.current.ringT = 0.42;
          jump.current.ringY = jump.current.y;
        }
        jump.current.count += 1;
        jump.current.squash = -0.2;
      }
      jump.current.prevSpace = spaceDown;

      if (jump.current.y > groundY || jump.current.vy > 0) {
        jump.current.vy -= 18 * dt;
        jump.current.y += jump.current.vy * dt;
        if (jump.current.y <= groundY && jump.current.vy <= 0) {
          jump.current.y = groundY;
          jump.current.vy = 0;
          jump.current.count = 0;
          jump.current.flip = 0;
          jump.current.squash = 0.22;
        }
      } else if (jump.current.y < groundY) {
        // Smooth step-up onto low platforms (bridge, sanctuary dais)
        jump.current.y += (groundY - jump.current.y) * Math.min(1, dt * 18);
      }

      if (jump.current.flip > 0) {
        jump.current.flip = Math.max(0, jump.current.flip - dt * 14);
      }
      if (jump.current.ringT > 0) {
        jump.current.ringT = Math.max(0, jump.current.ringT - dt);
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
    } else if (me && predict && !preview) {
      const d = down ? { dx: 0, dz: 0 } : predict.dirRef.current;
      const mag = Math.hypot(d.dx, d.dz);
      const sp = predict.speed || 6.5;
      const accel = 1 - Math.exp(-16 * dt);
      vel.current.x += ((mag > 0.01 ? (d.dx / mag) * sp : 0) - vel.current.x) * accel;
      vel.current.z += ((mag > 0.01 ? (d.dz / mag) * sp : 0) - vel.current.z) * accel;
      const ox = ref.current.position.x;
      const oz = ref.current.position.z;
      let px = ox + vel.current.x * dt;
      let pz = oz + vel.current.z * dt;
      // Ease onto the server: gently while walking (it lags a little), firmly when still, fast after a dash.
      const err = Math.hypot(hero.x - px, hero.z - pz);
      const k = err > 1.5 ? 18 : mag > 0.01 ? 2.5 : 7;
      const a = 1 - Math.exp(-k * dt);
      px += (hero.x - px) * a;
      pz += (hero.z - pz) * a;
      const next = predict.resolve ? predict.resolve(px, pz) : { x: px, z: pz };
      ref.current.position.x = next.x;
      ref.current.position.z = next.z;
      vx = dt > 0 ? (next.x - ox) / dt : 0;
      vz = dt > 0 ? (next.z - oz) / dt : 0;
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
      myPosRef.current.y = jump.current.y;
      myPosRef.current.z = ref.current.position.z;
    }

    // Keep shadow grounded on current platform & animate double-jump shockwave ring
    if (shadowRef.current) {
      shadowRef.current.position.y = jump.current.groundY + 0.02;
      const hAbove = Math.max(0, jump.current.y - jump.current.groundY);
      const s = Math.max(0.45, 1 - hAbove * 0.14);
      shadowRef.current.scale.set(s, s, 1);
    }
    if (airRingRef.current) {
      if (jump.current.ringT > 0) {
        const p = 1 - jump.current.ringT / 0.42;
        airRingRef.current.visible = true;
        airRingRef.current.position.y = jump.current.ringY + 0.08;
        const sc = 0.6 + p * 2.0;
        airRingRef.current.scale.set(sc, sc, 1);
        airRingRef.current.material.opacity = (1 - p) * 0.85;
      } else {
        airRingRef.current.visible = false;
      }
    }

    hop.current = Math.max(0, hop.current - dt * 2);
    const speed = Math.hypot(vx, vz);
    motion.current.speed = speed;
    motion.current.air = jump.current.y > 0.05;
    motion.current.hitT = Math.max(0, motion.current.hitT - dt);
    motion.current.attackT = Math.max(0, motion.current.attackT - dt);
    motion.current.novaT = Math.max(0, motion.current.novaT - dt);
    motion.current.parryT = Math.max(0, motion.current.parryT - dt);
    motion.current.down = !!down;
    const moving = speed > 0.25 && !down;
    const speedRatio = Math.min(1.5, speed / 5.2);

    // Smooth shortest-arc yaw rotation (prioritizes attack aim while swinging!)
    if (motion.current.attackT > 0 && motion.current.attackYaw !== null && !down) {
      const diff = ((motion.current.attackYaw - ref.current.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      ref.current.rotation.y += diff * (1 - Math.exp(-28 * dt));
    } else if (moving) {
      const targetYaw = Math.atan2(vx, vz);
      const diff = ((targetYaw - ref.current.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      ref.current.rotation.y += diff * (1 - Math.exp(-14 * dt));
    }
    if (moving) stridePhase.current += dt * (8 + speedRatio * 5.5);

    // Procedural body bounce, forward lean, attack lunge/spin, and squash/stretch
    if (body.current) {
      const walkBob = 0; // the model's own walk cycle bobs the body
      const novaP = motion.current.novaT > 0 ? 1 - motion.current.novaT / 0.45 : 0;
      const novaHop = novaP > 0 ? Math.sin(novaP * Math.PI) * 0.85 : 0;
      body.current.position.y = Math.sin(hop.current * Math.PI) * 0.6 * hopAmp.current + jump.current.y + walkBob + novaHop;
      const targetLean = moving ? speedRatio * 0.14 : 0;
      // Smooth the lean separately; the flip is applied on top so it always
      // sweeps a full turn instead of being dragged by the lean smoothing.
      jump.current.lean += (targetLean - jump.current.lean) * (1 - Math.exp(-12 * dt));
      const flip = jump.current.flip;
      // Knocked down in a dungeon: sink back onto the floor until revived.
      lie.current += ((down ? 1 : 0) - lie.current) * (1 - Math.exp(-8 * dt));

      // Attack lunge, recoil, and 360° whirlwind / nova spin
      let attackPitch = 0;
      let attackSpin = 0;
      let attackLunge = 0;
      if (motion.current.attackT > 0 && !down) {
        const p = 1 - motion.current.attackT / (motion.current.attackDur || 0.25);
        const env = Math.sin(p * Math.PI);
        if (motion.current.attackKind === 'sword' && motion.current.attackHeavy) {
          attackSpin = p * Math.PI * 2;
          attackPitch = 0.16 * env;
        } else if (motion.current.attackKind === 'bow') {
          attackLunge = -0.14 * env;
          attackPitch = -0.12 * env;
        } else {
          attackLunge = 0.24 * env;
          attackPitch = 0.14 * env;
        }
      }
      if (novaP > 0 && !down) {
        attackSpin = novaP * Math.PI * 2;
      }

      body.current.rotation.x = jump.current.lean + attackPitch - flip - lie.current * 1.25;
      body.current.rotation.y = attackSpin;
      // The body origin is at the feet; rotate around the torso instead.
      const pivot = 0.6;
      body.current.position.y += pivot * (1 - Math.cos(flip));
      body.current.position.z = pivot * Math.sin(flip) + attackLunge;
      const sq = jump.current.squash;
      // Bigger with Strength for good, and swollen for a minute after live push-ups (hero.pump, server/town.js).
      const goal = 1 + Math.min(0.15, (hero.strength || 0) * 0.012) + 0.35 * (hero.pump || 0);
      size.current += (goal - size.current) * Math.min(1, dt * 4);
      const k = size.current;
      body.current.scale.set(k * (1 + sq), k * (1 - sq), k * (1 + sq));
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
  const [start] = useState(() => [hero.x, 0, hero.z]);
  return (
    <group ref={ref} position={start}>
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
        <KayKitBody hero={hero} motion={motion} />
      </group>
      {/* the Hero's colour, as a ring at its feet: easy to spot yourself and friends in a crowd */}
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.42, 0.52, 32]} />
        <meshBasicMaterial color={hero.color || '#6fa8dc'} transparent opacity={0.9} />
      </mesh>
      {/* Footstep dust puffs */}
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(el) => { dustRefs.current[i] = el; }} visible={false}>
          <sphereGeometry args={[0.5, 8, 8]} />
          <meshBasicMaterial color="#f8fafc" transparent opacity={0.4} />
        </mesh>
      ))}
      {/* Double-jump shockwave ring */}
      <mesh ref={airRingRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.35, 0.58, 24]} />
        <meshBasicMaterial color="#7dd3fc" transparent opacity={0.85} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={shadowRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.5, 24]} />
        <meshBasicMaterial color="#000" transparent opacity={0.22} />
      </mesh>
      {!preview && hero.linked && hero.quest && !hero.meditating && (
        <Html zIndexRange={[5, 0]} position={[0, 2.7, 0]} center className={`label quest ${hero.quest.toLowerCase()}`}>{(() => { const [I, label] = QUEST_TAG[hero.quest] || []; return I && <><I size={12} weight="fill" /> {label}</>; })()}</Html>
      )}
      {!preview && hero.meditating && <Html zIndexRange={[5, 0]} position={[0, 2.75, 0]} center className={`label calm${hero.together ? ' together' : ''}`}>{hero.together ? 'Meditating together · ×2 XP' : 'Meditating'}</Html>}
      {!preview && hero.together && <TogetherAura />}
      {!preview && <Html zIndexRange={[5, 0]} position={[0, 2.3, 0]} center className={`label${me ? ' me' : ''}${hero.synthetic ? ' synthetic' : ''}`}>
        {hero.level > 1 ? `Lv ${hero.level} · ` : ''}{hero.name}{hero.linked ? ` · ${hero.steps.toLocaleString()} steps` : ''}
      </Html>}
      {children}
      {gains.map((g) => (
        <Html key={g.id} position={[0, 2.85, 0]} center className={`gain ${g.kind}`}>{g.text}</Html>
      ))}
    </group>
  );
}
