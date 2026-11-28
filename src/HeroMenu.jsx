import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { ATTRIBUTES, ATTRIBUTE_INFO, XP_PER_LEVEL } from '../server/hero.js';
import { GEAR, GEAR_BY_ID, SLOTS, isUnlocked, progress } from '../server/gear.js';
import { deriveHeroStats } from '../server/stats.js';
import { Hero } from './Hero.jsx';

const ICONS = { constitution: '❤️', strength: '💪', dexterity: '🏃', wisdom: '🌙', intelligence: '📖', charisma: '🎶' };
const SLOT_LABEL = { weapon: 'Weapon', shield: 'Shield', head: 'Head', cape: 'Cape' };
const SLOT_EMPTY = { weapon: '⚔️', shield: '🛡️', head: '👑', cape: '🧣' };

// Read-only Hero sheet for the world: stats, gear, what to earn next. Customizing happens on the phone.
export function HeroMenu({ hero, code, onClose }) {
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
    strength: `${derived.damage} ATK · +${derived.jumpBoostPct}% Jump`,
    dexterity: `+${derived.speedBoostPct}% Spd · ${derived.townDashCd}s Dash`,
    wisdom: `${derived.abilityCd}s Nova · +${derived.novaShield} Shield`,
    intelligence: `${Math.round(derived.crit * 100)}% Crit${derived.pierce ? ' · Pierce' : ''}`,
    charisma: `${derived.reviveRate}× Revive · +${derived.novaHeal} Heal`,
  };

  return (
    <div className="scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="menu">
        <button type="button" className="menu-x" onClick={onClose} aria-label="Close hero menu">×</button>

        <div className="menu-stage">
          <Canvas
            shadows
            camera={{ position: [0, 0.45, 5.4], fov: 32 }}
            dpr={[1, 2]}
            gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08 }}
          >
            {/* Soft 3-point RPG studio lighting */}
            <hemisphereLight args={['#dbeafe', '#1e293b', 0.95]} />
            <directionalLight position={[3.5, 5.5, 4.5]} intensity={1.7} color="#fff7e6" castShadow shadow-mapSize={[512, 512]} />
            <directionalLight position={[-4, 2.5, -3]} intensity={0.9} color="#818cf8" />
            <directionalLight position={[0, 3, -5]} intensity={0.65} color="#ffd166" />

            <group position={[0, -0.95, 0]}>
              {/* Stone & gold RPG inspect pedestal */}
              <mesh position={[0, -0.09, 0]} receiveShadow>
                <cylinderGeometry args={[0.88, 0.98, 0.16, 32]} />
                <meshStandardMaterial color="#1e2948" metalness={0.45} roughness={0.38} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
                <ringGeometry args={[0.82, 0.89, 40]} />
                <meshStandardMaterial color="#ffd166" emissive="#f59e0b" emissiveIntensity={0.65} />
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

          <h3>Attributes &amp; Live Powers <small>🪙 {hero.ecus ?? 0} Écus</small></h3>
          <div className="tiles">
            {ATTRIBUTES.map((a) => (
              <div key={a} className="tile" title={`${ATTRIBUTE_INFO[a].sport} → ${attrEffect[a]}`}>
                <span className="tile-ico">{ICONS[a]}</span>
                <b>{hero[a]}</b>
                <small>{a.slice(0, 3).toUpperCase()}</small>
                <div className="bar"><i style={{ width: `${Math.min(100, hero[a] * 10)}%` }} /></div>
              </div>
            ))}
          </div>
          <ul className="attr-why">
            {ATTRIBUTES.map((a) => (
              <li key={a}><b>{ATTRIBUTE_INFO[a].short}</b> {ATTRIBUTE_INFO[a].sport} <span>→ {attrEffect[a]}</span></li>
            ))}
          </ul>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: '0.75rem', color: '#cbd5e1', marginTop: 2 }}>
            <span style={{ background: 'rgba(56,189,248,0.14)', border: '1px solid rgba(56,189,248,0.35)', borderRadius: 8, padding: '3px 8px' }}>
              💧 Mana {derived.mana}: +{derived.startShield} Start Shield · {derived.novaShots}-way Nova
            </span>
            <span style={{ background: 'rgba(74,222,128,0.14)', border: '1px solid rgba(74,222,128,0.35)', borderRadius: 8, padding: '3px 8px' }}>
              🍳 Cooking {derived.cooking}: +{derived.healOrb} Heal Orbs · +{derived.waveHealBonus} Wave Heal
            </span>
          </div>

          <h3>Equipped</h3>
          <div className="slots">
            {SLOTS.map((s) => {
              const item = GEAR_BY_ID[hero[s]];
              return (
                <div key={s} className={`slot ${item ? item.rarity : 'empty'}`}>
                  <span className="slot-icon">{item?.icon ?? SLOT_EMPTY[s]}</span>
                  <small>{SLOT_LABEL[s]}</small>
                  <b>{item?.name ?? 'Empty'}</b>
                </div>
              );
            })}
          </div>

          <h3>Next unlocks <small>{owned}/{GEAR.filter((g) => !g.price).length} collected</small></h3>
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
