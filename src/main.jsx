import { Component, StrictMode, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { Client } from '@colyseus/sdk';
import { DungeonArena, BIOME_THEMES } from './DungeonArena.jsx';
import { StatsModal, DungeonPickerModal } from './StatsModal.jsx';
import { GEAR, TUNICS, isUnlocked } from '../server/gear.js';
import { ATTRIBUTES, XP_PER_LEVEL } from '../server/hero.js';
import { HeroMenu } from './HeroMenu.jsx';
import { PostFx } from './PostFx.jsx';
import { DemoModal } from './DemoModal.jsx';
import { DungeonHud } from './DungeonHud.jsx';
import { TownWorld } from './TownWorld.jsx';
import { WorldMinimap } from './WorldMinimap.jsx';
import { NpcModal, ShopModal } from './TownModals.jsx';
import { RegistrationFlow } from './RegistrationFlow.jsx';
import { FriendsModal } from './FriendsModal.jsx';
import { fxBus, isMuted, playFxSounds, setMuted, sfx, cheerBus } from './fx.js';
import { stickVector } from './touch.js';
import { ArrowUp, BeerStein, Brain, ChartBar, ChatCircleDots, Coins, DeviceMobile, Drop, FlowerLotus, House, Minus, Moon, PaperPlaneTilt, PersonSimpleWalk, Plus, Question, SignOut, Sneaker, SpeakerHigh, SpeakerSlash, Storefront, Sword, Target, UsersThree, Wind } from '@phosphor-icons/react';

const wsUrl = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`;
const COLORS = TUNICS;
const CODE_RE = /^[A-HJ-NP-Z2-9]{5}$/;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // matches server/ingest.js CODE

// The pairing code the Companion uses. Kept in this browser so a reload keeps the same Hero link.
function freshPairingCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
}

function pairingCode() {
  try {
    const saved = localStorage.getItem('pairingCode');
    if (saved && CODE_RE.test(saved)) return saved;
  } catch {}
  const code = freshPairingCode();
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
          <strong><Brain size={20} weight="fill" /> Realm Trivia Quiz</strong>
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

function QuestModal({ open, onClose, hero, code, onOpenCompanion }) {
  const [sheet, setSheet] = useState(null);

  useEffect(() => {
    if (!open || !code) return;
    let alive = true;
    fetch(`/api/companion/${encodeURIComponent(code)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (alive && d) setSheet(d); })
      .catch(() => {});
    return () => { alive = false; };
  }, [open, code]);

  if (!open) return null;
  const q = sheet?.quest;
  const tier = q?.difficulty || hero?.quest || 'Normal';
  const done = Boolean(q?.done);
  const targetInfo = q?.attribute ? sheet?.attributeInfo?.[q.attribute] : null;
  const targetLabel = q?.attribute ? `${q.attribute[0].toUpperCase()}${q.attribute.slice(1)}${targetInfo?.short ? ` (${targetInfo.short})` : ''}` : '';
  const todayDay = Math.floor(Date.now() / 86_400_000);
  const todayLogs = (sheet?.log || []).filter((e) => Math.floor(e.at / 86_400_000) === todayDay).slice(0, 4);
  const tierCopy = q?.how || {
    Rest: 'Your body asked for recovery today. A calm rest day keeps your streak and grows Wisdom.',
    Light: 'A gentle 10-minute stroll or stretch matched to your baseline — steady progress without pushing.',
    Normal: 'A balanced 25-minute walk, workout, or mindful session right in your personal sweet spot.',
    Bold: 'Well-rested with a calm resting HR — a great day to go for a personal best in real life!',
  }[tier] || 'Log your real-life habits on the Companion app to grow your Hero.';

  return (
    <div className="scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="rpg-modal">
        <button type="button" className="menu-x" onClick={onClose} aria-label="Close">×</button>
        <div className="rpg-modal-head">
          <strong><Target size={20} weight="fill" /> Today&apos;s Real-Life Quest</strong>
          <small>Synced with your Companion profile across every login</small>
        </div>
        <div className="rpg-callout" style={{ borderLeftColor: done ? '#22c55e' : '#34d399' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontWeight: 700 }}>
            <span>Just-Right Tier: {tier}{targetLabel ? ` · Focus: ${targetLabel}` : ''}</span>
            {done && <span style={{ fontSize: '0.74rem', padding: '2px 8px', borderRadius: 999, background: '#dcfce7', color: '#15803d', fontWeight: 800 }}>Completed today ✓</span>}
          </div>
          <p style={{ margin: '4px 0 0', fontSize: '0.84rem', opacity: 0.85 }}>{tierCopy}</p>
          {q?.why && <p style={{ margin: '4px 0 0', fontSize: '0.76rem', opacity: 0.7 }}>{q.why}</p>}
        </div>
        {todayLogs.length > 0 && (
          <div className="rpg-stat-card">
            <div className="rpg-stat-top">
              <span>Logged Today</span>
              <b>{todayLogs.length} {todayLogs.length === 1 ? 'activity' : 'activities'}</b>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 4 }}>
              {todayLogs.map((e) => (
                <small key={e.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span>✓ {e.label}</span>
                  <span style={{ opacity: 0.75 }}>{Object.entries(e.gains || {}).map(([k, v]) => `+${v} ${k.toUpperCase()}`).join(' · ')}</span>
                </small>
              ))}
            </div>
          </div>
        )}
        <div className="rpg-stat-card">
          <div className="rpg-stat-top">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><DeviceMobile size={15} weight="fill" /> Companion Pairing Code</span>
            <b style={{ color: 'var(--accent)', letterSpacing: '0.12em' }}>{code}</b>
          </div>
          <small>Log real workouts (STR/DEX/CON), sleep (WIS), hydration (Mana), and meals (Cooking) on the Companion app — then spend your power in the Catacombs!</small>
        </div>
        <div className="row">
          <button type="button" onClick={onOpenCompanion}>Companion Code</button>
          <button type="button" className="coop-btn" onClick={onClose} style={{ justifyContent: 'center' }}>Back to Lumière</button>
        </div>
      </div>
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
          <strong><DeviceMobile size={20} weight="fill" /> Companion Link</strong>
          <small>Connect your phone to stream real-life steps, sleep &amp; gear</small>
        </div>
        <div className="rpg-callout" style={{ borderLeftColor: linked ? 'var(--ok)' : 'var(--accent)' }}>
          <div style={{ fontSize: '0.82rem', opacity: 0.78 }}>Active Pairing Code</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 900, letterSpacing: '0.16em', color: 'var(--accent)' }}>
            {code} {linked && <span style={{ fontSize: '0.78rem', color: 'var(--ok)', letterSpacing: 0 }}>● LINKED</span>}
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
    if (!me) { prev.current = null; return; }
    const sheet = { level: me.level, attributes: Object.fromEntries(ATTRIBUTES.map((a) => [a, me[a]])) };
    const owned = new Set(GEAR.filter((g) => isUnlocked(g, sheet)).map((g) => g.id));
    const old = prev.current;
    prev.current = { name: me.name, level: me.level, owned };
    if (!old || old.name !== me.name) return;
    const fresh = GEAR.filter((g) => owned.has(g.id) && !old.owned.has(g.id));
    const msg = me.level > old.level ? `Level up! Lv ${me.level}` : fresh.length ? `Unlocked: ${fresh.map((g) => g.name).join(', ')}` : '';
    if (!msg) return;
    setText(msg);
    const id = setTimeout(() => setText(''), 4000);
    return () => clearTimeout(id);
  }, [me?.level, ...ATTRIBUTES.map((a) => me?.[a])]);
  return text;
}

// The welcome tour is remembered per Hero. Login sets this key once; the server sync and finishIntro both write it.
const introKeyFor = (heroName) => `hh_intro_done_${String(heroName || 'hero').trim().toLowerCase()}`;

function useIsMobile() {
  const check = () => typeof window !== 'undefined' && (
    window.innerWidth <= 820 || 'ontouchstart' in window || Boolean(window.matchMedia?.('(pointer: coarse)').matches)
  );
  const [mobile, setMobile] = useState(check);
  useEffect(() => {
    const onResize = () => setMobile(check());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return mobile;
}

// Virtual thumbstick + Jump/Dash buttons for smartphones in Town.
function TownTouchControls({ touchMoveRef, onJump, onDash }) {
  const pad = useRef(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const move = (e) => {
    const r = pad.current.getBoundingClientRect();
    const { x, y, move: intent } = stickVector(
      (e.clientX - (r.left + r.width / 2)) / (r.width / 2),
      (e.clientY - (r.top + r.height / 2)) / (r.height / 2),
    );
    setKnob({ x, y });
    touchMoveRef.current = intent;
  };
  const end = () => {
    setKnob({ x: 0, y: 0 });
    touchMoveRef.current = { fwd: 0, right: 0 };
  };
  return (
    <>
      <div
        ref={pad}
        className="joy town-joy"
        aria-label="Move joystick"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e); }}
        onPointerMove={(e) => { if (e.buttons || e.pointerType === 'touch') move(e); }}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <div className="joy-knob" style={{ transform: `translate(${knob.x * 30}px, ${knob.y * 30}px)` }} />
      </div>
      <div className="touch-actions">
        <button type="button" className="touch-btn secondary" onPointerDown={(e) => { e.preventDefault(); onDash(); }} aria-label="Dash">
          <Wind size={20} weight="bold" />
          <span>Dash</span>
        </button>
        <button type="button" className="touch-btn primary" onPointerDown={(e) => { e.preventDefault(); onJump(); }} aria-label="Jump">
          <ArrowUp size={22} weight="bold" />
          <span>Jump</span>
        </button>
      </div>
    </>
  );
}

// Town chat: sleek collapsible glass card. Name a townsperson (Gus, Anselme, Margaux, Bastien, Colette, Mo) to chat with them.
// On phones it starts collapsed and folds away after sending, so it never covers the touch controls.
function ChatBox({ room, mobile = false }) {
  const [lines, setLines] = useState([]);
  const [text, setText] = useState('');
  const [open, setOpen] = useState(!mobile);
  const [unread, setUnread] = useState(0);
  const openRef = useRef(open);
  const logRef = useRef(null);

  useEffect(() => {
    openRef.current = open;
    if (open) setUnread(0);
  }, [open]);

  useEffect(() => {
    if (!room) return undefined;
    return room.onMessage('chat', (m) => {
      setLines((l) => [...l.slice(-14), { ...m, k: Math.random() }]);
      if (!openRef.current) setUnread((u) => u + 1);
    });
  }, [room]);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [lines, open]);

  const send = (e) => {
    e.preventDefault();
    const msg = text.trim();
    if (!msg) return;
    room?.send('chat', { text: msg });
    setText('');
    document.activeElement?.blur?.();
    if (mobile) setOpen(false);
  };

  if (!open) {
    return (
      <button
        type="button"
        className={`chat-fab${mobile ? ' mobile' : ''}`}
        onClick={() => { setOpen(true); setUnread(0); }}
        aria-label="Open town chat"
      >
        <ChatCircleDots size={18} weight="fill" />
        <span>Chat</span>
        {unread > 0 && <span className="chat-unread">{unread}</span>}
      </button>
    );
  }

  return (
    <form className={`chat-card${mobile ? ' mobile' : ''}`} onSubmit={send}>
      <div className="chat-head">
        <span><ChatCircleDots size={14} weight="fill" /> Town Chat</span>
        <button type="button" className="chat-min" onClick={() => setOpen(false)} aria-label="Minimize chat" title="Minimize chat">
          <Minus size={14} weight="bold" />
        </button>
      </div>
      {lines.length > 0 && (
        <div className="chat-feed" ref={logRef}>
          {lines.map((l) => (
            <div key={l.k} className={`chat-line${l.system ? ' sys' : l.npc ? ' npc' : l.id === room.sessionId ? ' me' : ''}`}>
              <b>{l.name}</b>
              <span>{l.text}</span>
            </div>
          ))}
        </div>
      )}
      <div className="chat-input-row">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Say hi, or name Gus…"
          maxLength={140}
          aria-label="Chat"
        />
        <button type="submit" className="chat-send" disabled={!text.trim()} aria-label="Send message">
          <PaperPlaneTilt size={14} weight="fill" />
        </button>
      </div>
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
  const [npcs, setNpcs] = useState({});
  const [talkTo, setTalkTo] = useState('gus'); // which NPC the 'npc' modal is about
  const [dungeonRoom, setDungeonRoom] = useState(null);
  const [dungeonState, setDungeonState] = useState(null);
  const [activeModal, setActiveModal] = useState(null); // null | 'hero' | 'dungeon' | 'quest' | 'stats' | 'demo' | 'npc' | 'shop' | 'quiz' | 'companion'
  const [introStep, setIntroStep] = useState(-1); // -1 = done/off, 0 = Meet Gus, 1 = Companion Phone, 2 = Les Catacombes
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
  const [model, setModel] = useState(saved?.model || 'knight');
  const [head, setHead] = useState(saved?.head || '');
  const [cape, setCape] = useState(saved?.cape ?? 'traveler');
  const [focus, setFocus] = useState(saved?.focus || 'cardio');
  const [sleep, setSleep] = useState(saved?.sleep || 'steady');
  const [activity, setActivity] = useState(saved?.activity || 'moderate');
  const [starterHero, setStarterHero] = useState(null);
  const [error, setError] = useState('');
  const [code, setCode] = useState(pairingCode);
  const [player] = useState(() => saved?.player
    || Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''));
  const joining = useRef(false);
  const mine = room && heroes[room.sessionId];
  const toast = useProgressToast(mine);
  const [entering, setEntering] = useState(null);
  const [autoConnecting, setAutoConnecting] = useState(hasStoredToken);
  const [submitting, setSubmitting] = useState(false);
  const [flashMsg, setFlashMsg] = useState('');
  const [friendReqCount, setFriendReqCount] = useState(0);
  const [liveInvite, setLiveInvite] = useState(null); // { from, biome, partyCode }
  const [bestWaves, setBestWaves] = useState({});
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
  const introKeyRef = useRef(introKeyFor(''));
  const touchMoveRef = useRef({ fwd: 0, right: 0 });
  const touchJumpRef = useRef(false);
  const touchDashRef = useRef(false);
  const isMobile = useIsMobile();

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
      if (k === 'f') { setActiveModal((m) => (m === 'friends' ? null : 'friends')); return; }
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', ' ', 'e'].includes(k)) {
        if (k === ' ') {
          e.preventDefault();
          clearTimeout(spaceRelease);
        }
        keys.add(k);
      } else if (k === '1') {
        setEmote('Hey!');
      } else if (k === '2') {
        setEmote('Let\'s go!');
      } else if (k === '3') {
        setEmote('GG!');
      } else if (k === '4') {
        setEmote('Resting');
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
    touchMoveRef,
    touchJumpRef,
    touchDashRef,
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
      } else if (k === 'j' || k === 'f') {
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
            earned: h.earned || 0, biomeBuff: h.biomeBuff || '', upgrades: h.upgrades, choices: h.choices,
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
        setDungeonState({ biome: s.biome, partyCode: s.partyCode || '', wave: s.wave, score: s.score, status: s.status, countdown: s.countdown, heroes: nextHeroes, enemies: nextEnemies, projectiles: nextProjectiles, loot: nextLoot });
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
    localStorage.removeItem('pairingCode');
    dungeonRoom?.leave();
    setDungeonRoom(null);
    setDungeonState(null);
    room?.leave();
    setRoom(null);
    setHeroes({});
    setActiveModal(null);
    setIntroStep(-1);
    setBestWaves({});
    setFriendReqCount(0);
    setLiveInvite(null);
    setCode(freshPairingCode());
    setPassword('');
    setAuthMode('login');
  };

  const join = async (e) => {
    if (e) e.preventDefault();
    if (joining.current) return;
    joining.current = true;
    setError('');
    if (e) setSubmitting(true);
    else setAutoConnecting(true);
    try {
      let heroName = name || 'Hero';
      let heroColor = color;
      let heroModel = model;
      let heroHead = head;
      let heroCape = cape;
      let heroFocus = focus;
      let heroSleep = sleep;
      let heroActivity = activity;
      let token = localStorage.getItem('health_hack_token') || '';

      if (e) {
        const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
        const ar = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: heroName,
            password,
            color,
            model,
            head,
            cape,
            focus,
            sleep,
            activity,
          }),
        });
        const adata = await ar.json().catch(() => ({}));
        if (!ar.ok) {
          if (ar.status === 409 && authMode === 'register') {
            setError(`"${heroName.trim()}" is already taken. Choose another Hero name or sign in instead.`);
          } else {
            setError(adata.error || 'Authentication failed.');
          }
          return;
        }
        token = adata.token;
        localStorage.setItem('health_hack_token', token);
        heroName = adata.user.username;
        heroColor = adata.user.color;
        heroModel = adata.user.model || heroModel;
        heroHead = adata.user.head ?? heroHead;
        heroCape = adata.user.cape ?? heroCape;
        heroFocus = adata.user.focus;
        heroSleep = adata.user.sleep;
        heroActivity = adata.user.activity || heroActivity;
      }

      const sr = await fetch(`/api/hero/${encodeURIComponent(heroName)}/starter`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ focus: heroFocus, sleep: heroSleep, activity: heroActivity }),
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
      const r = await new Client(wsUrl).joinOrCreate('town', {
        token,
        color: heroColor,
        model: heroModel,
        head: heroHead,
        cape: heroCape,
        focus: heroFocus,
        sleep: heroSleep,
        activity: heroActivity,
        code,
        player,
      });
      r.onMessage('cheer', (m) => cheerBus.emit(m)); // any Hero in town: jump, bubble, sound (Hero.jsx)
      r.onMessage('code', (c) => { // an account's own Hero code (e.g. created on the phone) wins over this browser's
        setCode(c);
        try { localStorage.setItem('pairingCode', c); } catch {}
      });
      introKeyRef.current = introKeyFor(heroName);
      r.onMessage('profile_meta', (meta) => {
        if (meta?.bestWaves) setBestWaves(meta.bestWaves);
        if (meta?.introDone) {
          setIntroStep(-1);
          try { localStorage.setItem(introKeyRef.current, '1'); } catch {}
        } else {
          setIntroStep(0);
        }
      });
      r.onStateChange((s) => {
        const next = {};
        s.heroes.forEach((h, id) => {
          next[id] = h.toJSON();
        });
        setHeroes(next);
        setNpcs(s.npcs ? s.npcs.toJSON() : {});
      });
      setRoom(r);
      try {
        localStorage.setItem('health_hack_hero', JSON.stringify({
          name: heroName, color: heroColor, model: heroModel, head: heroHead, cape: heroCape,
          focus: heroFocus, sleep: heroSleep, activity: heroActivity, player,
        }));
      } catch {}
    } catch (err) {
      setError('Could not reach the realm, try again in a moment.');
      console.error(err);
    } finally {
      joining.current = false;
      setSubmitting(false);
      setAutoConnecting(false);
    }
  };

  const pendingInviteRef = useRef((() => {
    try {
      const q = new URLSearchParams(location.search);
      const biome = q.get('dungeon');
      const party = (q.get('party') || '').toUpperCase().slice(0, 12);
      return biome && BIOME_THEMES[biome] ? { biome, party } : null;
    } catch { return null; }
  })());

  useEffect(() => {
    if (hasStoredToken && !room) join();
  }, []);
  useEffect(() => () => room?.leave(), [room]);

  // Real-time friend notifications (requests, cheers, dungeon invites) while in town.
  useEffect(() => {
    if (!room) return;
    const refreshCount = () => {
      const token = localStorage.getItem('health_hack_token') || '';
      if (!token) return;
      fetch('/api/friends', { headers: { Authorization: `Bearer ${token}` } })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d?.incoming) setFriendReqCount(d.incoming.length); })
        .catch(() => {});
    };
    refreshCount();
    const offFriend = room.onMessage('friend_event', (ev) => {
      if (ev.kind === 'request') {
        setFlashMsg(`${ev.from} sent you a friend request!`);
        refreshCount();
      } else if (ev.kind === 'accepted') {
        setFlashMsg(`${ev.from} accepted your friend request!`);
        refreshCount();
      } else if (ev.kind === 'cheer') {
        setFlashMsg(`${ev.from} ${ev.text || 'cheered you on!'}`);
      }
    });
    const offInvite = room.onMessage('dungeon_invite', (inv) => {
      setLiveInvite(inv);
    });
    return () => { offFriend?.(); offInvite?.(); };
  }, [room]);

  // If opened from a friend's shared dungeon invite link, drop straight into their run once in town!
  useEffect(() => {
    const inv = pendingInviteRef.current;
    if (!room || !inv || dungeonRoom) return;
    pendingInviteRef.current = null;
    try { history.replaceState(null, '', location.pathname); } catch {}
    enterDungeon(inv.biome, inv.party);
  }, [room, dungeonRoom]);

  const finishIntro = (celebrate = false) => {
    setIntroStep(-1);
    room?.send('intro_done');
    try { localStorage.setItem(introKeyRef.current, '1'); } catch {}
    if (celebrate) {
      setFlashMsg("You're all set! Explore Lumière or dive into Les Catacombes.");
      setTimeout(() => setFlashMsg(''), 4200);
    }
  };

  const openModal = (next) => {
    setActiveModal(next);
    if (next === 'companion' && introStep >= 0 && introStep <= 1) setIntroStep(2);
    if (next === 'dungeon' && introStep === 2) finishIntro(true);
  };

  const inDungeon = Boolean(dungeonRoom && dungeonState);
  // Touch controls exist only while the local town Hero is driven. When they go away (modal, Dungeon, logout),
  // a held stick or a queued Jump/Dash tap is dropped instead of firing later.
  const touchOn = Boolean(isMobile && localControl && !activeModal);
  useEffect(() => () => {
    touchMoveRef.current = { fwd: 0, right: 0 };
    touchJumpRef.current = false;
    touchDashRef.current = false;
  }, [touchOn]);
  const heroClass = mine?.heroClass || starterHero?.heroClass || 'Adventurer';
  const xpPct = ((mine?.xp ?? 0) % XP_PER_LEVEL);

  return (
    <>
      <Canvas
        shadows
        dpr={isMobile ? 1 : [1, 1.5]}
        camera={{ position: [0, 14, 24], fov: 46 }}
        gl={{ powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.06 }}
      >
        {inDungeon ? (
          <DungeonArena
            state={dungeonState}
            myId={dungeonRoom.sessionId}
            looks={Object.fromEntries(Object.values(heroes).map((h) => [h.name, h]))}
            dirRef={dungeonDirRef}
            yawRef={dungeonYawRef}
            onAttack={(aim) => dungeonRoom.send('attack', aim)}
            mobile={isMobile}
          />
        ) : (
          <TownWorld
            heroes={heroes}
            npcs={npcs}
            myId={room?.sessionId}
            myPosRef={myPosRef}
            onEnterDungeon={room ? () => { sfx('ui'); openModal('dungeon'); } : undefined}
            onTalkNpc={room ? (id) => { sfx('ui'); setTalkTo(id); openModal('npc'); } : undefined}
            yawRef={yawRef}
            localControl={localControl}
            introStep={introStep}
            mobile={isMobile}
          />
        )}
        {!isMobile && <PostFx />}
      </Canvas>
      {room && !inDungeon && <ChatBox room={room} mobile={isMobile} />}
      {!room ? (
        autoConnecting ? (
          <div className="login-overlay">
            <div className="rpg-login loading-card">
              <div className="spinner" />
              <p>Entering Lumière…</p>
            </div>
          </div>
        ) : (
          <RegistrationFlow
            authMode={authMode}
            setAuthMode={setAuthMode}
            name={name}
            setName={setName}
            password={password}
            setPassword={setPassword}
            color={color}
            setColor={setColor}
            model={model}
            setModel={setModel}
            head={head}
            setHead={setHead}
            cape={cape}
            setCape={setCape}
            focus={focus}
            setFocus={setFocus}
            sleep={sleep}
            setSleep={setSleep}
            activity={activity}
            setActivity={setActivity}
            error={error}
            setError={setError}
            submitting={submitting}
            onSubmit={join}
          />
        )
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
                <path d="M12 2L4 5.5v6.2c0 5.1 3.4 9.5 8 10.8 4.6-1.3 8-5.7 8-10.8V5.5L12 2z" fill="rgba(255,255,255,0.7)" stroke="#4c44e0" strokeWidth="1.8" />
                <path d="M12 6.8l1.4 2.9 3.2.5-2.3 2.2.5 3.2L12 14.1l-2.8 1.5.5-3.2-2.3-2.2 3.2-.5L12 6.8z" fill="#ffb84d" />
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
                <span><Sneaker size={14} weight="fill" /> {(mine?.steps ?? 0).toLocaleString()}</span>
                <span><Drop size={14} weight="fill" /> {mine?.mana ?? 0} Mana</span>
                <span title="Écus: earned in the Catacombs and by doing things together"><Coins size={14} weight="fill" /> {mine?.ecus ?? 0}</span>
                <button
                  type="button"
                  className={`mini-chip${mine?.linked ? ' linked' : ''}`}
                  onClick={() => openModal('companion')}
                  title="Pair Companion phone to sync real-life workouts, sleep & water"
                >
                  <DeviceMobile size={12} weight="fill" /> {code}
                </button>
              </div>
            </div>
          </div>

          {/* New-Player Onboarding Guide (3 quick steps with 3D golden ! markers) */}
          {introStep >= 0 && (
            <div className="intro-guide" role="region" aria-label="Welcome guide">
              <div className="intro-guide-top">
                <span className="intro-badge">! Welcome Guide · {introStep + 1}/3</span>
                <button type="button" className="intro-skip" onClick={() => finishIntro(false)}>Skip</button>
              </div>
              {introStep === 0 && (
                <>
                  <strong>Meet Gus at Café du Chaudron</strong>
                  <p>Follow the golden <b>!</b> above Gus and click him to learn how your real-life habits power your Hero.</p>
                  <div className="intro-actions">
                    <button type="button" onClick={() => { setTalkTo('gus'); openModal('npc'); }}>Talk to Gus</button>
                  </div>
                </>
              )}
              {introStep === 1 && (
                <>
                  <strong>Link Your Companion Phone</strong>
                  <p>Your Hero&apos;s stats never grow from clicking buttons here — they sync from real-life steps, sleep, water &amp; workouts on your phone.</p>
                  <div className="intro-actions">
                    <button type="button" onClick={() => openModal('companion')}>View Pairing Code</button>
                    <button type="button" className="ghost" onClick={() => setIntroStep(2)}>Next</button>
                  </div>
                </>
              )}
              {introStep === 2 && (
                <>
                  <strong>Discover Les Catacombes</strong>
                  <p>Bring your real-life strength into co-op Dungeons! Click the glowing portal with the golden <b>!</b> or press <kbd>M</kbd>.</p>
                  <div className="intro-actions">
                    <button type="button" onClick={() => openModal('dungeon')}>Open Dungeons</button>
                    <button type="button" className="ghost" onClick={() => finishIntro(true)}>Finish Tour</button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Top-Right Interactive Minimap + Zone + System Buttons */}
          <div className="top-right-hud">
            <div className="sys-btns">
              <button type="button" className="rpg-icon-btn" onClick={() => { sfx('ui'); setIntroStep(0); }} aria-label="Replay welcome tour" title="Welcome guide">
                <Question size={18} weight="bold" />
              </button>
              <button type="button" className="rpg-icon-btn" onClick={() => { sfx('ui'); openModal('demo'); }} aria-label="Health-Prevention Simulator" title="Health-Prevention Simulator">
                <ChartBar size={18} weight="bold" />
              </button>
              <button type="button" className="rpg-icon-btn" onClick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'} title={muted ? 'Unmute' : 'Mute'}>
                {muted ? <SpeakerSlash size={18} weight="bold" /> : <SpeakerHigh size={18} weight="bold" />}
              </button>
              <button
                type="button"
                className="rpg-icon-btn"
                title="Log out"
                aria-label="Log out"
                onClick={logout}
              >
                <SignOut size={18} weight="bold" />
              </button>
            </div>
            <WorldMinimap heroes={heroes} myId={room.sessionId} myPosRef={myPosRef} yawRef={yawRef} />
          </div>

          {/* Floating Emote Bubble */}
          {emote && <div className="emote-toast">{emote}</div>}
          {toast && <div className="toast">{toast}</div>}

          {/* Smartphone Touch Controls (Virtual Joystick + Jump/Dash) */}
          {touchOn && (
            <TownTouchControls
              touchMoveRef={touchMoveRef}
              onJump={() => { touchJumpRef.current = true; }}
              onDash={() => { touchDashRef.current = true; }}
            />
          )}

          {/* Bottom-Center MMORPG Action Hotbar */}
          <div className="hotbar-wrap">
            <div className="controls-strip">
              WASD Move · Space Jump · Drag Orbit
            </div>
            <nav className="hotbar" aria-label="Realm actions">
              <button type="button" className={`hb-btn${activeModal === 'hero' ? ' active' : ''}`} onClick={() => { sfx('ui'); setActiveModal('hero'); }}>
                <span className="hb-icon"><House size={22} weight="fill" /></span>
                <span className="hb-lbl">Hero</span>
                <kbd>C</kbd>
              </button>
              <button type="button" className="hb-btn primary" onClick={() => { sfx('ui'); openModal('dungeon'); }}>
                <span className="hb-icon"><Sword size={22} weight="fill" /></span>
                <span className="hb-lbl">Dungeons</span>
                <kbd>M</kbd>
              </button>
              <button type="button" className={`hb-btn${activeModal === 'quest' ? ' active' : ''}`} onClick={() => { sfx('ui'); setActiveModal('quest'); }}>
                <span className="hb-icon"><Target size={22} weight="fill" /></span>
                <span className="hb-lbl">Quests</span>
                <kbd>Q</kbd>
              </button>
              <button type="button" className={`hb-btn${activeModal === 'friends' ? ' active' : ''}`} onClick={() => { sfx('ui'); setActiveModal('friends'); setFriendReqCount(0); }}>
                <span className="hb-icon"><UsersThree size={22} weight="fill" /></span>
                <span className="hb-lbl">Friends</span>
                <kbd>F</kbd>
                {friendReqCount > 0 && <span className="hb-dot">{friendReqCount}</span>}
              </button>
              <button type="button" className={`hb-btn${activeModal === 'shop' ? ' active' : ''}`} onClick={() => { sfx('ui'); setActiveModal('shop'); }}>
                <span className="hb-icon"><Storefront size={22} weight="fill" /></span>
                <span className="hb-lbl">Boutique</span>
              </button>
              <button type="button" className={`hb-btn${activeModal === 'quiz' ? ' active' : ''}`} onClick={() => { sfx('ui'); setActiveModal('quiz'); }}>
                <span className="hb-icon"><Brain size={22} weight="fill" /></span>
                <span className="hb-lbl">Quiz</span>
              </button>
            </nav>
          </div>

          {/* Unified Modals (only one open at a time, Escape closes any) */}
          {activeModal === 'hero' && mine && <HeroMenu hero={mine} code={code} onClose={() => setActiveModal(null)} />}
          <DungeonPickerModal open={activeModal === 'dungeon'} level={mine?.level || 1} myName={mine?.name || name} bestWaves={bestWaves} onClose={() => setActiveModal(null)} onJoin={enterDungeon} />
          <FriendsModal
            open={activeModal === 'friends'}
            onClose={() => setActiveModal(null)}
            myName={mine?.name || name}
            heroes={heroes}
            onJoinDungeon={enterDungeon}
            onFlash={setFlashMsg}
          />
          <QuestModal open={activeModal === 'quest'} onClose={() => setActiveModal(null)} hero={mine} code={code} onOpenCompanion={() => setActiveModal('companion')} />
          <StatsModal open={activeModal === 'stats'} onClose={() => setActiveModal(null)} profile={profile} heroes={heroes} />
          <DemoModal open={activeModal === 'demo'} onClose={() => setActiveModal(null)} />
          {activeModal === 'npc' && (
            <NpcModal
              key={talkTo}
              id={talkTo}
              live={npcs[talkTo]}
              hero={mine}
              code={code}
              isIntro={introStep === 0 && talkTo === 'gus'}
              onClose={() => {
                setActiveModal(null);
                if (introStep === 0 && talkTo === 'gus') setIntroStep(1);
              }}
              onOpen={(m) => {
                if (introStep === 0 && talkTo === 'gus') setIntroStep(1);
                openModal(m);
              }}
              onEmote={setEmote}
            />
          )}
          {activeModal === 'shop' && <ShopModal code={code} heroes={heroes} myId={room.sessionId} onClose={() => setActiveModal(null)} />}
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
      {liveInvite && !inDungeon && (
        <div className="invite-banner" role="alert">
          <div>
            <strong>{liveInvite.from} invited you to {BIOME_THEMES[liveInvite.biome]?.name || liveInvite.biome}</strong>
            <small>{liveInvite.partyCode ? `Party Code ${liveInvite.partyCode}` : 'Co-op Dungeon Run (+15% ATK)'}</small>
          </div>
          <div className="invite-banner-btns">
            <button
              type="button"
              className="join-run-btn"
              onClick={() => {
                const { biome, partyCode } = liveInvite;
                setLiveInvite(null);
                enterDungeon(biome, partyCode);
              }}
            >
              Join Now
            </button>
            <button type="button" className="coop-btn" onClick={() => setLiveInvite(null)}>Dismiss</button>
          </div>
        </div>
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

if (location.pathname === '/hero') import('./HeroViewer.jsx').then((m) => m.mountHeroViewer());
else createRoot(document.getElementById('root')).render(<StrictMode><ErrorBoundary><App /></ErrorBoundary></StrictMode>);
