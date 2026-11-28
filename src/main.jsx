import { Component, StrictMode, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { Client } from '@colyseus/sdk';
import { resolveCollision } from '../server/collision.js';
import { DungeonArena, BIOME_THEMES } from './DungeonArena.jsx';
import { StatsModal, DungeonPickerModal } from './StatsModal.jsx';
import { GEAR, TUNICS, isUnlocked } from '../server/gear.js';
import { ATTRIBUTES, XP_PER_LEVEL } from '../server/hero.js';
import { HeroMenu } from './HeroMenu.jsx';
import { DemoModal } from './DemoModal.jsx';
import { DungeonHud } from './DungeonHud.jsx';
import { TownWorld } from './TownWorld.jsx';
import { WorldMinimap } from './WorldMinimap.jsx';
import { fxBus, isMuted, playFxSounds, setMuted, sfx } from './fx.js';

const wsUrl = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`;
const COLORS = TUNICS;
const CODE_RE = /^[A-HJ-NP-Z2-9]{5}$/;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // matches server/ingest.js CODE

// The pairing code the Companion uses. Kept in this browser so a reload keeps the same Hero link.
function pairingCode() {
  try {
    const saved = localStorage.getItem('pairingCode');
    if (saved) return saved;
  } catch {}
  const code = Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
  try { localStorage.setItem('pairingCode', code); } catch {}
  return code;
}

// ---------- RPG Modals (Unified dark-fantasy glassmorphic style) ----------
function TownQuizModal({ open, onClose, code }) {
  const [round, setRound] = useState(null);
  const [picked, setPicked] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!open) return;
    let alive = true;
    const tick = () => fetch(`/api/quiz?code=${encodeURIComponent(code)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((r) => { if (alive) { setRound(r); setErr(''); } })
      .catch(() => { if (alive) setErr('Quiz herald is catching their breath…'); });
    tick();
    const id = setInterval(tick, 1800);
    return () => { alive = false; clearInterval(id); };
  }, [open, code]);

  if (!open) return null;

  const answer = (choice) => {
    if (!round?.id) return;
    setPicked({ id: round.id, choice });
    fetch('/api/quiz/answer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, id: round.id, choice }),
    }).catch(() => {});
  };

  const options = Array.isArray(round?.options) ? round.options : [];
  const mine = (picked && round && picked.id === round.id) ? picked.choice : (round?.mine ?? null);

  return (
    <div className="scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="rpg-modal">
        <button type="button" className="menu-x" onClick={onClose} aria-label="Close">×</button>
        <div className="rpg-modal-head">
          <strong>🧠 Realm Trivia Quiz</strong>
          <small>Answer together to grow Intelligence (INT)</small>
        </div>
        {err ? <p className="rpg-note">{err}</p> : !round ? <p className="rpg-note">Summoning question…</p> : (
          <>
            <p className="quiz-meta">{round.open ? `${round.secondsLeft ?? 0}s left` : 'Answer revealed'} · {round.players ?? 0} answering</p>
            <p className="quiz-q">{round.question || 'Preparing next round…'}</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {options.map((o, i) => (
                <button
                  key={i}
                  type="button"
                  disabled={!round.open || mine !== null}
                  className={`quiz-opt dark${mine === i ? ' picked' : ''}${!round.open && round.answer === i ? ' right' : ''}`}
                  onClick={() => answer(i)}
                >
                  {o}
                </button>
              ))}
            </div>
            {!round.open && round.fact && <p className="rpg-callout">{round.fact}</p>}
          </>
        )}
      </div>
    </div>
  );
}

function QuestModal({ open, onClose, code, room }) {
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const logCheckin = async (type, label) => {
    setBusy(true);
    setStatus('Logging…');
    try {
      // No Companion code: the room check-in is the only path (the server credits Mana once).
      if (type === 'water' && !code) {
        if (!room) throw new Error('offline');
        room.send('checkin', { kind: 'water' });
        setStatus('💧 +1 Water Mana gained!');
        return;
      }
      // With a code, the activity route alone credits water Mana, so it is never counted twice.
      const r = await fetch(`/api/companion/${encodeURIComponent(code)}/activity`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type }),
      });
      if (r.ok) {
        const data = await r.json();
        if (type === 'water') setStatus(data.counted ? '💧 +1 Water Mana gained!' : 'Hydration logged — daily cap reached (rest counts too!).');
        else setStatus(data.counted ? `✨ ${label} logged! Your Hero grows stronger.` : `Logged ${label} — daily cap reached (rest counts too!).`);
      } else {
        setStatus(type === 'water' ? 'Could not log water — try again in a moment.' : 'Bind your Companion code to record full activity XP.');
      }
    } catch {
      setStatus('Could not reach the guild server.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="rpg-modal">
        <button type="button" className="menu-x" onClick={onClose} aria-label="Close">×</button>
        <div className="rpg-modal-head">
          <strong>📜 Daily Prevention Quests</strong>
          <small>Steady habits grow your Hero — rest days count too.</small>
        </div>
        <div className="rpg-callout" style={{ borderLeftColor: '#34d399' }}>
          <div style={{ fontWeight: 700 }}>Just-Right Daily Check-ins</div>
          <p style={{ margin: '4px 0 0', fontSize: '0.84rem', opacity: 0.85 }}>
            Hydrate, breathe, or move at your own pace. Consistency beats raw volume.
          </p>
        </div>
        <div className="rpg-quest-actions">
          <button type="button" disabled={busy} onClick={() => logCheckin('water', 'Hydration')}>💧 + Water (Mana)</button>
          <button type="button" disabled={busy} onClick={() => logCheckin('meditate', 'Mindfulness')}>🧘 + Mind (WIS)</button>
          <button type="button" disabled={busy} onClick={() => logCheckin('walk', 'Brisk Walk')}>👣 + Walk (DEX)</button>
          <button type="button" disabled={busy} onClick={() => logCheckin('rest', 'Rest Day')}>🌙 + Rest (WIS)</button>
        </div>
        {status && <p className="rpg-status">{status}</p>}
      </div>
    </div>
  );
}

function GusDialogModal({ open, onClose }) {
  const [text, setText] = useState('');
  const [reply, setReply] = useState('Welcome to the Hearth & Kettle, traveler! Pull up a stool, hydrate, and tell me how your day is going.');
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const ask = async (e) => {
    e.preventDefault();
    if (!text.trim() || loading) return;
    // Hand keyboard focus back to the game so WASD/Space work without a click.
    document.activeElement?.blur?.();
    setLoading(true);
    setReply('…');
    try {
      const r = await fetch('/api/npc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text }),
      });
      setReply((await r.json()).reply || 'Gus smiles warmly and slides you a mug of herbal tea.');
    } catch {
      setReply('Gus is busy with another guest, try again in a moment.');
    } finally {
      setLoading(false);
    }
    setText('');
  };

  return (
    <div className="scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="rpg-modal" onSubmit={ask}>
        <button type="button" className="menu-x" onClick={onClose} aria-label="Close">×</button>
        <div className="rpg-modal-head">
          <strong>🍺 Gus, Innkeeper of Hearth &amp; Kettle</strong>
          <small>Tavern keeper &amp; friendly realm guide</small>
        </div>
        <p className="rpg-callout" style={{ borderLeftColor: '#f59e0b' }}>{reply}</p>
        <div className="row">
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask Gus anything…" maxLength={300} autoFocus />
          <button type="submit" style={{ flex: 'none', padding: '10px 20px' }} disabled={loading}>Say</button>
        </div>
      </form>
    </div>
  );
}

function CompanionModal({ open, onClose, code, linked, onBind }) {
  if (!open) return null;
  return (
    <div className="scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="rpg-modal">
        <button type="button" className="menu-x" onClick={onClose} aria-label="Close">×</button>
        <div className="rpg-modal-head">
          <strong>📱 Companion Link</strong>
          <small>Connect your phone to stream real-life steps, sleep &amp; gear</small>
        </div>
        <div className="rpg-callout" style={{ borderLeftColor: linked ? '#4ade80' : '#ffd166' }}>
          <div style={{ fontSize: '0.82rem', opacity: 0.78 }}>Active Pairing Code</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 900, letterSpacing: '0.16em', color: '#ffd166' }}>
            {code} {linked && <span style={{ fontSize: '0.78rem', color: '#4ade80', letterSpacing: 0 }}>● LINKED</span>}
          </div>
        </div>
        <form className="row" onSubmit={(e) => { onBind(e); onClose(); }}>
          <input name="code" placeholder="Enter 5-letter phone code" maxLength={5} autoCapitalize="characters" />
          <button type="submit" style={{ flex: 'none', padding: '10px 20px' }}>Bind</button>
        </form>
      </div>
    </div>
  );
}

// Celebrates what the phone just did: a level-up or a freshly unlocked piece of gear.
function useProgressToast(me) {
  const [text, setText] = useState('');
  const prev = useRef(null);
  useEffect(() => {
    if (!me) return;
    const sheet = { level: me.level, attributes: Object.fromEntries(ATTRIBUTES.map((a) => [a, me[a]])) };
    const owned = new Set(GEAR.filter((g) => isUnlocked(g, sheet)).map((g) => g.id));
    const old = prev.current;
    prev.current = { level: me.level, owned };
    if (!old) return;
    const fresh = GEAR.filter((g) => owned.has(g.id) && !old.owned.has(g.id));
    const msg = me.level > old.level ? `Level up! Lv ${me.level}` : fresh.length ? `Unlocked: ${fresh.map((g) => `${g.icon} ${g.name}`).join(', ')}` : '';
    if (!msg) return;
    setText(msg);
    const id = setTimeout(() => setText(''), 4000);
    return () => clearTimeout(id);
  }, [me?.level, ...ATTRIBUTES.map((a) => me?.[a])]);
  return text;
}

// Town chat: talk to other players, and name Gus to get an answer from the innkeeper.
function ChatBox({ room }) {
  const [lines, setLines] = useState([]);
  const [text, setText] = useState('');
  useEffect(() => room.onMessage('chat', (m) => setLines((l) => [...l.slice(-7), { ...m, k: Math.random() }])), [room]);
  const send = (e) => {
    e.preventDefault();
    if (text.trim()) room.send('chat', { text });
    setText('');
    // give the keyboard back to the game so WASD/Space work without a click
    document.activeElement?.blur?.();
  };
  return (
    <form className="chat" onSubmit={send}>
      <div className="chat-log">
        {lines.map((l) => <p key={l.k} className={l.system ? 'sys' : l.npc ? 'npc' : l.id === room.sessionId ? 'me' : ''}><b>{l.name}:</b> {l.text}</p>)}
      </div>
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Say hi, or ask Gus…" maxLength={140} aria-label="Chat" />
    </form>
  );
}

function App() {
  const saved = (() => {
    try { return JSON.parse(localStorage.getItem('health_hack_hero') || 'null'); } catch { return null; }
  })();
  const hasStoredToken = (() => {
    try { return Boolean(saved?.name && localStorage.getItem('health_hack_token')); } catch { return false; }
  })();

  const [room, setRoom] = useState(null);
  const [heroes, setHeroes] = useState({});
  const [dungeonRoom, setDungeonRoom] = useState(null);
  const [dungeonState, setDungeonState] = useState(null);
  const [activeModal, setActiveModal] = useState(null); // null | 'hero' | 'dungeon' | 'quest' | 'stats' | 'demo' | 'gus' | 'quiz' | 'companion'
  const [emote, setEmote] = useState('');
  useEffect(() => {
    if (!emote) return;
    const t = setTimeout(() => setEmote(''), 2000);
    return () => clearTimeout(t);
  }, [emote]);

  const dungeonYawRef = useRef(0);
  const dungeonDirRef = useRef({ dx: 0, dz: 0 }); // the direction we're asking the dungeon server to move us
  const myPosRef = useRef({ x: 0, z: 0 });
  const yawRef = useRef(0);
  const [authMode, setAuthMode] = useState('register');
  const [name, setName] = useState(saved?.name || '');
  const [password, setPassword] = useState('');
  const [color, setColor] = useState(saved?.color || COLORS[0]);
  const [focus, setFocus] = useState(saved?.focus || 'cardio');
  const [sleep, setSleep] = useState(saved?.sleep || 'steady');
  const [starterHero, setStarterHero] = useState(null);
  const [error, setError] = useState('');
  const [code, setCode] = useState(pairingCode);
  const [player] = useState(() => saved?.player
    || Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''));
  const joining = useRef(false);
  const mine = room && heroes[room.sessionId];
  const toast = useProgressToast(mine);
  const [entering, setEntering] = useState(null);
  const [connecting, setConnecting] = useState(hasStoredToken);
  const [flashMsg, setFlashMsg] = useState('');
  const [muted, setMutedState] = useState(isMuted);
  const toggleMute = () => { setMuted(!muted); setMutedState(!muted); };

  useEffect(() => {
    if (!flashMsg) return;
    const id = setTimeout(() => setFlashMsg(''), 3500);
    return () => clearTimeout(id);
  }, [flashMsg]);

  const bindCode = (e) => {
    e.preventDefault();
    const next = new FormData(e.target).get('code').toString().trim().toUpperCase();
    if (!CODE_RE.test(next)) return;
    room?.send('bind', { code: next });
    try { localStorage.setItem('pairingCode', next); } catch {}
    setCode(next);
    e.target.reset();
    setFlashMsg(`Companion bound to ${next}`);
  };

  const profile = mine ? {
    hero: {
      level: mine.level || 1,
      xp: mine.xp || 0,
      mana: mine.mana || 0,
      cooking: mine.cooking || 0,
      attributes: Object.fromEntries(ATTRIBUTES.map((a) => [a, mine[a] || 0])),
    },
  } : null;

  const keysRef = useRef(new Set());
  const clickTargetRef = useRef(null);

  useEffect(() => {
    if (!room || dungeonRoom) return;
    const keys = keysRef.current;
    keys.clear();
    let spaceRelease;
    const onKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      const k = e.key.toLowerCase();
      if (k === 'escape') {
        setActiveModal(null);
        return;
      }
      if (k === 'c') { setActiveModal((m) => (m === 'hero' ? null : 'hero')); return; }
      if (k === 'm') { setActiveModal((m) => (m === 'dungeon' ? null : 'dungeon')); return; }
      if (k === 'q') { setActiveModal((m) => (m === 'quest' ? null : 'quest')); return; }
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', ' ', 'e'].includes(k)) {
        if (k === ' ') {
          e.preventDefault();
          clearTimeout(spaceRelease);
        }
        keys.add(k);
      } else if (k === '1') {
        setEmote('👋 Hey!');
      } else if (k === '2') {
        setEmote('🎉 Let\'s go!');
      } else if (k === '3') {
        setEmote('❤️ GG!');
      } else if (k === '4') {
        setEmote('💤 Resting');
      }
    };
    const onKeyUp = (e) => {
      const k = e.key.toLowerCase();
      if (k === ' ') {
        clearTimeout(spaceRelease);
        spaceRelease = setTimeout(() => keys.delete(' '), 50);
      } else keys.delete(k);
    };
    const onBlur = () => keys.clear();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      clearTimeout(spaceRelease);
      keys.clear();
    };
  }, [room, dungeonRoom]);

  const localControl = room && !dungeonRoom ? {
    keysRef,
    yawRef,
    clickTargetRef,
    onSendMove: (pos) => room.send('move', pos),
  } : null;

  // Same controls as in town: WASD / stick move relative to the camera you orbit, E dashes.
  const sendDungeonDir = (fwd, right) => {
    if (!dungeonRoom) return;
    let dx = 0;
    let dz = 0;
    if (fwd !== 0 || right !== 0) {
      const yaw = dungeonYawRef.current || 0;
      const mag = Math.max(1, Math.hypot(fwd, right));
      const nf = fwd / mag;
      const nr = right / mag;
      dx = -Math.sin(yaw) * nf + Math.cos(yaw) * nr;
      dz = -Math.cos(yaw) * nf - Math.sin(yaw) * nr;
    }
    dungeonDirRef.current = { dx, dz };
    dungeonRoom.send('input', { dx, dz });
  };

  useEffect(() => {
    if (!dungeonRoom) return;
    const keys = new Set();
    const keyAxes = () => {
      let fwd = 0;
      let right = 0;
      if (keys.has('w') || keys.has('arrowup')) fwd += 1;
      if (keys.has('s') || keys.has('arrowdown')) fwd -= 1;
      if (keys.has('a') || keys.has('arrowleft')) right -= 1;
      if (keys.has('d') || keys.has('arrowright')) right += 1;
      return [fwd, right];
    };
    const sendInput = () => sendDungeonDir(...keyAxes());
    // Orbiting the camera while holding a key turns the walk with it, like in town.
    let lastYaw = dungeonYawRef.current;
    const yawTimer = setInterval(() => {
      if (keys.size && Math.abs(dungeonYawRef.current - lastYaw) > 0.03) sendInput();
      lastYaw = dungeonYawRef.current;
    }, 100);
    const onKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        if (!keys.has(k)) { keys.add(k); sendInput(); }
      } else if (k === ' ') {
        e.preventDefault();
        if (!e.repeat) dungeonRoom.send('ability');
      } else if (k === 'e' || k === 'shift') {
        dungeonRoom.send('dash');
      } else if (k === 'q') {
        if (!e.repeat) dungeonRoom.send('parry');
      } else if (k === 'j') {
        dungeonRoom.send('attack');
      } else if (k === '1' || k === '2' || k === '3') {
        // Only switch weapons when not in upgrade-picker intermission
        const picking = Boolean(dungeonRoom.state?.status === 'intermission');
        if (!picking) {
          const map = { 1: 'sword', 2: 'bow', 3: 'staff' };
          dungeonRoom.send('weapon', { kind: map[k] });
        }
      } else if (k === 'escape') {
        setActiveModal(null);
      }
    };
    const onKeyUp = (e) => {
      const k = e.key.toLowerCase();
      if (keys.delete(k)) sendInput();
    };
    const onBlur = () => {
      if (keys.size) { keys.clear(); sendInput(); }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      clearInterval(yawTimer);
      dungeonDirRef.current = { dx: 0, dz: 0 };
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [dungeonRoom]);

  const enterDungeon = async (biome = 'crypt', partyCode = '') => {
    setActiveModal(null);
    setEntering(biome);
    sfx('ui');
    const token = localStorage.getItem('health_hack_token') || '';
    try {
      const dr = await new Client(wsUrl).joinOrCreate('dungeon', { token, color: mine?.color || color, code, biome, partyCode });
      dr.onMessage('fx', (events) => {
        playFxSounds(events, dr.sessionId);
        fxBus.emit(events);
      });
      dr.onStateChange((s) => {
        const nextHeroes = {};
        s.heroes.forEach((h, id) => {
          nextHeroes[id] = {
            name: h.name, color: h.color, x: h.x, z: h.z, hp: h.hp, maxHp: h.maxHp, shield: h.shield, speed: h.speed,
            cooldown: h.cooldown, abilityCd: h.abilityCd, alive: h.alive, revive: h.revive, level: h.level, damage: h.damage,
            kills: h.kills, dealt: h.dealt, weaponKind: h.weaponKind || 'sword', combo: h.combo || 0,
            parryCd: h.parryCd || 0, parryActive: h.parryActive || 0,
            upgrades: h.upgrades, choices: h.choices,
          };
        });
        const nextEnemies = {};
        s.enemies.forEach((e, id) => {
          nextEnemies[id] = { kind: e.kind, x: e.x, z: e.z, hp: e.hp, maxHp: e.maxHp, spawn: e.spawn };
        });
        const nextProjectiles = {};
        s.projectiles.forEach((p, id) => {
          nextProjectiles[id] = { x: p.x, z: p.z, vx: p.vx, vz: p.vz, fromEnemy: p.fromEnemy, color: p.color, kind: p.kind || 'arrow' };
        });
        const nextLoot = {};
        s.loot?.forEach((l, id) => {
          nextLoot[id] = { kind: l.kind, x: l.x, z: l.z };
        });
        setDungeonState({ biome: s.biome, wave: s.wave, score: s.score, status: s.status, countdown: s.countdown, heroes: nextHeroes, enemies: nextEnemies, projectiles: nextProjectiles, loot: nextLoot });
      });
      dr.onLeave(() => {
        setDungeonRoom((cur) => (cur === dr ? null : cur));
        setDungeonState(null);
      });
      setDungeonRoom(dr);
    } catch (err) {
      console.error('dungeon join failed', err);
      setFlashMsg('The dungeon gate is closed right now, try again in a moment.');
    } finally {
      setEntering(null);
    }
  };

  const leaveDungeon = () => {
    sfx('ui');
    dungeonRoom?.leave();
    setDungeonRoom(null);
    setDungeonState(null);
  };

  // Back to the login screen, with the name kept so logging in again is one password away.
  const logout = () => {
    sfx('ui');
    localStorage.removeItem('health_hack_token');
    localStorage.removeItem('health_hack_hero');
    dungeonRoom?.leave();
    setDungeonRoom(null);
    setDungeonState(null);
    room?.leave();
    setRoom(null);
    setHeroes({});
    setActiveModal(null);
    setPassword('');
    setAuthMode('login');
  };

  const join = async (e) => {
    if (e) e.preventDefault();
    if (joining.current) return;
    joining.current = true;
    setError('');
    setConnecting(true);
    try {
      let heroName = name || 'Hero';
      let heroColor = color;
      let heroFocus = focus;
      let heroSleep = sleep;
      let token = localStorage.getItem('health_hack_token') || '';

      if (e) {
        const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
        const ar = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: heroName, password, color, focus, sleep }),
        });
        const adata = await ar.json();
        if (!ar.ok) {
          setError(adata.error || 'Authentication failed.');
          return;
        }
        token = adata.token;
        localStorage.setItem('health_hack_token', token);
        heroName = adata.user.username;
        heroColor = adata.user.color;
        heroFocus = adata.user.focus;
        heroSleep = adata.user.sleep;
      }

      const sr = await fetch(`/api/hero/${encodeURIComponent(heroName)}/starter`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ focus: heroFocus, sleep: heroSleep }),
      });
      if (sr.status === 401 || sr.status === 403) {
        localStorage.removeItem('health_hack_token');
        if (e) setError('Please log in again.');
        return;
      }
      if (!sr.ok) {
        setError('Could not create starter hero, try again.');
        return;
      }
      const { hero } = await sr.json();
      setStarterHero(hero);
      const r = await new Client(wsUrl).joinOrCreate('town', { token, color: heroColor, code, player });
      r.onStateChange((s) => {
        const next = {};
        s.heroes.forEach((h, id) => {
          next[id] = h.toJSON();
        });
        setHeroes(next);
      });
      setRoom(r);
      try { localStorage.setItem('health_hack_hero', JSON.stringify({ name: heroName, color: heroColor, focus: heroFocus, sleep: heroSleep, player })); } catch {}
    } catch (err) {
      setError('Could not reach the realm, try again in a moment.');
      console.error(err);
    } finally {
      joining.current = false;
      setConnecting(false);
    }
  };

  useEffect(() => {
    if (hasStoredToken && !room) join();
  }, []);
  useEffect(() => () => room?.leave(), [room]);

  const walkTo = (point) => {
    const target = resolveCollision(point.x, point.z);
    clickTargetRef.current = target;
    room?.send('move', target);
  };

  const inDungeon = Boolean(dungeonRoom && dungeonState);
  const heroClass = mine?.heroClass || starterHero?.heroClass || 'Adventurer';
  const xpPct = ((mine?.xp ?? 0) % XP_PER_LEVEL);

  return (
    <>
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ position: [0, 14, 24], fov: 46 }}
        gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.06 }}
      >
        {inDungeon ? (
          <DungeonArena
            state={dungeonState}
            myId={dungeonRoom.sessionId}
            looks={Object.fromEntries(Object.values(heroes).map((h) => [h.name, h]))}
            dirRef={dungeonDirRef}
            yawRef={dungeonYawRef}
          />
        ) : (
          <TownWorld
            heroes={heroes}
            myId={room?.sessionId}
            myPosRef={myPosRef}
            onTap={room ? walkTo : undefined}
            onEnterDungeon={room ? () => { sfx('ui'); setActiveModal('dungeon'); } : undefined}
            onTalkGus={room ? () => { sfx('ui'); setActiveModal('gus'); } : undefined}
            yawRef={yawRef}
            localControl={localControl}
          />
        )}
      </Canvas>
      {room && <ChatBox room={room} />}
      {!room ? (
        <div className="login-overlay">
          {connecting ? (
            <div className="rpg-login loading-card">
              <div className="spinner" />
              <p>Entering Emerald Vale…</p>
            </div>
          ) : (
            <form className="rpg-login" onSubmit={join}>
              <div className="brand">
                <span className="brand-kicker">OPEN-WORLD HEALTH MMORPG</span>
                <h1>⚔️ Emerald Vale</h1>
                <p>Real-life habits forge your Hero. Explore the realm &amp; raid dungeons with friends.</p>
              </div>
              <div className="seg dark" role="tablist">
                <button type="button" role="tab" aria-selected={authMode === 'register'} className={authMode === 'register' ? 'on' : ''} onClick={() => setAuthMode('register')}>New Hero</button>
                <button type="button" role="tab" aria-selected={authMode === 'login'} className={authMode === 'login' ? 'on' : ''} onClick={() => setAuthMode('login')}>Log in</button>
              </div>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Hero name" maxLength={20} required autoComplete="username" />
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (min 4 chars)" minLength={4} required autoComplete={authMode === 'login' ? 'current-password' : 'new-password'} />
              {authMode === 'register' && (
                <>
                  <div className="swatches">
                    {COLORS.map((c) => (
                      <button type="button" key={c} className={c === color ? 'on' : ''} style={{ background: c }} onClick={() => setColor(c)} aria-label={`colour ${c}`} />
                    ))}
                  </div>
                  <div className="row selects">
                    <select value={focus} onChange={(e) => setFocus(e.target.value)} aria-label="Starter focus">
                      <option value="cardio">Cardio · Ranger</option>
                      <option value="strength">Gym · Guardian</option>
                      <option value="mind">Mind · Sage</option>
                      <option value="social">Social · Bard</option>
                    </select>
                    <select value={sleep} onChange={(e) => setSleep(e.target.value)} aria-label="Sleep habit">
                      <option value="steady">Sleep: Steady</option>
                      <option value="short">Sleep: Short</option>
                    </select>
                  </div>
                </>
              )}
              <button type="submit" className="enter-btn">{authMode === 'login' ? 'Enter the Realm' : 'Forge My Hero'}</button>
              {error && <p className="error">{error}</p>}
            </form>
          )}
        </div>
      ) : inDungeon ? (
        <DungeonHud
          state={dungeonState}
          myId={dungeonRoom.sessionId}
          room={dungeonRoom}
          onLeave={leaveDungeon}
          muted={muted}
          onToggleMute={toggleMute}
          onDir={(fwd, right) => sendDungeonDir(fwd, right)}
          heroClass={heroClass}
        />
      ) : (
        <>
          {/* Top-Left MMORPG Player Unit Frame */}
          <div className="unit-frame">
            <button
              type="button"
              className="unit-crest"
              style={{ '--tunic': mine?.color || color }}
              onClick={() => setActiveModal('hero')}
              title="Open Hero Sheet (C)"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 2L4 5.5v6.2c0 5.1 3.4 9.5 8 10.8 4.6-1.3 8-5.7 8-10.8V5.5L12 2z" fill="rgba(255,255,255,0.22)" stroke="#ffd166" strokeWidth="1.8" />
                <path d="M12 6.8l1.4 2.9 3.2.5-2.3 2.2.5 3.2L12 14.1l-2.8 1.5.5-3.2-2.3-2.2 3.2-.5L12 6.8z" fill="#ffd166" />
              </svg>
              <b>{mine?.level ?? 1}</b>
            </button>
            <div className="unit-info">
              <div className="unit-name-row">
                <strong>{mine?.name || name}</strong>
                <span className="unit-class">{heroClass}</span>
              </div>
              <div className="bar xp"><i style={{ width: `${xpPct}%` }} /></div>
              <div className="unit-stats">
                <span>👣 {(mine?.steps ?? 0).toLocaleString()}</span>
                <span>💧 {mine?.mana ?? 0} Mana</span>
                <button
                  type="button"
                  className="mini-chip water"
                  onClick={() => { sfx('ui'); room.send('checkin', { kind: 'water' }); }}
                  title="Log a glass of water for +1 Mana"
                >
                  +💧
                </button>
                <button
                  type="button"
                  className={`mini-chip${mine?.linked ? ' linked' : ''}`}
                  onClick={() => setActiveModal('companion')}
                  title="Companion pairing code"
                >
                  📱 {code}
                </button>
              </div>
            </div>
          </div>

          {/* Top-Right Interactive Minimap + Zone + System Buttons */}
          <div className="top-right-hud">
            <div className="sys-btns">
              <button type="button" className="rpg-icon-btn" onClick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'} title={muted ? 'Unmute' : 'Mute'}>
                {muted ? '🔇' : '🔊'}
              </button>
              <button
                type="button"
                className="rpg-icon-btn"
                title="Log out"
                aria-label="Log out"
                onClick={logout}
              >
                🚪
              </button>
            </div>
            <WorldMinimap heroes={heroes} myId={room.sessionId} myPosRef={myPosRef} yawRef={yawRef} onNavigate={walkTo} />
          </div>

          {/* Floating Emote Bubble */}
          {emote && <div className="emote-toast">{emote}</div>}
          {toast && <div className="toast">{toast}</div>}

          {/* Bottom-Center MMORPG Action Hotbar */}
          <div className="hotbar-wrap">
            <div className="controls-strip">
              WASD Move · Shift Sprint · Space Double-Jump · E Dash · Drag Orbit · 1-4 Emotes
            </div>
            <nav className="hotbar" aria-label="Realm actions">
              <button type="button" className={`hb-btn${activeModal === 'hero' ? ' active' : ''}`} onClick={() => { sfx('ui'); setActiveModal('hero'); }}>
                <span className="hb-icon">🧙</span>
                <span className="hb-lbl">Hero</span>
                <kbd>C</kbd>
              </button>
              <button type="button" className="hb-btn primary" onClick={() => { sfx('ui'); setActiveModal('dungeon'); }}>
                <span className="hb-icon">⚔️</span>
                <span className="hb-lbl">Dungeons</span>
                <kbd>M</kbd>
              </button>
              <button type="button" className={`hb-btn${activeModal === 'quest' ? ' active' : ''}`} onClick={() => { sfx('ui'); setActiveModal('quest'); }}>
                <span className="hb-icon">📜</span>
                <span className="hb-lbl">Quests</span>
                <kbd>Q</kbd>
              </button>
              <button type="button" className={`hb-btn${activeModal === 'stats' ? ' active' : ''}`} onClick={() => { sfx('ui'); setActiveModal('stats'); }}>
                <span className="hb-icon">🛡️</span>
                <span className="hb-lbl">Roster</span>
              </button>
              <button type="button" className={`hb-btn${activeModal === 'gus' ? ' active' : ''}`} onClick={() => { sfx('ui'); setActiveModal('gus'); }}>
                <span className="hb-icon">🍺</span>
                <span className="hb-lbl">Gus</span>
              </button>
              <button type="button" className={`hb-btn${activeModal === 'quiz' ? ' active' : ''}`} onClick={() => { sfx('ui'); setActiveModal('quiz'); }}>
                <span className="hb-icon">🧠</span>
                <span className="hb-lbl">Quiz</span>
              </button>
              <button type="button" className={`hb-btn${activeModal === 'demo' ? ' active' : ''}`} onClick={() => { sfx('ui'); setActiveModal('demo'); }}>
                <span className="hb-icon">📊</span>
                <span className="hb-lbl">Engine</span>
              </button>
            </nav>
          </div>

          {/* Unified Modals (only one open at a time, Escape closes any) */}
          {activeModal === 'hero' && mine && <HeroMenu hero={mine} code={code} onClose={() => setActiveModal(null)} />}
          <DungeonPickerModal open={activeModal === 'dungeon'} level={mine?.level || 1} onClose={() => setActiveModal(null)} onJoin={enterDungeon} />
          <QuestModal open={activeModal === 'quest'} onClose={() => setActiveModal(null)} code={code} room={room} />
          <StatsModal open={activeModal === 'stats'} onClose={() => setActiveModal(null)} profile={profile} heroes={heroes} />
          <DemoModal open={activeModal === 'demo'} onClose={() => setActiveModal(null)} />
          <GusDialogModal open={activeModal === 'gus'} onClose={() => setActiveModal(null)} />
          <TownQuizModal open={activeModal === 'quiz'} onClose={() => setActiveModal(null)} code={code} />
          <CompanionModal open={activeModal === 'companion'} onClose={() => setActiveModal(null)} code={code} linked={Boolean(mine?.linked)} onBind={bindCode} />

          {entering && (
            <div className="scrim">
              <div className="rpg-login loading-card">
                <div className="spinner" />
                <p>Opening the {BIOME_THEMES[entering]?.name || 'dungeon'} gate…</p>
              </div>
            </div>
          )}
        </>
      )}
      {flashMsg && <div className="toast">{flashMsg}</div>}
    </>
  );
}

class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="login-overlay">
        <div className="rpg-login">
          <h2>Something went wrong</h2>
          <p style={{ fontSize: '0.85rem', opacity: 0.8 }}>{String(this.state.error?.message || this.state.error)}</p>
          <button type="button" className="enter-btn" onClick={() => { localStorage.removeItem('health_hack_token'); location.reload(); }}>Reload &amp; Reset Session</button>
        </div>
      </div>
    );
  }
}

createRoot(document.getElementById('root')).render(<StrictMode><ErrorBoundary><App /></ErrorBoundary></StrictMode>);
