import { useState } from 'react';
import { BIOME_THEMES } from './DungeonArena.jsx';
import { bestWave } from './progress.js';
import { deriveHeroStats } from '../server/stats.js';
import { ArrowRight, Fire, Leaf, Skull, Sparkle, Sword, Trophy, UsersThree } from '@phosphor-icons/react';

const ATTR_META = [
  { key: 'strength', label: 'STR', hint: 'Gym · +ATK & Higher Jump' },
  { key: 'dexterity', label: 'DEX', hint: 'Cardio · +Speed & Faster Dash' },
  { key: 'constitution', label: 'CON', hint: 'Sport · +Max HP & Wave Heal' },
  { key: 'wisdom', label: 'WIS', hint: 'Rest/Calm · -Nova CD & +Shield' },
  { key: 'intelligence', label: 'INT', hint: 'Mind/Quiz · +Crit & Fire Rate' },
  { key: 'charisma', label: 'CHA', hint: 'Social · Faster Revive & Party Heal' },
];

export function StatsModal({ open, onClose, profile, heroes }) {
  if (!open) return null;

  const attrs = profile?.hero?.attributes || {};
  const level = profile?.hero?.level ?? 1;
  const xp = profile?.hero?.xp ?? 0;
  const streak = profile?.hero?.streak ?? 0;
  const mana = profile?.hero?.mana ?? 0;
  const cooking = profile?.hero?.cooking ?? 0;
  const derived = deriveHeroStats({ attributes: attrs, mana, cooking });
  const heroList = Object.entries(heroes || {});

  return (
    <div className="scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="rpg-modal">
        <button type="button" className="menu-x" onClick={onClose} aria-label="Close">×</button>
        <div className="rpg-modal-head">
          <strong><UsersThree size={20} weight="fill" /> Hero Stats &amp; Realm Roster</strong>
          <small>Level {level} · {xp} XP · {streak}-day streak · {mana} Mana · {cooking} Cooking</small>
        </div>

        <div className="rpg-callout" style={{ borderLeftColor: '#38bdf8', fontSize: '0.8rem' }}>
          <b>Active Powers:</b> {derived.maxHp} HP · {derived.damage} ATK · {Math.round(derived.crit * 100)}% Crit · {derived.abilityCd}s Nova ({derived.novaShots}-way, +{derived.novaShield} Shield, +{derived.novaHeal} Heal) · +{derived.startShield} Start Shield · +{derived.healOrb} Orbs · +{derived.speedBoostPct}% Speed · +{derived.jumpBoostPct}% Jump
        </div>

        <div className="rpg-stat-grid">
          {ATTR_META.map((a) => {
            const val = attrs[a.key] ?? 0;
            return (
              <div key={a.key} className="rpg-stat-card">
                <div className="rpg-stat-top">
                  <span>{a.label}</span>
                  <b>{val}</b>
                </div>
                <div className="bar"><i style={{ width: `${Math.min(100, val * 10)}%` }} /></div>
                <small>{a.hint}</small>
              </div>
            );
          })}
        </div>

        <h3 className="rpg-subhead">Online in Realm ({heroList.length})</h3>
        <div className="rpg-roster">
          {heroList.map(([id, h]) => (
            <div key={id} className="rpg-roster-row">
              <span>
                <i style={{ background: h.color || '#6fa8dc' }} />
                <b>{h.name}</b>{h.synthetic ? <em className="synth-tag">NPC</em> : null}
              </span>
              <small>Lv{h.level ?? 1} · {(h.steps ?? 0).toLocaleString()} steps · {h.mana ?? 0} Mana</small>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const BIOME_LIST = [
  {
    id: 'meadow', level: 1, tag: 'Easy',
    icon: Leaf, accent: '#17784e', soft: '#e6f7ee', border: '#b6e3c8',
    mechanic: 'Healing Sunwells',
    desc: 'Sunlit enchanted glade with mossy runestones and emerald Sunwells that restore HP.',
  },
  {
    id: 'crypt', level: 3, tag: 'Normal',
    icon: Skull, accent: '#4c44e0', soft: '#efedff', border: '#d4cffc',
    mechanic: 'Spike Traps & 2× Nova',
    desc: 'Gothic catacomb with a central Sanctuary (2× Nova charge) and iron spike grates.',
  },
  {
    id: 'volcano', level: 6, tag: 'Hard',
    icon: Fire, accent: '#b45309', soft: '#fff1e6', border: '#fcd5b5',
    mechanic: 'Lava Geysers & +35% Forge',
    desc: 'Obsidian forge over molten lava. Hold the central crag for +35% ATK while dodging geysers.',
  },
  {
    id: 'citadel', level: 10, tag: 'Epic',
    icon: Sparkle, accent: '#0369a1', soft: '#e6f4ff', border: '#bae0ff',
    mechanic: 'Warp Portals & Starfall',
    desc: 'Floating starlight observatory with low-gravity haste, linked Warp Portals, and Starfall beams.',
  },
];

export function DungeonPickerModal({ open, level = 1, onClose, onJoin }) {
  const [partyCode, setPartyCode] = useState('');
  if (!open) return null;
  return (
    <div className="scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="picker">
        <button type="button" className="menu-x" onClick={onClose} aria-label="Close">×</button>
        <div className="picker-head">
          <span className="picker-emblem" aria-hidden="true"><Sword size={22} weight="fill" /></span>
          <div>
            <strong>Choose a Dungeon</strong>
            <small>Co-op waves below Lutèce. Your Hero&apos;s real-life Attributes set your HP, attack, and speed.</small>
          </div>
        </div>

        <div className="picker-party">
          <UsersThree size={18} weight="fill" />
          <input
            value={partyCode}
            onChange={(e) => setPartyCode(e.target.value.toUpperCase().slice(0, 12))}
            placeholder="Optional party code — share it with friends to join the same run"
            aria-label="Party code"
          />
        </div>

        <div className="biomes">
          {BIOME_LIST.map((b) => {
            const theme = BIOME_THEMES[b.id];
            const best = bestWave(b.id);
            const stretch = level < b.level;
            const Icon = b.icon;
            return (
              <button
                key={b.id}
                type="button"
                className="biome"
                style={{ '--b-accent': b.accent, '--b-soft': b.soft, '--b-border': b.border }}
                onClick={() => onJoin(b.id, partyCode.trim())}
              >
                <span className="biome-top">
                  <span className="biome-ico"><Icon size={18} weight="fill" /></span>
                  <strong>{theme.name}</strong>
                  <span className="biome-tag">{b.tag} · Lv {b.level}+</span>
                </span>
                <span className="biome-desc">{b.desc}</span>
                <span className="biome-chips">
                  <span className="biome-mech">{b.mechanic}</span>
                  {stretch && <span className="biome-warn">Stretch at Lv {level} · bring friends</span>}
                </span>
                <span className="biome-foot">
                  <span className="biome-best">
                    {best > 0 ? <><Trophy size={14} weight="fill" /> Best: Wave {best}</> : 'Not cleared yet'}
                  </span>
                  <span className="biome-go">Enter <ArrowRight size={14} weight="bold" /></span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
