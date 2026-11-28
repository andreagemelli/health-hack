// The Hero's body: a rigged, animated KayKit Adventurers character (CC0, Kay Lousberg; public/heroes/LICENSE-KayKit.txt).
// One shared GLB per model, cloned per Hero. Earned gear replaces the built-in props in the hand slots and on the head;
// animation follows the Hero's motion (idle, walk, run, jump, sitting while meditating).
import { useEffect, useMemo, useRef } from 'react';
import { createPortal, useFrame } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { GEAR_BY_ID } from '../server/gear.js';
import { Headgear } from './gear3d.jsx';

export const MODELS = ['knight', 'barbarian', 'mage', 'rogue', 'rogue_hooded'];
const SCALE = 0.8; // KayKit characters are ~2.4 units tall; our town is built around ~1.75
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

export function KayKitBody({ hero, motion }) {
  const model = MODELS.includes(hero.model) ? hero.model : 'knight';
  const { scene, animations } = useGLTF(`/heroes/${model}.glb`);
  const root = useMemo(() => {
    const c = cloneSkinned(scene);
    c.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    return c;
  }, [scene]);
  const group = useRef();
  const { actions } = useAnimations(animations, group);
  const playing = useRef(null);

  const slots = useMemo(() => {
    const right = byName(root, 'handslotr', 'handslot.r');
    const left = byName(root, 'handslotl', 'handslot.l');
    // remember the pack's own props now, before our gear is portalled into the same slots
    const builtins = [...(right?.children || []), ...(left?.children || [])];
    return { right, left, head: byName(root, 'head'), builtins };
  }, [root]);

  // Built-in props in the hands give way to earned gear; the built-in headwear gives way to earned headgear.
  useEffect(() => {
    for (const c of slots.builtins) c.visible = false;
    const hat = slots.head?.children.find((c) => c.isMesh);
    if (hat) hat.visible = !hero.head;
    const cape = byName(root, `${model[0].toUpperCase()}${model.slice(1)}_Cape`);
    if (cape) cape.visible = !!hero.cape;
  }, [slots, root, model, hero.head, hero.cape]);

  useFrame(() => {
    const m = motion.current;
    const next = m.down || hero.meditating ? 'Sit_Floor_Idle' : m.hitT > 0 ? 'Hit_A' : m.air ? 'Jump_Full_Short' : m.speed > 6 ? 'Running_A' : m.speed > 0.25 ? 'Walking_A' : 'Idle';
    if (playing.current === next || !actions[next]) return;
    const first = playing.current === null; // first pose shows at once, no fade from the T-pose
    actions[playing.current]?.fadeOut(0.2);
    const a = actions[next].reset().setEffectiveTimeScale(next === 'Walking_A' ? Math.max(0.8, m.speed / 3.5) : 1);
    (first ? a : a.fadeIn(0.2)).play();
    playing.current = next;
  });

  const weapon = GEAR_BY_ID[hero.weapon];
  const shield = GEAR_BY_ID[hero.shield];
  const head = GEAR_BY_ID[hero.head];
  const weaponFile = weapon && (weapon.rarity === 'epic' && weapon.kind === 'sword' ? WEAPON_EPIC : WEAPON_FILE[weapon.kind]);

  return (
    <group ref={group} scale={SCALE}>
      <primitive object={root} />
      {slots.right && weaponFile && createPortal(<Prop file={weaponFile} glow={weapon.glow} color={weapon.color} />, slots.right)}
      {slots.left && shield && SHIELD_FILE[shield.id] && createPortal(<Prop file={SHIELD_FILE[shield.id]} glow={shield.glow} color={shield.color} />, slots.left)}
      {/* gear3d headgear was made for a 0.27-radius head at y 1.18; the KayKit head bone sits at the neck */}
      {slots.head && head && createPortal(
        <group position={[0, 0.45 - 1.18 * 2.4, 0]} scale={2.4}><Headgear item={head} /></group>, slots.head)}
    </group>
  );
}
