import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ATTRIBUTES, XP_PER_LEVEL } from '../server/hero.js';
import { GEAR, GEAR_BY_ID, SLOTS, isUnlocked, progress } from '../server/gear.js';
import { Hero } from './Hero.jsx';

const ICONS = { constitution: '❤️', strength: '💪', dexterity: '🏃', wisdom: '🌙', intelligence: '📖', charisma: '🎶' };
const SLOT_LABEL = { weapon: 'Weapon', shield: 'Shield', head: 'Head', cape: 'Cape' };

function Spin({ children }) {
  const ref = useRef();
  useFrame((_, dt) => { if (ref.current) ref.current.rotation.y += dt * 0.6; });
  return <group ref={ref}>{children}</group>;
}

// Read-only Hero sheet for the world: stats, gear, what to earn next. Customizing happens on the phone.
export function HeroMenu({ hero, code, onClose }) {
  const sheet = { level: hero.level, attributes: Object.fromEntries(ATTRIBUTES.map((a) => [a, hero[a]])) };
  const xpInto = hero.xp % XP_PER_LEVEL;
  const next = GEAR.filter((g) => !isUnlocked(g, sheet))
    .map((g) => ({ g, p: progress(g, sheet) }))
    .sort((a, b) => (a.p.need - a.p.have) / a.p.need - (b.p.need - b.p.have) / b.p.need)
    .slice(0, 3);
  const owned = GEAR.filter((g) => isUnlocked(g, sheet)).length;

  return (
    <div className="scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="menu">
        <button type="button" className="menu-x" onClick={onClose} aria-label="Close hero menu">×</button>

        <div className="menu-stage">
          <Canvas camera={{ position: [0, 0.35, 4.7], fov: 36 }} dpr={[1, 2]}>
            <hemisphereLight args={['#ffffff', '#3a4a7a', 1.2]} />
            <directionalLight position={[3, 5, 4]} intensity={1.6} />
            <pointLight position={[-3, 1.5, -2]} intensity={14} color="#7aa2ff" />
            <group position={[0, -0.92, 0]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
                <circleGeometry args={[0.95, 40]} /><meshStandardMaterial color="#2a3558" metalness={0.5} roughness={0.35} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
                <ringGeometry args={[0.95, 1.02, 40]} /><meshBasicMaterial color="#ffd166" />
              </mesh>
              <Spin><Hero hero={{ ...hero, x: 0, z: 0, mana: 0, steps: 0 }} preview /></Spin>
            </group>
          </Canvas>
          <div className="menu-id">
            <strong>{hero.name}</strong>
            <span>{hero.heroClass || 'Adventurer'}</span>
          </div>
        </div>

        <div className="menu-body">
          <div className="lvl" style={{ paddingRight: 36 }}>
            <span className="lvl-badge">Lv {hero.level}</span>
            <div className="gauge xp lg"><i style={{ width: `${xpInto}%` }} /><em>{xpInto} / {XP_PER_LEVEL} XP</em></div>
          </div>

          <h3>Attributes</h3>
          <div className="tiles">
            {ATTRIBUTES.map((a) => (
              <div key={a} className="tile" title={a}>
                <span className="tile-ico">{ICONS[a]}</span>
                <b>{hero[a]}</b>
                <small>{a.slice(0, 3).toUpperCase()}</small>
                <div className="bar"><i style={{ width: `${Math.min(100, hero[a] * 10)}%` }} /></div>
              </div>
            ))}
          </div>

          <h3>Equipped</h3>
          <div className="slots">
            {SLOTS.map((s) => {
              const item = GEAR_BY_ID[hero[s]];
              return (
                <div key={s} className={`slot ${item ? item.rarity : 'empty'}`}>
                  <span className="slot-icon">{item?.icon ?? '·'}</span>
                  <small>{SLOT_LABEL[s]}</small>
                  <b>{item?.name ?? 'Empty'}</b>
                </div>
              );
            })}
          </div>

          <h3>Next unlocks <small>{owned}/{GEAR.length} collected</small></h3>
          <div className="next">
            {next.map(({ g, p }) => (
              <div key={g.id} className={`next-row ${g.rarity}`}>
                <span className="slot-icon">{g.icon}</span>
                <div>
                  <b>{g.name}</b>
                  <div className="bar"><i style={{ width: `${(p.have / p.need) * 100}%` }} /></div>
                </div>
                <small>{p.label}<br />{p.have}/{p.need}</small>
              </div>
            ))}
            {next.length === 0 && <p>Every piece collected. Legend.</p>}
          </div>

          <p className="menu-foot">Dress your Hero and log activities on the Companion app{code ? <> · code <b>{code}</b></> : null}</p>
        </div>
      </div>
    </div>
  );
}
