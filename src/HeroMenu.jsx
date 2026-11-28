import { useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { ATTRIBUTES, ATTRIBUTE_INFO, XP_PER_LEVEL } from '../server/hero.js';
import { GEAR, GEAR_BY_ID, SLOTS, isUnlocked, progress } from '../server/gear.js';
import { deriveHeroStats } from '../server/stats.js';
import { Hero } from './Hero.jsx';
import { Coins, CookingPot, Drop } from '@phosphor-icons/react';
import { ATTR_ICON, GearIcon, SLOT_ICON } from './icons.jsx';

const SLOT_LABEL = { weapon: 'Weapon', shield: 'Shield', head: 'Head', cape: 'Cape' };

// Clean 2-tab Hero sheet: Stats (attributes & powers) and Gear (equipped & next unlocks).
export function HeroMenu({ hero, code, onClose }) {
  const [tab, setTab] = useState('stats'); // stats | gear
  const sheet = { level: hero.level, attributes: Object.fromEntries(ATTRIBUTES.map((a) => [a, hero[a]])) };
  const xpInto = hero.xp % XP_PER_LEVEL;
  const next = GEAR.filter((g) => !g.price && !isUnlocked(g, sheet)) // Boutique pieces are bought, not unlocked
    .map((g) => ({ g, p: progress(g, sheet) }))
    .sort((a, b) => (a.p.need - a.p.have) / a.p.need - (b.p.need - b.p.have) / b.p.need)
    .slice(0, 3);
  const owned = GEAR.filter((g) => !g.price && isUnlocked(g, sheet)).length;
  const derived = deriveHeroStats(hero);
  const attrEffect = {
    constitution: `${derived.maxHp} HP`,
    strength: `${derived.damage} ATK`,
    dexterity: `+${derived.speedBoostPct}% Spd`,
    wisdom: `${derived.abilityCd}s Nova`,
    intelligence: `${Math.round(derived.crit * 100)}% Crit`,
    charisma: `${derived.reviveRate}× Revive`,
  };

  return (
    <div className="scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="menu">
        <button type="button" className="menu-x" onClick={onClose} aria-label="Close hero menu">×</button>

        <div className="menu-stage">
          <Canvas
            shadows
            camera={{ position: [0, 0.45, 5.4], fov: 32 }}
            dpr={[1, 1.5]}
            gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08 }}
          >
            {/* Soft 3-point RPG studio lighting */}
            <hemisphereLight args={['#ffffff', '#f6dfcd', 1.2]} />
            <directionalLight position={[3.5, 5.5, 4.5]} intensity={1.7} color="#fff7e6" castShadow shadow-mapSize={[512, 512]} />
            <directionalLight position={[-4, 2.5, -3]} intensity={0.9} color="#818cf8" />
            <directionalLight position={[0, 3, -5]} intensity={0.65} color="#ffd166" />

            <group position={[0, -0.95, 0]}>
              {/* Stone & gold RPG inspect pedestal */}
              <mesh position={[0, -0.09, 0]} receiveShadow>
                <cylinderGeometry args={[0.88, 0.98, 0.16, 32]} />
                <meshStandardMaterial color="#ebe6f5" metalness={0.1} roughness={0.6} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
                <ringGeometry args={[0.82, 0.89, 40]} />
                <meshStandardMaterial color="#4c44e0" emissive="#4c44e0" emissiveIntensity={0.25} />
              </mesh>
              <Hero hero={{ ...hero, x: 0, z: 0, mana: 0, steps: 0 }} preview />
            </group>

            <OrbitControls
              enablePan={false}
              enableZoom={false}
              autoRotate
              autoRotateSpeed={1.6}
              minPolarAngle={Math.PI / 2.6}
              maxPolarAngle={Math.PI / 1.95}
            />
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

          <div className="friends-tabs" role="tablist" style={{ gridTemplateColumns: '1fr 1fr', marginTop: 4 }}>
            <button type="button" role="tab" aria-selected={tab === 'stats'} className={tab === 'stats' ? 'on' : ''} onClick={() => setTab('stats')}>
              Stats
            </button>
            <button type="button" role="tab" aria-selected={tab === 'gear'} className={tab === 'gear' ? 'on' : ''} onClick={() => setTab('gear')}>
              Gear ({owned}/{GEAR.filter((g) => !g.price).length})
            </button>
          </div>

          {tab === 'stats' ? (
            <>
              <div className="tiles">
                {ATTRIBUTES.map((a) => (
                  <div key={a} className="tile" title={`${ATTRIBUTE_INFO[a].sport} → ${attrEffect[a]}`}>
                    <span className="tile-ico">{(() => { const I = ATTR_ICON[a]; return <I size={20} weight="fill" />; })()}</span>
                    <b>{hero[a]}</b>
                    <small>{a.slice(0, 3).toUpperCase()}</small>
                    <span className="tile-eff">{attrEffect[a]}</span>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: '0.76rem', fontWeight: 700, marginTop: 6 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#e3f2ff', border: '1px solid #b9dcff', color: '#1b4f8a', borderRadius: 12, padding: '5px 10px' }}>
                  <Drop size={14} weight="fill" /> Mana {derived.mana} · +{derived.startShield} Shield
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#fff1dd', border: '1px solid #ffd7a3', color: '#8a4212', borderRadius: 12, padding: '5px 10px' }}>
                  <CookingPot size={14} weight="fill" /> Cooking {derived.cooking} · +{derived.healOrb} Orbs
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#f3efff', border: '1px solid #ddd6fe', color: '#4c44e0', borderRadius: 12, padding: '5px 10px' }}>
                  <Coins size={14} weight="fill" /> {hero.ecus ?? 0} Écus
                </span>
              </div>
            </>
          ) : (
            <>
              <h3>Equipped</h3>
              <div className="slots">
                {SLOTS.map((s) => {
                  const item = GEAR_BY_ID[hero[s]];
                  return (
                    <div key={s} className={`slot ${item ? item.rarity : 'empty'}`}>
                      <span className="slot-icon">{item ? <GearIcon name={item.icon} size={24} /> : (() => { const I = SLOT_ICON[s]; return <I size={24} />; })()}</span>
                      <small>{SLOT_LABEL[s]}</small>
                      <b>{item?.name ?? 'Empty'}</b>
                    </div>
                  );
                })}
              </div>

              <h3>Next unlocks</h3>
              <div className="next">
                {next.map(({ g, p }) => (
                  <div key={g.id} className={`next-row ${g.rarity}`}>
                    <span className="slot-icon"><GearIcon name={g.icon} size={22} /></span>
                    <div>
                      <b>{g.name}</b>
                      <div className="bar"><i style={{ width: `${(p.have / p.need) * 100}%` }} /></div>
                    </div>
                    <small>{p.label} · {p.have}/{p.need}</small>
                  </div>
                ))}
                {next.length === 0 && <p>Every piece collected. Legend.</p>}
              </div>
            </>
          )}

          <p className="menu-foot">Real-life habits grow your Hero on the Companion app{code ? <> · <b>{code}</b></> : null}</p>
        </div>
      </div>
    </div>
  );
}
