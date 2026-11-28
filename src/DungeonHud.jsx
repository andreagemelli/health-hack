import { useEffect, useRef, useState } from 'react';
import { BIOME_THEMES } from './DungeonArena.jsx';
import { fxBus, sfx } from './fx.js';
import { UPGRADES } from '../server/upgrades.js';
import { bestWave } from './progress.js';
import { Asterisk, Coins, Fire, Heart, House, Lightning, Shield, Sparkle, SpeakerHigh, SpeakerSlash, Star, Wind } from '@phosphor-icons/react';
import { GearIcon } from './icons.jsx';

const isTouch = typeof window !== 'undefined' && ('ontouchstart' in window || window.matchMedia?.('(pointer: coarse)').matches);

function Bar({ value, max, className = '' }) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return <div className={`gbar ${className}`}><i style={{ width: `${pct}%` }} /></div>;
}

// Virtual thumb-stick for phones: drag anywhere in the pad, input is sent only when the direction changes.
function Joystick({ onDir }) {
  const pad = useRef(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const lastSent = useRef('0,0');
  const send = (dx, dz) => {
    const key = `${dx.toFixed(1)},${dz.toFixed(1)}`;
    if (key === lastSent.current) return;
    lastSent.current = key;
    onDir(dx, dz);
  };
  const move = (e) => {
    const r = pad.current.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    let dx = (e.clientX - cx) / (r.width / 2);
    let dy = (e.clientY - cy) / (r.height / 2);
    const m = Math.hypot(dx, dy);
    if (m > 1) { dx /= m; dy /= m; }
    setKnob({ x: dx, y: dy });
    if (m < 0.2) send(0, 0);
    else send(dx, dy);
  };
  const end = () => {
    setKnob({ x: 0, y: 0 });
    send(0, 0);
  };
  return (
    <div
      ref={pad}
      className="joy"
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e); }}
      onPointerMove={(e) => { if (e.buttons || e.pointerType === 'touch') move(e); }}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div className="joy-knob" style={{ transform: `translate(${knob.x * 34}px, ${knob.y * 34}px)` }} />
    </div>
  );
}

function AbilityButton({ me, onCast }) {
  const cd = me?.cooldown ?? 0;
  const total = me?.abilityCd || 5;
  const ready = cd <= 0 && me?.alive;
  const pct = ready ? 100 : Math.round((1 - cd / total) * 100);
  return (
    <button
      type="button"
      className={`ability${ready ? ' ready' : ''}`}
      style={{ '--p': `${pct}%` }}
      disabled={!ready}
      onClick={onCast}
      aria-label="Cast Nova"
    >
      <span className="ability-icon"><Sparkle size={30} weight="fill" /></span>
      <span className="ability-label">{ready ? (isTouch ? 'Nova' : 'Nova · Space') : `${Math.ceil(cd)}s`}</span>
    </button>
  );
}

function UpgradePicker({ choices, onPick }) {
  useEffect(() => {
    // Brief grace window so 1/2/3 weapon-swap presses at wave-end don't accidentally pick an upgrade.
    const openedAt = performance.now();
    const onKey = (e) => {
      if (performance.now() - openedAt < 450) return;
      const i = ['1', '2', '3'].indexOf(e.key);
      if (i >= 0 && choices[i]) onPick(choices[i]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [choices, onPick]);
  return (
    <div className="pick-wrap">
      <div className="pick-title">Wave cleared! Choose a power-up</div>
      <div className="pick-cards">
        {choices.map((k, i) => {
          const u = UPGRADES[k];
          if (!u) return null;
          return (
            <button type="button" key={k} className="pick-card" style={{ animationDelay: `${i * 70}ms` }} onClick={() => onPick(k)}>
              <span className="pick-icon"><GearIcon name={u.icon} size={44} /></span>
              <strong>{u.name}</strong>
              <small>{u.desc}</small>
              {!isTouch && <kbd>{i + 1}</kbd>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function GameOver({ state, myId, best, onRestart, onLeave }) {
  const party = Object.entries(state.heroes).sort(([, a], [, b]) => b.kills - a.kills);
  const me = state.heroes[myId];
  const newBest = state.wave >= best && state.wave > 1;
  return (
    <div className="scrim over-scrim">
      <div className="over-card">
        <div className="over-kicker">{BIOME_THEMES[state.biome]?.name}</div>
        <h2>Run complete</h2>
        <p className="over-sub">{newBest ? 'New personal best!' : `Personal best: wave ${best}`}</p>
        <div className="over-stats">
          <div><b>{state.wave}</b><span>Wave reached</span></div>
          <div><b>{state.score}</b><span>Score</span></div>
          <div><b>{me?.kills ?? 0}</b><span>Your defeats</span></div>
          <div><b>{(me?.dealt ?? 0).toLocaleString()}</b><span>Damage dealt</span></div>
          <div className="over-ecus"><b><Coins size={20} weight="fill" /> {me?.earned ?? 0}</b><span>Écus earned for the Boutique</span></div>
        </div>
        {party.length > 1 && (
          <div className="over-party">
            {party.map(([id, h], i) => (
              <div key={id} className={id === myId ? 'mine' : ''}>
                <span><i style={{ background: h.color }} />{i === 0 && <Star size={12} weight="fill" />} {h.name}</span>
                <span>{h.kills} defeats · {h.dealt.toLocaleString()} dmg</span>
              </div>
            ))}
          </div>
        )}
        <p className="over-note">Rest up and come back stronger: your real-life habits grow your Hero between runs.</p>
        <div className="row">
          <button type="submit" onClick={onRestart} autoFocus>Run it back</button>
          <button type="button" onClick={onLeave}>Back to town</button>
        </div>
      </div>
    </div>
  );
}

// Laid out like the town HUD (unit frame top-left, system buttons top-right, controls strip at the bottom) so a run
// feels like part of the same game.
export function DungeonHud({ state, myId, room, onLeave, muted, onToggleMute, onDir, heroClass = 'Adventurer' }) {
  const me = state.heroes[myId];
  const [banner, setBanner] = useState(null);
  const [flash, setFlash] = useState(0);
  const [hint, setHint] = useState(true);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [best, setBest] = useState(() => bestWave(state.biome));
  const bannerTimer = useRef();

  const copyRunInvite = () => {
    const url = `${location.origin}/?dungeon=${state.biome}${state.partyCode ? `&party=${encodeURIComponent(state.partyCode)}` : ''}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setInviteCopied(true);
    setTimeout(() => setInviteCopied(false), 2000);
  };

  useEffect(() => {
    const id = setTimeout(() => setHint(false), 7000);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => fxBus.on((events) => {
    for (const e of events) {
      let b = null;
      if (e.t === 'wave') b = e.boss ? { big: 'Boss wave', small: `Wave ${e.w}`, tone: 'boss' } : { big: `Wave ${e.w}`, small: isTouch ? 'Tap Strike to attack' : 'Left-click or press J to strike', tone: 'wave' };
      if (e.t === 'clear') b = { big: 'Wave cleared!', small: `+${e.w * 2} bonus`, tone: 'clear' };
      if (e.t === 'down' && e.id === myId) b = { big: "You're down", small: 'An ally can revive you by standing close', tone: 'boss' };
      if (e.t === 'revive' && e.id === myId) b = { big: 'Back on your feet!', small: '', tone: 'clear' };
      if (e.t === 'hurt' && e.id === myId) setFlash((f) => f + 1);
      if (e.t === 'over') {
        const prev = bestWave(state.biome);
        if (e.w > prev) {
          try { localStorage.setItem(`hh_best_${state.biome}`, String(e.w)); } catch {}
        }
        setBest(Math.max(prev, e.w));
      }
      if (b) {
        clearTimeout(bannerTimer.current);
        setBanner({ ...b, id: Math.random() });
        bannerTimer.current = setTimeout(() => setBanner(null), 1900);
      }
    }
  }), [myId, state.biome]);

  const boss = Object.values(state.enemies).find((e) => e.kind === 'boss' && !(e.spawn > 0));
  const choices = me?.choices ? me.choices.split(',') : [];
  const owned = (me?.upgrades ? me.upgrades.split(',') : []).reduce((m, k) => ({ ...m, [k]: (m[k] || 0) + 1 }), {});
  const party = Object.entries(state.heroes);
  const lowHp = me?.alive && me.hp / Math.max(1, me.maxHp) < 0.3;
  const pick = (k) => room.send('upgrade', { kind: k });
  const enemiesLeft = Object.keys(state.enemies).length;

  return (
    <>
      {lowHp && <div className="vignette low" />}
      {flash > 0 && <div key={flash} className="vignette hit" />}

      <div className="unit-frame">
        <div className="unit-crest" style={{ '--tunic': me?.color || '#6366f1' }} title="Your Hero">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M12 2L4 5.5v6.2c0 5.1 3.4 9.5 8 10.8 4.6-1.3 8-5.7 8-10.8V5.5L12 2z" fill="rgba(255,255,255,0.7)" stroke="#4c44e0" strokeWidth="1.8" />
            <path d="M12 6.8l1.4 2.9 3.2.5-2.3 2.2.5 3.2L12 14.1l-2.8 1.5.5-3.2-2.3-2.2 3.2-.5L12 6.8z" fill="#ffb84d" />
          </svg>
          <b>{me?.level ?? 1}</b>
        </div>
        <div className="unit-info">
          <div className="unit-name-row">
            <strong>{me?.name || 'Hero'}</strong>
            <span className="unit-class">{heroClass}</span>
          </div>
          <Bar value={me?.hp ?? 0} max={me?.maxHp ?? 1} className={`hp${lowHp ? ' low' : ''}`} />
          {me?.shield > 0 && <Bar value={me.shield} max={60} className="shield" />}
          <div className="unit-stats">
            <span><Heart size={14} weight="fill" /> {Math.ceil(me?.hp ?? 0)} / {me?.maxHp ?? 0}</span>
            {me?.shield > 0 && <span><Shield size={14} weight="fill" /> {Math.ceil(me.shield)}</span>}
            {me?.biomeBuff && (
              <span className="mini-chip linked">
                {me.biomeBuff === 'sunwell' ? 'Sunwell +HP' : me.biomeBuff === 'sanctuary' ? 'Sanctuary 2× Nova' : me.biomeBuff === 'forge' ? 'Forge +35% ATK' : 'Astral +15% Spd'}
              </span>
            )}
            {party.length >= 2 && (
              <span className="mini-chip water">Co-op +15% ATK</span>
            )}
            {Object.entries(owned).map(([k, n]) => (
              <span key={k} className="mini-chip" title={UPGRADES[k]?.name}><GearIcon name={UPGRADES[k]?.icon} size={14} />{n > 1 ? ` ×${n}` : ''}</span>
            ))}
          </div>
        </div>
      </div>

      <div className="top-right-hud">
        <div className="sys-btns">
          <button type="button" className="rpg-icon-btn" onClick={onToggleMute} aria-label={muted ? 'Unmute' : 'Mute'} title={muted ? 'Unmute' : 'Mute'}>{muted ? <SpeakerSlash size={18} weight="bold" /> : <SpeakerHigh size={18} weight="bold" />}</button>
          <button type="button" className="rpg-icon-btn" onClick={onLeave} aria-label="Back to town" title="Back to town"><House size={18} weight="bold" /></button>
        </div>
        <div className="minimap-wrap dungeon-panel">
          <div className="zone-banner"><span className="zone-dot" />{BIOME_THEMES[state.biome]?.name || 'Dungeon'}</div>
          <div className="dungeon-wave"><b>Wave {state.wave}</b><span>{state.status === 'active' ? `${enemiesLeft} left` : state.status === 'intermission' ? 'cleared' : 'ended'}</span></div>
          <div className="dungeon-score"><span>Score</span><b>{state.score}</b></div>
          <div className="dungeon-score"><span>Écus</span><b><Coins size={16} weight="fill" /> {me?.earned ?? 0}</b></div>
          <button type="button" className="dungeon-invite-btn" onClick={copyRunInvite} title="Copy direct invite link for friends">
            {inviteCopied ? 'Invite link copied!' : state.partyCode ? `Invite · ${state.partyCode}` : 'Invite Friend'}
          </button>
        </div>
      </div>

      {boss && (
        <div className="boss-bar">
          <span>{boss.hp < boss.maxHp / 2 ? 'Enraged Warlord' : 'Warlord'}</span>
          <Bar value={boss.hp} max={boss.maxHp} className="boss" />
        </div>
      )}

      {party.length > 1 && (
        <div className="party" style={{ top: me?.shield > 0 ? 104 : 96 }}>
          {party.map(([id, h]) => (
            <div key={id} className={`party-row${h.alive ? '' : ' down'}`}>
              <i style={{ background: h.color }} />
              <span>{h.name}{id === myId ? ' (you)' : ''}</span>
              {h.alive ? <Bar value={h.hp} max={h.maxHp} className="mini" /> : <em>{h.revive > 0 ? 'reviving' : 'down'}</em>}
            </div>
          ))}
        </div>
      )}

      {banner && state.status !== 'gameover' && (
        <div key={banner.id} className={`banner ${banner.tone}`}>
          <strong>{banner.big}</strong>
          {banner.small && <span>{banner.small}</span>}
        </div>
      )}

      {state.status === 'intermission' && choices.length > 0 && (
        <UpgradePicker choices={choices} onPick={pick} />
      )}
      {state.status === 'intermission' && choices.length === 0 && (
        <div className="next-wave">Next wave in <b>{Math.ceil(state.countdown)}</b></div>
      )}

      <AbilityButton me={me} onCast={() => room.send('ability')} />
      {isTouch && <Joystick onDir={(dx, dy) => (onDir ? onDir(-dy, dx) : room.send('input', { dx, dz: dy }))} />}

      {state.status !== 'gameover' && (
        <div className="hotbar-wrap">
          {me?.combo >= 2 && (
            <div className="dungeon-tip" style={{ fontWeight: 800 }}>
              {me.combo === 3 ? <><Fire size={14} weight="fill" /> 3× finisher ready</> : <><Lightning size={14} weight="fill" /> {me.combo}× combo</>}
            </div>
          )}
          {hint && !me?.combo && (
            <div className="dungeon-tip">
              {me?.weaponKind === 'sword' ? 'Sword: Melee Cleave + 3-Hit Whirlwind · Dash-Strike (E)' : me?.weaponKind === 'bow' ? 'Bow: Fast Volley + Charged Pierce · Caltrop Dash (E)' : 'Staff: AoE Arcane Blast + Chain Lightning · Blink (E)'}
            </div>
          )}
          <nav className="hotbar" aria-label="Combat actions">
            {[
              { kind: 'sword', icon: 'Sword', lbl: 'Sword', k: '1' },
              { kind: 'bow', icon: 'Crosshair', lbl: 'Bow', k: '2' },
              { kind: 'staff', icon: 'MagicWand', lbl: 'Staff', k: '3' },
            ].map((w) => (
              <button
                key={w.kind}
                type="button"
                className={`hb-btn${(me?.weaponKind || 'sword') === w.kind ? ' active' : ''}`}
                onClick={() => { sfx('ui'); room.send('weapon', { kind: w.kind }); }}
              >
                <span className="hb-icon"><GearIcon name={w.icon} size={22} /></span>
                <span className="hb-lbl">{w.lbl}</span>
                {!isTouch && <kbd>{w.k}</kbd>}
              </button>
            ))}
            <button type="button" className="hb-btn" onClick={() => room.send('attack')}>
              <span className="hb-icon"><Asterisk size={22} weight="bold" /></span>
              <span className="hb-lbl">Strike</span>
              {!isTouch && <kbd>J</kbd>}
            </button>
            <button
              type="button"
              className={`hb-btn${me?.parryActive > 0 ? ' active' : ''}`}
              disabled={(me?.parryCd ?? 0) > 0 || !me?.alive}
              onClick={() => room.send('parry')}
            >
              <span className="hb-icon"><Shield size={22} weight="fill" /></span>
              <span className="hb-lbl">{(me?.parryCd ?? 0) > 0 ? `${Math.ceil(me.parryCd)}s` : 'Parry'}</span>
              {!isTouch && <kbd>Q</kbd>}
            </button>
            <button type="button" className="hb-btn" onClick={() => room.send('dash')}>
              <span className="hb-icon"><Wind size={22} weight="bold" /></span>
              <span className="hb-lbl">Dash</span>
              {!isTouch && <kbd>E</kbd>}
            </button>
          </nav>
          <div className="controls-strip">
            {isTouch ? 'Pad Move · Tap Strike · 1-3 Weapons · Parry reflects bolts' : 'WASD Move · Click / J Strike · 1/2/3 Weapons · Q Parry · E Dash · Space Nova · Right-Drag Orbit'}
          </div>
        </div>
      )}

      {state.status === 'gameover' && (
        <GameOver
          state={state}
          myId={myId}
          best={best}
          onRestart={() => { sfx('ui'); room.send('restart'); }}
          onLeave={onLeave}
        />
      )}
    </>
  );
}
