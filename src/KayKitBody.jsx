// The Hero's body: a rigged, animated KayKit Adventurers character (CC0, Kay Lousberg; public/heroes/LICENSE-KayKit.txt).
// One shared GLB per model, cloned per Hero. Earned gear replaces the built-in props in the hand slots and on the head;
// animation follows the Hero's motion (idle, walk, run, jump, sitting while meditating).
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { createPortal, useFrame } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import { MeshStandardMaterial } from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { GEAR_BY_ID } from '../server/gear.js';
import { Headgear } from './gear3d.jsx';

export const MODELS = ['knight', 'barbarian', 'mage', 'rogue', 'rogue_hooded'];

// Distinct archetype silhouettes so characters naturally vary in height and build.
const MODEL_BUILD = {
  barbarian:    [0.91, 0.94, 0.91], // tall & broad brawler
  knight:       [0.85, 0.87, 0.85], // sturdy & tall
  mage:         [0.77, 0.85, 0.77], // tall & slender
  rogue:        [0.75, 0.73, 0.75], // compact & agile
  rogue_hooded: [0.74, 0.76, 0.74], // nimble & slight
};

// Our gear catalog (server/gear.js) mapped onto KayKit props.
// Every weapon looks like itself: [KayKit file, tint] (tint multiplies the pack's texture; null keeps it).
const WEAPON_LOOK = {
  wood_sword: ['sword_1handed', '#c79a6b'], iron_sword: ['sword_1handed', null], sun_blade: ['sword_2handed_color', '#ffe08a'],
  hunter_bow: ['crossbow_1handed', null], sage_staff: ['staff', '#b9a4ff'],
  baguette: ['sword_1handed', '#e0b070'], // Boutique piece
};
// Headgear the pack already models (static meshes on the head bone, same rig in every body): [file, node name].
const HEAD_LOOK = { iron_helm: ['knight', 'Knight_Helmet'], wizard_hat: ['mage', 'Mage_Hat'], leather_cap: ['barbarian', 'Barbarian_Hat'] };
const SHIELD_FILE = { plank_shield: 'shield_round', iron_shield: 'shield_badge_color', aegis: 'shield_spikes_color', lattice_shield: 'shield_badge_color' };

for (const m of MODELS) useGLTF.preload(`/heroes/${m}.glb`);

const byName = (root, ...names) => {
  let found = null;
  root.traverse((o) => { if (!found && names.includes(o.name)) found = o; });
  return found;
};

function nameHash(str = '') {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295; // 0..1
}

// A gear prop cloned per Hero; glowing (epic) gear gets an emissive tint.
function Prop({ file, glow, color, tint }) {
  const { scene } = useGLTF(`/heroes/${file}.glb`);
  const obj = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        if (glow || tint) o.material = o.material.clone();
        if (tint) o.material.color.set(tint);
        if (glow) { o.material.emissive?.set(color); o.material.emissiveIntensity = 0.45; }
      }
    });
    return c;
  }, [scene, glow, color, tint]);
  return <primitive object={obj} />;
}

// A pack hat borrowed from another body: cloned with its own head-bone transform, tinted to the gear colour.
function PackHat({ file, node, item }) {
  const { scene } = useGLTF(`/heroes/${file}.glb`);
  const obj = useMemo(() => {
    const src = byName(scene, node);
    if (!src) return null;
    const c = src.clone(true);
    c.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        if (item.glow) { o.material = o.material.clone(); o.material.emissive?.set(item.color); o.material.emissiveIntensity = 0.35; }
      }
    });
    return c;
  }, [scene, node, item]);
  return obj && <primitive object={obj} />;
}

export function KayKitBody({
  hero,
  motion,
  scaleOverride = null,
  tintColor = null,
  emissiveRef = null,
  weaponFileOverride = null,
  shieldFileOverride = null,
}) {
  const model = MODELS.includes(hero.model) ? hero.model : 'knight';
  const { scene, animations } = useGLTF(`/heroes/${model}.glb`);

  const { root, materials } = useMemo(() => {
    const c = cloneSkinned(scene);
    const mats = [];
    const tint = tintColor ? new THREE.Color(tintColor) : null;
    c.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.frustumCulled = false;
        if (tint || emissiveRef) {
          const cloned = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
          o.material = cloned;
          const list = Array.isArray(cloned) ? cloned : [cloned];
          for (const m of list) {
            if (tint && m.color) m.color.lerp(tint, 0.58);
            mats.push(m);
          }
        }
      }
    });
    return { root: c, materials: mats };
  }, [scene, tintColor, Boolean(emissiveRef)]);

  const group = useRef();
  const { actions, mixer } = useAnimations(animations, root);
  const playing = useRef(null);

  // Reset tracked clip on StrictMode remounts, model swaps, or re-cloned skeletons so no character can freeze in T-pose.
  useEffect(() => {
    playing.current = null;
    return () => {
      playing.current = null;
    };
  }, [actions, root, model]);

  // Per-character height & build variation (archetype + deterministic name variance + slight level stature)
  const scale = useMemo(() => {
    if (scaleOverride) return scaleOverride;
    const [bx, by, bz] = MODEL_BUILD[model] || [0.82, 0.82, 0.82];
    const h1 = nameHash(hero.name || model);
    const h2 = nameHash(`${hero.name || model}-w`);
    const heightVar = 0.93 + h1 * 0.14; // 0.93..1.07
    const widthVar = 0.95 + h2 * 0.10;  // 0.95..1.05
    const lvlBoost = 1 + Math.min(0.1, ((hero.level || 1) - 1) * 0.015);
    return [bx * widthVar * lvlBoost, by * heightVar * lvlBoost, bz * widthVar * lvlBoost];
  }, [scaleOverride, model, hero.name, hero.level]);

  const phaseOffset = useMemo(() => nameHash(hero.name || model) * 1.8, [hero.name, model]);

  const slots = useMemo(() => {
    const right = byName(root, 'handslotr', 'handslot.r');
    const left = byName(root, 'handslotl', 'handslot.l');
    const builtins = [...(right?.children || []), ...(left?.children || [])];
    const head = byName(root, 'head');
    return {
      right,
      left,
      head,
      builtins,
      hat: head?.children.find((c) => c.isMesh), // the body's own hat, before ours is added
      upperArmR: byName(root, 'upperarm.r', 'upperarmr'),
      lowerArmR: byName(root, 'lowerarm.r', 'lowerarmr'),
      upperArmL: byName(root, 'upperarm.l', 'upperarml'),
      lowerArmL: byName(root, 'lowerarm.l', 'lowerarml'),
      chest: byName(root, 'chest'),
    };
  }, [root]);

  useEffect(() => {
    for (const c of slots.builtins) c.visible = false;
    if (slots.hat) slots.hat.visible = !hero.head;
    // every pack body has a "<Model>_Cape" mesh (rogue_hooded's is "Rogue_Cape"); earned capes recolour it
    let cape = null;
    root.traverse((o) => { if (!cape && o.isMesh && o.name.endsWith('_Cape')) cape = o; });
    const item = GEAR_BY_ID[hero.cape];
    if (cape) {
      cape.visible = !!item;
      cape.userData.packMaterial ??= cape.material;
      cape.material = item ? new MeshStandardMaterial({ color: item.color, roughness: 0.8, emissive: item.glow ? item.color : '#000', emissiveIntensity: item.glow ? 0.35 : 0 }) : cape.userData.packMaterial;
    }
  }, [slots, root, model, hero.head, hero.cape]);

  useFrame(() => {
    const m = motion?.current || { speed: 0, air: false };
    const next = m.down || hero.meditating ? 'Sit_Floor_Idle' : m.hitT > 0 ? 'Hit_A' : m.air ? 'Jump_Full_Short' : m.speed > 5.5 ? 'Running_A' : m.speed > 0.25 ? 'Walking_A' : 'Idle';
    const resolvedName = actions[next] ? next : (actions.Idle ? 'Idle' : Object.keys(actions)[0]);
    const curAction = resolvedName ? actions[resolvedName] : null;
    const needsStart = Boolean(
      curAction && (
        playing.current !== resolvedName ||
        !curAction.isRunning() ||
        curAction.getEffectiveWeight() < 0.01
      )
    );
    if (needsStart) {
      const prevName = playing.current;
      const prevAction = prevName && prevName !== resolvedName ? actions[prevName] : null;
      const smooth = Boolean(prevAction && prevAction.isRunning());
      if (smooth) {
        prevAction.fadeOut(0.18);
      } else {
        mixer.stopAllAction();
      }
      curAction.enabled = true;
      curAction.reset();
      curAction.setEffectiveWeight(1);
      curAction.setEffectiveTimeScale(resolvedName === 'Walking_A' ? Math.max(0.8, m.speed / 3.5) : 1);
      if (!smooth && prevName === null) {
        curAction.time = phaseOffset % (curAction.getClip()?.duration || 1);
      }
      if (smooth) curAction.fadeIn(0.18);
      curAction.play();
      playing.current = resolvedName;
    } else if (resolvedName === 'Walking_A' && curAction) {
      curAction.setEffectiveTimeScale(Math.max(0.8, m.speed / 3.5));
    }
    if (emissiveRef?.current && materials.length) {
      const { color, intensity } = emissiveRef.current;
      for (const mat of materials) {
        if (mat.emissive) {
          mat.emissive.set(color);
          mat.emissiveIntensity = intensity;
        }
      }
    }

    // Procedural upper-body combat bone overlays layered on top of locomotion clips
    // (runs after the mixer updates bones, so attacks blend cleanly while running or standing).
    if (!m.down) {
      const { upperArmR, lowerArmR, upperArmL, lowerArmL, chest } = slots;
      if (m.attackT > 0) {
        const dur = m.attackDur || 0.25;
        const p = Math.max(0, Math.min(1, 1 - m.attackT / dur));
        const env = Math.sin(p * Math.PI);
        const kind = m.attackKind || 'sword';
        if (kind === 'sword') {
          if (m.attackHeavy) {
            // 3rd-hit Whirlwind: arm extended wide while Hero.jsx spins 360°
            if (upperArmR) { upperArmR.rotation.x -= 1.5 * env; upperArmR.rotation.z += 0.9 * env; }
            if (lowerArmR) lowerArmR.rotation.x -= 0.35 * env;
            if (upperArmL) { upperArmL.rotation.x -= 0.7 * env; upperArmL.rotation.z -= 0.5 * env; }
          } else {
            // 2-hit alternating forehand / backhand slash: quick windup -> whip -> follow-through
            const dir = m.attackCombo === 2 ? -1 : 1;
            const sweep = p < 0.24 ? -1 + (p / 0.24) * 0.2 : -0.8 + Math.min(1, (p - 0.24) / 0.42) * 2.0;
            const s = sweep * dir * env;
            if (chest) chest.rotation.y += s * 0.65;
            if (upperArmR) {
              upperArmR.rotation.x -= (1.35 + 0.35 * Math.sin(p * Math.PI * 2)) * env;
              upperArmR.rotation.z += s * 1.1;
            }
            if (lowerArmR) lowerArmR.rotation.x -= 0.55 * env;
            if (upperArmL) upperArmL.rotation.x += 0.4 * env;
          }
        } else if (kind === 'bow') {
          // Snappy aim & recoil kickback (bigger kick on 3rd charged shot)
          const kick = m.attackHeavy ? 1.35 : 1.0;
          const recoil = p < 0.3 ? (p / 0.3) : Math.max(0, 1 - (p - 0.3) / 0.7);
          if (upperArmR) { upperArmR.rotation.x -= (1.45 - recoil * 0.28 * kick) * env; }
          if (lowerArmR) lowerArmR.rotation.x -= 0.25 * env;
          if (upperArmL) upperArmL.rotation.x -= 0.85 * env;
          if (chest) chest.rotation.x -= 0.22 * recoil * kick;
        } else if (kind === 'staff') {
          // Overhead lift -> forward arcane cast thrust
          const lift = p < 0.28 ? (p / 0.28) : Math.max(0, 1 - (p - 0.28) / 0.72);
          const thrust = p < 0.28 ? 0 : Math.sin(((p - 0.28) / 0.72) * Math.PI);
          if (upperArmR) {
            upperArmR.rotation.x -= (1.95 * lift + 1.35 * thrust);
            upperArmR.rotation.z += 0.25 * lift;
          }
          if (lowerArmR) lowerArmR.rotation.x -= 0.45 * env;
          if (upperArmL) upperArmL.rotation.x -= (m.attackHeavy ? 1.7 : 1.05) * env;
          if (chest) chest.rotation.x += 0.24 * thrust - 0.14 * lift;
        }
      }
      if (m.novaT > 0) {
        const env = Math.sin((1 - m.novaT / 0.45) * Math.PI);
        if (upperArmR) { upperArmR.rotation.x -= 2.1 * env; upperArmR.rotation.z += 0.65 * env; }
        if (upperArmL) { upperArmL.rotation.x -= 2.1 * env; upperArmL.rotation.z -= 0.65 * env; }
      }
      if (m.parryT > 0) {
        const env = Math.sin((1 - m.parryT / 0.32) * Math.PI);
        if (upperArmL) { upperArmL.rotation.x -= 1.25 * env; upperArmL.rotation.y += 0.75 * env; }
        if (lowerArmL) lowerArmL.rotation.x -= 0.7 * env;
        if (chest) chest.rotation.y -= 0.35 * env;
      }
    }
  });

  const weapon = GEAR_BY_ID[hero.weapon];
  const shield = GEAR_BY_ID[hero.shield];
  const head = GEAR_BY_ID[hero.head];
  const [baseWeaponFile, weaponTint] = (weapon && WEAPON_LOOK[weapon.id]) || [];
  const weaponFile = weaponFileOverride ?? baseWeaponFile;
  const shieldFile = shieldFileOverride ?? (shield && SHIELD_FILE[shield.id]);

  return (
    <group ref={group} scale={scale}>
      <primitive object={root} />
      {slots.right && weaponFile && createPortal(<Prop file={weaponFile} tint={weaponFileOverride ? undefined : weaponTint} glow={weapon?.glow} color={weapon?.color} />, slots.right)}
      {slots.left && shieldFile && createPortal(<Prop file={shieldFile} glow={shield?.glow} color={shield?.color} />, slots.left)}
      {/* gear3d headgear was made for a 0.27-radius head at y 1.18; the KayKit head bone sits at the neck */}
      {slots.head && head && HEAD_LOOK[head.id] && createPortal(<PackHat file={HEAD_LOOK[head.id][0]} node={HEAD_LOOK[head.id][1]} item={head} />, slots.head)}
      {slots.head && head && !HEAD_LOOK[head.id] && createPortal(
        <group position={[0, 0.45 - 1.18 * 2.4, 0]} scale={2.4}><Headgear item={head} /></group>, slots.head)}
    </group>
  );
}
