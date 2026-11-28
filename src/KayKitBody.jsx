// The Hero's body: a rigged, animated KayKit Adventurers character (CC0, Kay Lousberg; public/heroes/LICENSE-KayKit.txt).
// One shared GLB per model, cloned per Hero. Earned gear replaces the built-in props in the hand slots and on the head;
// animation follows the Hero's motion (idle, walk, run, jump, sitting while meditating).
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { createPortal, useFrame } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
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
const WEAPON_FILE = { sword: 'sword_1handed', staff: 'staff', bow: 'crossbow_1handed' };
const WEAPON_EPIC = 'sword_2handed_color';
const SHIELD_FILE = { plank_shield: 'shield_round', iron_shield: 'shield_badge_color', aegis: 'shield_spikes_color' };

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
function Prop({ file, glow, color }) {
  const { scene } = useGLTF(`/heroes/${file}.glb`);
  const obj = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        if (glow) { o.material = o.material.clone(); o.material.emissive?.set(color); o.material.emissiveIntensity = 0.45; }
      }
    });
    return c;
  }, [scene, glow, color]);
  return <primitive object={obj} />;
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
  const { actions } = useAnimations(animations, group);
  const playing = useRef(null);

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
    return { right, left, head: byName(root, 'head'), builtins };
  }, [root]);

  useEffect(() => {
    for (const c of slots.builtins) c.visible = false;
    const hat = slots.head?.children.find((c) => c.isMesh);
    if (hat) hat.visible = !hero.head;
    const cape = byName(root, `${model[0].toUpperCase()}${model.slice(1)}_Cape`);
    if (cape) cape.visible = !!hero.cape;
  }, [slots, root, model, hero.head, hero.cape]);

  useFrame(() => {
    const m = motion?.current || { speed: 0, air: false };
    const next = m.down || hero.meditating ? 'Sit_Floor_Idle' : m.hitT > 0 ? 'Hit_A' : m.air ? 'Jump_Full_Short' : m.speed > 5.5 ? 'Running_A' : m.speed > 0.25 ? 'Walking_A' : 'Idle';
    const resolvedName = actions[next] ? next : (actions.Idle ? 'Idle' : Object.keys(actions)[0]);
    if (resolvedName && playing.current !== resolvedName && actions[resolvedName]) {
      const first = playing.current === null;
      actions[playing.current]?.fadeOut(0.2);
      const a = actions[resolvedName].reset().setEffectiveTimeScale(resolvedName === 'Walking_A' ? Math.max(0.8, m.speed / 3.5) : 1);
      if (first) a.time = phaseOffset % (a.getClip()?.duration || 1);
      (first ? a : a.fadeIn(0.2)).play();
      playing.current = resolvedName;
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
  });

  const weapon = GEAR_BY_ID[hero.weapon];
  const shield = GEAR_BY_ID[hero.shield];
  const head = GEAR_BY_ID[hero.head];
  const weaponFile = weaponFileOverride ?? (weapon && (weapon.rarity === 'epic' && weapon.kind === 'sword' ? WEAPON_EPIC : WEAPON_FILE[weapon.kind]));
  const shieldFile = shieldFileOverride ?? (shield && SHIELD_FILE[shield.id]);

  return (
    <group ref={group} scale={scale}>
      <primitive object={root} />
      {slots.right && weaponFile && createPortal(<Prop file={weaponFile} glow={weapon?.glow} color={weapon?.color} />, slots.right)}
      {slots.left && shieldFile && createPortal(<Prop file={shieldFile} glow={shield?.glow} color={shield?.color} />, slots.left)}
      {slots.head && head && createPortal(
        <group position={[0, 0.45 - 1.18 * 2.4, 0]} scale={2.4}><Headgear item={head} /></group>, slots.head)}
    </group>
  );
}
