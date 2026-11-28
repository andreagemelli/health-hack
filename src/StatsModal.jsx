import { useState } from 'react';
import { BIOME_THEMES } from './DungeonArena.jsx';
import { bestWave } from './DungeonHud.jsx';

const ATTR_META = [
  { key: 'strength', label: 'STR', hint: 'Gym & strength' },
  { key: 'dexterity', label: 'DEX', hint: 'Cardio & steps' },
  { key: 'constitution', label: 'CON', hint: 'Any sport' },
  { key: 'wisdom', label: 'WIS', hint: 'Long Rest & calm' },
  { key: 'intelligence', label: 'INT', hint: 'Mind & quiz' },
  { key: 'charisma', label: 'CHA', hint: 'With others' },
];

export function StatsModal({ profile, heroes }) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button type="button" className="tool-btn" onClick={() => setOpen(true)}>
        🛡️ Stats &amp; Players
      </button>
    );
  }

  const attrs = profile?.hero?.attributes || {};
  const level = profile?.hero?.level ?? 1;
  const xp = profile?.hero?.xp ?? 0;
  const streak = profile?.hero?.streak ?? 0;
  const mana = profile?.hero?.mana ?? 0;
  const heroList = Object.entries(heroes || {});

  return (
    <div className="panel" style={{ top: '50%', transform: 'translate(-50%, -50%)', width: 'min(480px, calc(100vw - 24px))', maxHeight: '82vh', overflowY: 'auto', zIndex: 25 }}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <strong>🛡️ Hero Stats &amp; Online Players</strong>
        <button type="button" onClick={() => setOpen(false)} style={{ flex: 'none', padding: '6px 12px' }}>Close</button>
      </div>

      <div style={{ background: 'var(--soft)', borderRadius: 12, padding: 10, fontSize: '0.9rem' }}>
        <strong>Level {level}</strong> · {xp} XP · 🔥 {streak}d streak · 💧 Mana {mana}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {ATTR_META.map((a) => {
          const val = attrs[a.key] ?? 0;
          return (
            <div key={a.key} style={{ background: '#f8fafc', border: '1px solid var(--soft)', borderRadius: 10, padding: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '0.88rem' }}>
                <span>{a.label}</span>
                <span>{val}</span>
              </div>
              <div style={{ height: 5, background: '#e2e8f0', borderRadius: 4, margin: '4px 0', overflow: 'hidden' }}>
                <div style={{ width: `${Math.min(100, val * 10)}%`, height: '100%', background: 'var(--accent)' }} />
              </div>
              <div style={{ fontSize: '0.75rem', opacity: 0.7 }}>{a.hint}</div>
            </div>
          );
        })}
      </div>

      <strong style={{ marginTop: 4 }}>Online in Town ({heroList.length})</strong>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.85rem' }}>
        {heroList.map(([id, h]) => (
          <div key={id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--soft)', borderRadius: 10, padding: '6px 10px' }}>
            <span>
              <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', background: h.color, marginRight: 6 }} />
              <b>{h.name}</b>{h.synthetic ? ' (Synth)' : ''}
            </span>
            <span>Lv{h.level ?? 1} · 👣 {(h.steps ?? 0).toLocaleString()} · 💧 {h.mana ?? 0}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const BIOME_LIST = [
  { id: 'meadow', level: 1, tag: 'Easy', desc: 'Sunlit clearing with bouncy Slimes and wooden cover.' },
  { id: 'crypt', level: 3, tag: 'Normal', desc: 'Torch-lit stone crypt with Slimes, Goblins & a Warlord every 3rd wave.' },
  { id: 'volcano', level: 6, tag: 'Hard', desc: 'Ember Caldera: faster enemies around a central lava crag.' },
  { id: 'citadel', level: 10, tag: 'Epic', desc: 'Astral Citadel: a Warlord every other wave.' },
];

export function DungeonPickerModal({ open, level = 1, onClose, onJoin }) {
  const [partyCode, setPartyCode] = useState('');
  if (!open) return null;
  return (
    <div className="scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="picker">
        <div className="picker-head">
          <div>
            <strong>⚔️ Choose a Dungeon</strong>
            <small>Pure play with friends. Your Hero's real-life Attributes set your HP, damage and speed.</small>
          </div>
          <button type="button" className="menu-x" onClick={onClose} aria-label="Close">×</button>
        </div>
        <input
          value={partyCode}
          onChange={(e) => setPartyCode(e.target.value.toUpperCase().slice(0, 12))}
          placeholder="Party code (optional: share it to play together)"
        />
        <div className="biomes">
          {BIOME_LIST.map((b) => {
            const theme = BIOME_THEMES[b.id];
            const best = bestWave(b.id);
            const stretch = level < b.level;
            return (
              <button
                key={b.id}
                type="button"
                className="biome"
                style={{ '--bg': theme.floor, '--glow': theme.torch, '--wall': theme.bg }}
                onClick={() => onJoin(b.id, partyCode.trim())}
              >
                <span className="biome-top">
                  <strong>{theme.name}</strong>
                  <span className="biome-tag">{b.tag} · Lv {b.level}+</span>
                </span>
                <span className="biome-desc">{b.desc}</span>
                <span className="biome-foot">
                  {best > 0 ? <span>🏆 Best: wave {best}</span> : <span>Not cleared yet</span>}
                  {stretch && <span className="biome-warn">A stretch at Lv {level}: bring friends</span>}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
