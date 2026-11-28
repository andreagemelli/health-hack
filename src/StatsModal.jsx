import { useState } from 'react';
import { BIOME_THEMES } from './DungeonArena.jsx';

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
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={{
          position: 'fixed',
          top: 140,
          right: 16,
          background: 'var(--paper)',
          color: 'var(--ink)',
          boxShadow: '0 4px 14px rgba(35, 50, 74, 0.14)',
        }}
      >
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
  { id: 'meadow', tag: 'Lv 1+ · Easy', desc: 'Sunlit clearing with bouncy Slimes and wooden cover.' },
  { id: 'crypt', tag: 'Lv 3+ · Normal', desc: 'Torch-lit stone crypt with Slimes, Goblins & Bosses.' },
  { id: 'volcano', tag: 'Lv 6+ · Hard', desc: 'Ember Caldera with faster enemies and central lava crag.' },
  { id: 'citadel', tag: 'Lv 10+ · Epic', desc: 'Astral Sanctum with frequent Boss waves and heavy loot.' },
];

export function DungeonPickerModal({ open, onClose, onJoin }) {
  const [partyCode, setPartyCode] = useState('');
  if (!open) return null;
  return (
    <div className="panel" style={{ top: '50%', transform: 'translate(-50%, -50%)', width: 'min(460px, calc(100vw - 24px))', zIndex: 25 }}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <strong>⚔️ Choose a Dungeon Instance</strong>
        <button type="button" onClick={onClose} style={{ flex: 'none', padding: '6px 12px' }}>Close</button>
      </div>
      <input
        value={partyCode}
        onChange={(e) => setPartyCode(e.target.value.toUpperCase().slice(0, 12))}
        placeholder="Optional Party Code (leave blank for public)"
      />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {BIOME_LIST.map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => onJoin(b.id, partyCode.trim())}
            style={{ textAlign: 'left', borderRadius: 14, padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 2 }}
          >
            <span><strong>{BIOME_THEMES[b.id].name}</strong> · <span style={{ opacity: 0.85, fontSize: '0.85rem' }}>{b.tag}</span></span>
            <span style={{ fontSize: '0.8rem', fontWeight: 400, opacity: 0.9 }}>{b.desc}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
