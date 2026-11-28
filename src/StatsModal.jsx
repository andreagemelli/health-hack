import { useEffect, useState } from 'react';
import { BIOME_THEMES } from './DungeonArena.jsx';
import { bestWave } from './progress.js';
import { deriveHeroStats } from '../server/stats.js';
import { Check, Copy, Shuffle, Sword, Trophy, UsersThree } from '@phosphor-icons/react';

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
              <small>Lv {h.level ?? 1} · {(h.steps ?? 0).toLocaleString()} steps · {h.mana ?? 0} Mana</small>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const BIOME_LIST = [
  { id: 'meadow', level: 1, tag: 'Easy', mechanic: 'Healing Sunwells', desc: 'Sunlit enchanted glade with mossy runestones and emerald Sunwells that restore HP.' },
  { id: 'crypt', level: 3, tag: 'Normal', mechanic: 'Spike Traps & 2× Nova', desc: 'Gothic catacomb with a central Sanctuary (2× Nova charge) and iron spike grates that hurt foes too.' },
  { id: 'volcano', level: 6, tag: 'Hard', mechanic: 'Lava Geysers & +35% Forge', desc: 'Obsidian forge over molten lava. Fight near the central crag for +35% ATK while dodging geysers.' },
  { id: 'citadel', level: 10, tag: 'Epic', mechanic: 'Warp Portals & Starfall', desc: 'Floating starlight observatory with low-gravity haste, linked Warp Portals, and orbital Starfall beams.' },
];

const PARTY_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const makePartyCode = () => Array.from({ length: 5 }, () => PARTY_CHARS[Math.floor(Math.random() * PARTY_CHARS.length)]).join('');

export function DungeonPickerModal({ open, level = 1, onClose, onJoin }) {
  const [partyCode, setPartyCode] = useState('');
  const [openRuns, setOpenRuns] = useState([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    const poll = () => fetch('/api/dungeon/open')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (alive && Array.isArray(d?.runs)) setOpenRuns(d.runs); })
      .catch(() => {});
    poll();
    const id = setInterval(poll, 2500);
    return () => { alive = false; clearInterval(id); };
  }, [open]);

  if (!open) return null;

  const copyInvite = (biomeId = 'meadow') => {
    const code = partyCode.trim() || makePartyCode();
    if (!partyCode.trim()) setPartyCode(code);
    const url = `${location.origin}/?dungeon=${biomeId}&party=${encodeURIComponent(code)}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="picker">
        <div className="picker-head">
          <div>
            <strong><Sword size={20} weight="fill" /> Choose a Dungeon</strong>
            <small>Solo or co-op (up to 8 Heroes · +15% Party Synergy ATK with friends).</small>
          </div>
          <button type="button" className="menu-x" onClick={onClose} aria-label="Close">×</button>
        </div>

        {/* Live Co-op Lobby: 1-click join any active run */}
        <div className="coop-box">
          <div className="coop-head">
            <span><UsersThree size={15} weight="fill" /> Play with Friends</span>
            <small>{openRuns.length ? `${openRuns.length} active ${openRuns.length === 1 ? 'run' : 'runs'}` : 'Share a link or join live'}</small>
          </div>

          {openRuns.length > 0 && (
            <div className="open-runs">
              {openRuns.map((r, i) => (
                <div key={`${r.biome}-${r.partyCode}-${i}`} className="open-run-row">
                  <div>
                    <strong>{BIOME_THEMES[r.biome]?.name || r.biome}</strong>
                    <small>
                      Wave {r.wave} · {r.players.slice(0, 3).join(', ')}{r.count > 3 ? ` +${r.count - 3}` : ''} ({r.count}/{r.maxClients})
                      {r.partyCode ? ` · Code ${r.partyCode}` : ''}
                    </small>
                  </div>
                  <button type="button" className="join-run-btn" onClick={() => onJoin(r.biome, r.partyCode)}>
                    Join
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="coop-controls">
            <input
              value={partyCode}
              onChange={(e) => setPartyCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12))}
              placeholder="Party code (blank = open lobby)"
            />
            <button
              type="button"
              className="coop-btn"
              onClick={() => setPartyCode(makePartyCode())}
              title="Generate a private party code"
            >
              <Shuffle size={15} weight="bold" /> New
            </button>
            <button
              type="button"
              className="coop-btn accent"
              onClick={() => copyInvite('crypt')}
              title="Copy direct invite link for friends"
            >
              {copied ? <><Check size={15} weight="bold" /> Copied</> : <><Copy size={15} weight="bold" /> Invite</>}
            </button>
          </div>
        </div>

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
                style={{ '--bg': theme.cardBg || theme.bg, '--glow': theme.torch, '--wall': theme.bg }}
                onClick={() => onJoin(b.id, partyCode.trim())}
              >
                <span className="biome-top">
                  <strong>{theme.name}</strong>
                  <span className="biome-tag">{b.tag} · Lv {b.level}+</span>
                </span>
                <span className="biome-desc">{b.desc}</span>
                <span className="biome-foot">
                  <span>{b.mechanic}</span>
                  {best > 0 ? <span><Trophy size={13} weight="fill" /> Best: wave {best}</span> : <span>Not cleared yet</span>}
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
