import { useEffect, useRef, useState } from 'react';
import { BIOME_THEMES } from './DungeonArena.jsx';
import { fxBus, sfx } from './fx.js';
import { UPGRADES } from '../server/upgrades.js';

const isTouch = typeof window !== 'undefined' && ('ontouchstart' in window || window.matchMedia?.('(pointer: coarse)').matches);

export function bestWave(biome) {
  try { return Number(localStorage.getItem(`hh_best_${biome}`)) || 0; } catch { return 0; }
}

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
      <span className="ability-icon">✨</span>
      <span className="ability-label">{ready ? (isTouch ? 'Nova' : 'Nova · Space') : `${Math.ceil(cd)}s`}</span>
    </button>
  );
}

function UpgradePicker({ choices, onPick }) {
  useEffect(() => {
    const onKey = (e) => {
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
              <span className="pick-icon">{u.icon}</span>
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
        <p className="over-sub">{newBest ? '🏆 New personal best!' : `Personal best: wave ${best}`}</p>
        <div className="over-stats">
          <div><b>{state.wave}</b><span>Wave reached</span></div>
          <div><b>{state.score}</b><span>Score</span></div>
          <div><b>{me?.kills ?? 0}</b><span>Your defeats</span></div>
          <div><b>{(me?.dealt ?? 0).toLocaleString()}</b><span>Damage dealt</span></div>
        </div>
        {party.length > 1 && (
          <div className="over-party">
            {party.map(([id, h], i) => (
              <div key={id} className={id === myId ? 'mine' : ''}>
                <span><i style={{ background: h.color }} />{i === 0 ? '⭐ ' : ''}{h.name}</span>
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

export function DungeonHud({ state, myId, room, onLeave, muted, onToggleMute }) {
  const me = state.heroes[myId];
  const [banner, setBanner] = useState(null);
  const [flash, setFlash] = useState(0);
  const [hint, setHint] = useState(true);
  const [best, setBest] = useState(() => bestWave(state.biome));
  const bannerTimer = useRef();

  useEffect(() => {
    const id = setTimeout(() => setHint(false), 7000);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => fxBus.on((events) => {
    for (const e of events) {
      let b = null;
      if (e.t === 'wave') b = e.boss ? { big: '⚠️ Boss wave', small: `Wave ${e.w}`, tone: 'boss' } : { big: `Wave ${e.w}`, small: 'Stand still to shoot', tone: 'wave' };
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

      <div className="dhud-top">
        <div className="dhud-chip">
          <span className="dhud-biome">{BIOME_THEMES[state.biome]?.name || 'Dungeon'}</span>
          <span><b>Wave {state.wave}</b> · {state.status === 'active' ? `${enemiesLeft} left` : state.status === 'intermission' ? 'cleared' : 'ended'}</span>
        </div>
        <div className="dhud-chip score"><span>Score</span><b>{state.score}</b></div>
        <div className="dhud-actions">
          <button type="button" className="icon-btn" onClick={onToggleMute} aria-label={muted ? 'Unmute' : 'Mute'}>{muted ? '🔇' : '🔊'}</button>
          <button type="button" className="icon-btn" onClick={onLeave} aria-label="Back to town">🏠</button>
        </div>
      </div>

      {boss && (
        <div className="boss-bar">
          <span>{boss.hp < boss.maxHp / 2 ? '😡 Enraged Warlord' : '👑 Warlord'}</span>
          <Bar value={boss.hp} max={boss.maxHp} className="boss" />
        </div>
      )}

      {party.length > 1 && (
        <div className="party">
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

      {me && (
        <div className="dhud-bottom">
          <div className="me-card">
            <div className="me-row">
              <b>{me.name}</b>
              <span>{Math.ceil(me.hp)} / {me.maxHp}{me.shield > 0 ? ` · 🛡 ${Math.ceil(me.shield)}` : ''}</span>
            </div>
            <div className="me-hp">
              <Bar value={me.hp} max={me.maxHp} className={`hp${lowHp ? ' low' : ''}`} />
              {me.shield > 0 && <Bar value={me.shield} max={60} className="shield" />}
            </div>
            {Object.keys(owned).length > 0 && (
              <div className="owned">
                {Object.entries(owned).map(([k, n]) => (
                  <span key={k} title={UPGRADES[k]?.name}>{UPGRADES[k]?.icon}{n > 1 ? <sub>{n}</sub> : null}</span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <AbilityButton me={me} onCast={() => room.send('ability')} />
      {isTouch && <Joystick onDir={(dx, dz) => room.send('input', { dx, dz })} />}

      {hint && state.status !== 'gameover' && (
        <div className="controls-hint">
          {isTouch ? 'Drag the pad to dodge · let go to shoot · tap Nova to heal & blast' : 'WASD / arrows to dodge · stand still to auto-shoot · Space for Nova'}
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
