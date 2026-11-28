import { Component, StrictMode, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import { Client } from '@colyseus/sdk';
import { resolveCollision } from '../server/collision.js';
import { DungeonArena, BIOME_THEMES } from './DungeonArena.jsx';
import { StatsModal, DungeonPickerModal } from './StatsModal.jsx';
import { GEAR, TUNICS, isUnlocked } from '../server/gear.js';
import { ATTRIBUTES } from '../server/hero.js';
import { Hero } from './Hero.jsx';
import { HeroMenu } from './HeroMenu.jsx';
import { DemoModal } from './DemoModal.jsx';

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

function Tree({ position, scale = 1 }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.5, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.26, 1, 8]} />
        <meshToonMaterial color="#9c6b4e" />
      </mesh>
      <mesh position={[0, 1.4, 0]} castShadow>
        <coneGeometry args={[1.05, 1.5, 8]} />
        <meshToonMaterial color="#6ab07c" />
      </mesh>
      <mesh position={[0, 2.2, 0]} castShadow>
        <coneGeometry args={[0.78, 1.3, 8]} />
        <meshToonMaterial color="#7cc48e" />
      </mesh>
    </group>
  );
}

function CameraFollow({ posRef, active, yawRef }) {
  const ctrlRef = useRef();
  const prev = useRef(null);
  useFrame(({ camera }) => {
    const ctrl = ctrlRef.current;
    if (!ctrl || !active || !posRef?.current) return;
    const { x, z } = posRef.current;
    if (!prev.current) {
      prev.current = { x, z };
      ctrl.target.set(x, 0.8, z);
      camera.position.set(x, 11, z + 13);
      ctrl.update();
      return;
    }
    const dx = x - prev.current.x;
    const dz = z - prev.current.z;
    if (dx !== 0 || dz !== 0) {
      ctrl.target.x += dx;
      ctrl.target.z += dz;
      camera.position.x += dx;
      camera.position.z += dz;
      prev.current.x = x;
      prev.current.z = z;
    }
    ctrl.update();
    if (yawRef) {
      yawRef.current = Math.atan2(camera.position.x - ctrl.target.x, camera.position.z - ctrl.target.z);
    }
  });
  return (
    <OrbitControls
      ref={ctrlRef}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      minPolarAngle={0.25}
      maxPolarAngle={Math.PI / 2.25}
      minDistance={7}
      maxDistance={26}
    />
  );
}

// The Sage's meditation circle (server/town.js SAGE). Heroes walk here and glow while their player meditates.
function Sage() {
  return (
    <group position={[-6, 0, 2]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
        <circleGeometry args={[2.4, 48]} />
        <meshStandardMaterial color="#e5e1ff" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.55, 0]} castShadow>
        <coneGeometry args={[0.45, 1.1, 16]} />
        <meshStandardMaterial color="#6f66e8" roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.25, 0]} castShadow>
        <sphereGeometry args={[0.26, 16, 16]} />
        <meshStandardMaterial color="#f1c27d" roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.02, 0.18]}>
        <coneGeometry args={[0.16, 0.4, 12]} />
        <meshStandardMaterial color="#f2f2f2" roughness={0.8} />
      </mesh>
      <Html position={[0, 1.9, 0]} center className="label calm">Sage: meditate together in the Companion</Html>
    </group>
  );
}

function Cloud({ startX, y, z, scale = 1, speed = 0.4 }) {
  const ref = useRef();
  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.position.x = ((startX + clock.getElapsedTime() * speed + 35) % 70) - 35;
  });
  return (
    <group ref={ref} position={[startX, y, z]} scale={scale}>
      <mesh position={[0, 0, 0]}><sphereGeometry args={[1.4, 12, 10]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.85} /></mesh>
      <mesh position={[1.2, -0.2, 0.2]}><sphereGeometry args={[1.05, 12, 10]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.85} /></mesh>
      <mesh position={[-1.1, -0.25, -0.1]}><sphereGeometry args={[0.95, 12, 10]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.85} /></mesh>
    </group>
  );
}

// The live town quiz, the same round as on the phones. A right answer grows Intelligence.
function TownQuiz({ code }) {
  const [open, setOpen] = useState(false);
  const [round, setRound] = useState(null);
  const [picked, setPicked] = useState(null);
  useEffect(() => {
    if (!open) return;
    let alive = true;
    const tick = () => fetch(`/api/quiz?code=${code}`).then((r) => r.json()).then((r) => alive && setRound(r)).catch(() => {});
    tick();
    const id = setInterval(tick, 1500);
    return () => { alive = false; clearInterval(id); };
  }, [open, code]);
  const answer = (choice) => {
    setPicked({ id: round.id, choice });
    fetch('/api/quiz/answer', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, id: round.id, choice }) });
  };
  if (!open) return <button className="quiz-btn" onClick={() => setOpen(true)}>Town quiz</button>;
  const mine = picked?.id === round?.id ? picked.choice : null;
  return (
    <div className="panel quiz">
      <div className="row"><strong>Town quiz</strong><button type="button" onClick={() => setOpen(false)}>Close</button></div>
      {!round ? <p>Loading…</p> : (
        <>
          <p className="quiz-meta">{round.open ? `${round.secondsLeft}s left` : 'Answer revealed'} · {round.players} answering</p>
          <p className="quiz-q">{round.question}</p>
          {round.options.map((o, i) => (
            <button key={i} type="button" disabled={!round.open || mine !== null}
              className={`quiz-opt${mine === i ? ' picked' : ''}${!round.open && round.answer === i ? ' right' : ''}`} onClick={() => answer(i)}>{o}</button>
          ))}
          {!round.open && round.fact && <p className="quiz-fact">{round.fact}</p>}
        </>
      )}
    </div>
  );
}

function ChimneySmoke() {
  const puffs = useRef([]);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    puffs.current.forEach((m, i) => {
      if (!m) return;
      const phase = (t * 0.55 + i * 0.33) % 1;
      m.position.y = 4.1 + phase * 2.4;
      m.position.x = 1.2 + Math.sin(t * 1.5 + i) * 0.25 * phase;
      const s = 0.22 + phase * 0.45;
      m.scale.set(s, s, s);
      m.material.opacity = (1 - phase) * 0.55;
    });
  });
  return (
    <>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(el) => { puffs.current[i] = el; }} position={[1.2, 4.1, -0.6]}>
          <sphereGeometry args={[0.5, 10, 10]} />
          <meshBasicMaterial color="#f1f5f9" transparent opacity={0.4} />
        </mesh>
      ))}
    </>
  );
}

function DungeonPortal({ onEnter }) {
  const ring = useRef();
  useFrame(({ clock }) => {
    if (ring.current) ring.current.rotation.z = clock.getElapsedTime() * 1.2;
  });
  return (
    <group position={[7.5, 0, -3.5]} rotation={[0, -0.45, 0]} onClick={(e) => { e.stopPropagation(); onEnter?.(); }}>
      {/* Stone arch pillars */}
      <mesh position={[-1.1, 1.35, 0]} castShadow><boxGeometry args={[0.45, 2.7, 0.55]} /><meshStandardMaterial color="#64748b" roughness={0.85} /></mesh>
      <mesh position={[1.1, 1.35, 0]} castShadow><boxGeometry args={[0.45, 2.7, 0.55]} /><meshStandardMaterial color="#64748b" roughness={0.85} /></mesh>
      <mesh position={[0, 2.75, 0]} castShadow><boxGeometry args={[2.8, 0.45, 0.65]} /><meshStandardMaterial color="#475569" roughness={0.85} /></mesh>
      {/* Swirling arcane portal */}
      <mesh ref={ring} position={[0, 1.35, 0]}>
        <torusGeometry args={[0.82, 0.12, 10, 24]} />
        <meshBasicMaterial color="#a855f7" />
      </mesh>
      <mesh position={[0, 1.35, 0]}>
        <circleGeometry args={[0.78, 20]} />
        <meshBasicMaterial color="#6366f1" transparent opacity={0.65} side={2} />
      </mesh>
      <pointLight position={[0, 1.5, 0.6]} color="#a855f7" intensity={5} distance={7} />
      <Html position={[0, 3.35, 0]} center>
        <div className="label" style={{ background: '#4c1d95', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>⚔️ Co-op Dungeon</div>
      </Html>
    </group>
  );
}

function GusNpc() {
  const ref = useRef();
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = Math.sin(clock.getElapsedTime() * 3) * 0.05;
  });
  return (
    <group ref={ref} position={[2.6, 0, -5.0]} rotation={[0, -0.35, 0]}>
      <mesh position={[0, 0.55, 0]} castShadow><cylinderGeometry args={[0.25, 0.34, 0.65, 12]} /><meshStandardMaterial color="#d97706" roughness={0.7} /></mesh>
      {/* Apron */}
      <mesh position={[0, 0.5, 0.25]} castShadow><boxGeometry args={[0.36, 0.48, 0.08]} /><meshStandardMaterial color="#fef3c7" roughness={0.8} /></mesh>
      <mesh position={[0, 1.12, 0]} castShadow><sphereGeometry args={[0.25, 16, 16]} /><meshStandardMaterial color="#ffe0c7" roughness={0.6} /></mesh>
      <mesh position={[0, 1.32, 0]} castShadow><cylinderGeometry args={[0.22, 0.26, 0.24, 12]} /><meshStandardMaterial color="#ffffff" roughness={0.8} /></mesh>
      <Html position={[0, 1.75, 0]} center className="label">Gus (Innkeeper)</Html>
    </group>
  );
}

function LanternPost({ position }) {
  return (
    <group position={position}>
      <mesh position={[0, 1.1, 0]} castShadow><cylinderGeometry args={[0.06, 0.09, 2.2, 8]} /><meshStandardMaterial color="#4a3728" roughness={0.8} /></mesh>
      <mesh position={[0, 2.25, 0]}><sphereGeometry args={[0.16, 10, 10]} /><meshBasicMaterial color="#fde047" /></mesh>
      <pointLight position={[0, 2.25, 0]} color="#fde047" intensity={3} distance={6} />
    </group>
  );
}

function ClickMarker({ targetRef }) {
  const ref = useRef();
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const ct = targetRef?.current;
    if (!ct) {
      ref.current.visible = false;
      return;
    }
    ref.current.visible = true;
    ref.current.position.set(ct.x, 0.03, ct.z);
    const pulse = 0.85 + Math.sin(clock.getElapsedTime() * 8) * 0.15;
    ref.current.scale.set(pulse, pulse, 1);
  });
  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
      <ringGeometry args={[0.35, 0.52, 24]} />
      <meshBasicMaterial color="#ffd166" transparent opacity={0.85} />
    </mesh>
  );
}

function Town({ heroes, myId, onTap, onEnterDungeon, yawRef, localControl }) {
  const myPosRef = useRef({ x: 0, z: 0 });
  const downPos = useRef(null);
  return (
    <>
      <color attach="background" args={['#bfe3f7']} />
      <fog attach="fog" args={['#bfe3f7', 32, 65]} />
      <hemisphereLight args={['#ffffff', '#a3d977', 1.35]} />
      <directionalLight
        position={[10, 16, 8]}
        intensity={1.35}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={22}
        shadow-camera-bottom={-22}
      />
      {/* Drifting clouds */}
      <Cloud startX={-16} y={13} z={-14} scale={1.3} speed={0.35} />
      <Cloud startX={8} y={15} z={-10} scale={1.1} speed={0.25} />
      <Cloud startX={-4} y={14} z={8} scale={1.0} speed={0.3} />

      {/* Grassy meadow (quick click moves; drag rotates camera) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        onPointerDown={(e) => { downPos.current = { x: e.clientX, y: e.clientY }; }}
        onPointerUp={(e) => {
          if (!downPos.current) return;
          if (Math.hypot(e.clientX - downPos.current.x, e.clientY - downPos.current.y) < 6) onTap(e.point);
          downPos.current = null;
        }}
      >
        <circleGeometry args={[22, 64]} />
        <meshStandardMaterial color="#a8df8e" roughness={0.95} />
      </mesh>
      {/* Cobblestone town plaza & paths */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]} receiveShadow>
        <circleGeometry args={[5.5, 36]} />
        <meshStandardMaterial color="#e8dcc4" roughness={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, -4.5]} receiveShadow>
        <planeGeometry args={[2.0, 5.0]} />
        <meshStandardMaterial color="#dfd1b4" roughness={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, -0.45]} position={[4.5, 0.005, -2.0]} receiveShadow>
        <planeGeometry args={[5.5, 1.6]} />
        <meshStandardMaterial color="#dfd1b4" roughness={0.9} />
      </mesh>

      {/* Lantern posts around the plaza */}
      {[[-4.5, 3.2], [4.5, 3.2], [-4.5, -3.2], [4.5, -3.2]].map(([lx, lz], i) => (
        <LanternPost key={i} position={[lx, 0, lz]} />
      ))}

      {/* Flower patches & rocks */}
      {[[-8, 3, '#f472b6'], [-6, -2, '#facc15'], [7, 4, '#fb7185'], [5, 8, '#c084fc'], [-3, 9, '#facc15'], [10, 1, '#f472b6']].map(([fx, fz, fc], i) => (
        <group key={i} position={[fx, 0, fz]}>
          <mesh position={[0, 0.08, 0]}><sphereGeometry args={[0.14, 8, 8]} /><meshBasicMaterial color={fc} /></mesh>
          <mesh position={[0.25, 0.07, 0.18]}><sphereGeometry args={[0.11, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[-0.2, 0.06, 0.22]}><sphereGeometry args={[0.12, 8, 8]} /><meshBasicMaterial color={fc} /></mesh>
        </group>
      ))}

      {/* Center well / fountain */}
      <group position={[0, 0, 0]}>
        <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.9, 1.0, 0.6, 16]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.85} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.52, 0]}>
          <circleGeometry args={[0.75, 16]} />
          <meshStandardMaterial color="#38bdf8" roughness={0.2} metalness={0.1} />
        </mesh>
      </group>

      {/* Cosy Inn + Smoke + Gus */}
      <group position={[0, 0, -7]}>
        <mesh position={[0, 1.25, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.2, 2.5, 3.2]} />
          <meshStandardMaterial color="#fff2cc" roughness={0.85} />
        </mesh>
        <mesh position={[0, 3.2, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[3.5, 1.7, 4]} />
          <meshStandardMaterial color="#e07a6f" roughness={0.8} />
        </mesh>
        <mesh position={[1.2, 3.4, -0.6]} castShadow>
          <boxGeometry args={[0.5, 1.2, 0.5]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.85} />
        </mesh>
        <ChimneySmoke />
        <mesh position={[0, 0.75, 1.62]}>
          <boxGeometry args={[0.85, 1.5, 0.08]} />
          <meshBasicMaterial color="#ffd166" />
        </mesh>
        {[-1.2, 1.2].map((wx) => (
          <mesh key={wx} position={[wx, 1.4, 1.62]}>
            <boxGeometry args={[0.6, 0.6, 0.08]} />
            <meshBasicMaterial color="#ffe599" />
          </mesh>
        ))}
      </group>
      <GusNpc />
      <DungeonPortal onEnter={onEnterDungeon} />

      {/* Trees */}
      {[
        [-10, -4, 1.1], [9, -8, 1.2], [-7, 9, 0.95], [11, 6, 1.05],
        [3, 12, 1.0], [-13, 3, 1.15], [13, -2, 0.9], [-4, -12, 1.1],
      ].map(([x, z, s]) => <Tree key={`${x},${z}`} position={[x, 0, z]} scale={s} />)}
      <Sage />
      <ClickMarker targetRef={localControl?.clickTargetRef} />
      {Object.entries(heroes).map(([id, h]) => (
        <Hero key={id} hero={h} me={id === myId} myPosRef={myPosRef} localControl={id === myId ? localControl : null} />
      ))}
      <CameraFollow posRef={myPosRef} active={Boolean(myId && heroes[myId])} yawRef={yawRef} />
    </>
  );
}

function QuestHud({ heroName }) {
  const [open, setOpen] = useState(false);
  const [quest, setQuest] = useState(null);
  const [status, setStatus] = useState('');

  const loadQuest = async () => {
    try {
      const r = await fetch(`/api/hero/${encodeURIComponent(heroName)}/quest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ day: { sleepMin: 450, restingHr: 60 } }),
      });
      if (r.ok) setQuest(await r.json());
    } catch {
      // ignore if endpoint not yet merged
    }
  };

  const checkin = async (kind) => {
    setStatus('Saving…');
    try {
      const r = await fetch(`/api/hero/${encodeURIComponent(heroName)}/day`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          day: {
            dayIndex: Math.floor(Date.now() / 86400000),
            checkins: { [kind]: 1 },
          },
        }),
      });
      if (r.ok) {
        setStatus(`Logged ${kind}!`);
      } else {
        setStatus(r.status === 409 ? 'Already logged today.' : 'Could not save check-in.');
      }
    } catch {
      setStatus('Could not reach server.');
    }
    setTimeout(() => setStatus(''), 2500);
  };

  if (!open) {
    return (
      <button className="quest-btn" onClick={() => { setOpen(true); loadQuest(); }}>
        Today&apos;s Quest &amp; Check-ins
      </button>
    );
  }

  return (
    <div className="panel quest-panel">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <strong>Today&apos;s Quest</strong>
        <button type="button" onClick={() => setOpen(false)} style={{ flex: 'none', padding: '6px 12px' }}>Close</button>
      </div>
      {quest ? (
        <p style={{ margin: 0 }}>
          Tier: <strong>{quest.difficulty}</strong> · Focus: <strong>{quest.targetAttribute}</strong>
        </p>
      ) : (
        <p style={{ margin: 0, opacity: 0.75 }}>Ready when you are — rest days count too.</p>
      )}
      <div className="row">
        <button type="button" onClick={() => checkin('water')}>+ Water</button>
        <button type="button" onClick={() => checkin('mind')}>+ Mind</button>
        <button type="button" onClick={() => checkin('cooking')}>+ Cook</button>
      </div>
      {status && <p style={{ margin: 0, fontSize: '0.85rem', color: '#2e7d32' }}>{status}</p>}
    </div>
  );
}

function DungeonHud() {
  const [open, setOpen] = useState(false);
  const [dungeonId, setDungeonId] = useState(null);
  const [state, setState] = useState(null);
  const [msg, setMsg] = useState('');

  const start = async () => {
    setMsg('');
    try {
      const r = await fetch('/api/dungeon/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetLevel: 1 }),
      });
      if (!r.ok) return setMsg('Dungeon not ready yet.');
      const data = await r.json();
      setDungeonId(data.id);
      setState(data.state);
    } catch {
      setMsg('Could not reach server.');
    }
  };

  const step = async () => {
    if (!dungeonId) return;
    const r = await fetch(`/api/dungeon/${dungeonId}/step`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dt: 1 }),
    });
    if (r.ok) setState((await r.json()).state);
  };

  const ability = async () => {
    if (!dungeonId || !state?.heroes?.[0]) return;
    const r = await fetch(`/api/dungeon/${dungeonId}/ability`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ heroId: state.heroes[0].id }),
    });
    if (r.ok) {
      const data = await r.json();
      setState(data.state);
      if (!data.triggered) setMsg('Ability on cooldown.');
      else setMsg('');
    }
  };

  if (!open) {
    return (
      <button className="dungeon-btn" onClick={() => { setOpen(true); if (!state) start(); }}>
        Enter Dungeon
      </button>
    );
  }

  const hero = state?.heroes?.[0];
  return (
    <div className="panel dungeon-panel">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <strong>{state ? `${state.tier} · Wave ${state.wave}` : 'Dungeon'}</strong>
        <button type="button" onClick={() => setOpen(false)} style={{ flex: 'none', padding: '6px 12px' }}>Close</button>
      </div>
      {state ? (
        <>
          <p style={{ margin: 0 }}>
            Enemies: <strong>{state.enemies}</strong> (HP {state.enemyHp})
          </p>
          {hero && (
            <p style={{ margin: 0, fontSize: '0.9rem' }}>
              Hero HP: <strong>{hero.hp}</strong>/{hero.maxHp} · Shield: <strong>{hero.shield}</strong>
            </p>
          )}
          <div className="row">
            <button type="button" onClick={step}>Attack Wave</button>
            <button type="button" onClick={ability} disabled={hero?.cooldown > 0}>
              {hero?.cooldown > 0 ? `Cooldown (${hero.cooldown}s)` : hero?.ability || 'Ability'}
            </button>
          </div>
        </>
      ) : (
        <p style={{ margin: 0 }}>{msg || 'Entering…'}</p>
      )}
      {msg && state && <p style={{ margin: 0, fontSize: '0.85rem', opacity: 0.8 }}>{msg}</p>}
    </div>
  );
}

function Npc() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [reply, setReply] = useState('');
  const ask = async (e) => {
    e.preventDefault();
    setReply('…');
    const r = await fetch('/api/npc', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: text }) });
    setReply((await r.json()).reply);
    setText('');
  };
  if (!open) return <button className="npc-btn" onClick={() => setOpen(true)}>Talk to Gus the innkeeper</button>;
  return (
    <form className="panel npc" onSubmit={ask}>
      <strong>Gus, innkeeper</strong>
      {reply && <p>{reply}</p>}
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Say something…" maxLength={300} />
      <div className="row"><button type="submit">Say</button><button type="button" onClick={() => setOpen(false)}>Close</button></div>
    </form>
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

function App() {
  const saved = (() => {
    try { return JSON.parse(localStorage.getItem('health_hack_hero') || 'null'); } catch { return null; }
  })();
  const [room, setRoom] = useState(null);
  const [heroes, setHeroes] = useState({});
  const [dungeonRoom, setDungeonRoom] = useState(null);
  const [dungeonState, setDungeonState] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [emote, setEmote] = useState('');
  useEffect(() => {
    if (!emote) return;
    const t = setTimeout(() => setEmote(''), 2000);
    return () => clearTimeout(t);
  }, [emote]);
  const dungeonYawRef = useRef(0);
  const [authMode, setAuthMode] = useState('register');
  const [name, setName] = useState(saved?.name || '');
  const [password, setPassword] = useState('');
  const [color, setColor] = useState(saved?.color || COLORS[0]);
  const [focus, setFocus] = useState(saved?.focus || 'cardio');
  const [sleep, setSleep] = useState(saved?.sleep || 'steady');
  const [starterHero, setStarterHero] = useState(null);
  const [error, setError] = useState('');
  const [code, setCode] = useState(pairingCode);
  const bindCode = (e) => { // phone-first: the app made the code, this Hero adopts it
    e.preventDefault();
    const next = new FormData(e.target).get('code').toString().trim().toUpperCase();
    if (!CODE_RE.test(next)) return;
    room.send('bind', { code: next });
    try { localStorage.setItem('pairingCode', next); } catch {}
    setCode(next);
    e.target.reset();
  };
  const [player] = useState(() => saved?.player // randomUUID needs https; LAN phones run on http
    || Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''));
  const joining = useRef(false);
  const mine = room && heroes[room.sessionId];
  const [menu, setMenu] = useState(false);
  const toast = useProgressToast(mine);
  const yawRef = useRef(0);
  const keysRef = useRef(new Set());
  const clickTargetRef = useRef(null);

  useEffect(() => {
    if (!room || dungeonRoom) return;
    const keys = keysRef.current;
    keys.clear();
    const onKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', ' ', 'e'].includes(k)) {
        if (k === ' ') e.preventDefault();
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
    const onKeyUp = (e) => keys.delete(e.key.toLowerCase());
    const onBlur = () => keys.clear();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      keys.clear();
    };
  }, [room, dungeonRoom]);

  const localControl = room && !dungeonRoom ? {
    keysRef,
    yawRef,
    clickTargetRef,
    onSendMove: (pos) => room.send('move', pos),
  } : null;

  useEffect(() => {
    if (!dungeonRoom) return;
    const keys = new Set();
    const sendInput = () => {
      let fwd = 0;
      let right = 0;
      if (keys.has('w') || keys.has('arrowup')) fwd += 1;
      if (keys.has('s') || keys.has('arrowdown')) fwd -= 1;
      if (keys.has('a') || keys.has('arrowleft')) right -= 1;
      if (keys.has('d') || keys.has('arrowright')) right += 1;
      if (fwd === 0 && right === 0) {
        dungeonRoom.send('input', { dx: 0, dz: 0 });
      } else {
        const yaw = dungeonYawRef.current || 0;
        const mag = Math.hypot(fwd, right);
        const nf = fwd / mag;
        const nr = right / mag;
        const dx = -Math.sin(yaw) * nf + Math.cos(yaw) * nr;
        const dz = -Math.cos(yaw) * nf - Math.sin(yaw) * nr;
        dungeonRoom.send('input', { dx, dz });
      }
    };
    const onKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        if (!keys.has(k)) { keys.add(k); sendInput(); }
      } else if (k === ' ' || k === '1') {
        e.preventDefault();
        dungeonRoom.send('ability');
      } else if (k === 'shift' || k === 'e') {
        dungeonRoom.send('dash');
      }
    };
    const onKeyUp = (e) => {
      const k = e.key.toLowerCase();
      if (keys.delete(k)) sendInput();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [dungeonRoom]);

  const enterDungeon = async (biome = 'crypt', partyCode = '') => {
    setPickerOpen(false);
    const token = localStorage.getItem('health_hack_token') || '';
    try {
      const dr = await new Client(wsUrl).joinOrCreate('dungeon', { token, color, code, biome, partyCode });
      dr.onStateChange((s) => {
        const nextHeroes = {};
        s.heroes.forEach((h, id) => {
          nextHeroes[id] = { name: h.name, color: h.color, x: h.x, z: h.z, hp: h.hp, maxHp: h.maxHp, shield: h.shield, cooldown: h.cooldown, alive: h.alive, level: h.level, damage: h.damage, upgrades: h.upgrades, multishot: h.multishot };
        });
        const nextEnemies = {};
        s.enemies.forEach((e, id) => {
          nextEnemies[id] = { kind: e.kind, x: e.x, z: e.z, hp: e.hp, maxHp: e.maxHp };
        });
        const nextProjectiles = {};
        s.projectiles.forEach((p, id) => {
          nextProjectiles[id] = { x: p.x, z: p.z, fromEnemy: p.fromEnemy, color: p.color };
        });
        const nextLoot = {};
        s.loot?.forEach((item, id) => {
          nextLoot[id] = { kind: item.kind, x: item.x, z: item.z };
        });
        setDungeonState({ biome: s.biome, wave: s.wave, score: s.score, status: s.status, heroes: nextHeroes, enemies: nextEnemies, projectiles: nextProjectiles, loot: nextLoot });
      });
      setDungeonRoom(dr);
    } catch (err) {
      console.error('dungeon join failed', err);
    }
  };

  const leaveDungeon = () => {
    dungeonRoom?.leave();
    setDungeonRoom(null);
    setDungeonState(null);
  };

  const join = async (e) => {
    if (e) e.preventDefault();
    if (joining.current) return; // StrictMode runs the mount effect twice; one join only
    joining.current = true;
    setError('');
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
        // Expired or unknown session (accounts reset on server restart): back to the login form.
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
      setError('Could not reach the town, try again in a moment.');
      console.error(err);
    } finally {
      joining.current = false;
    }
  };
  useEffect(() => {
    if (saved?.name && localStorage.getItem('health_hack_token') && !room) join();
  }, []);
  useEffect(() => () => room?.leave(), [room]);
  useEffect(() => {
    if (!room) return;
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      if (e.key === 'c' || e.key === 'C') setMenu((m) => !m);
      if (e.key === 'Escape') setMenu(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [room]);

  return (
    <>
      <Canvas shadows dpr={[1, 1.5]} camera={{ position: [0, 18, 18], fov: 45 }}>
        {dungeonRoom && dungeonState ? (
          <DungeonArena
            state={dungeonState}
            myId={dungeonRoom.sessionId}
            yawRef={dungeonYawRef}
          />
        ) : (
          <Town
            heroes={heroes}
            myId={room?.sessionId}
            onTap={(p) => {
              const target = resolveCollision(p.x, p.z);
              clickTargetRef.current = target;
              room?.send('move', target);
            }}
            onEnterDungeon={room ? () => setPickerOpen(true) : undefined}
            yawRef={yawRef}
            localControl={localControl}
          />
        )}
      </Canvas>
      {!room ? (
        <div className="modal-backdrop">
        <form className="panel join" onSubmit={join}>
          <h1>Health Hack Town</h1>
          <p>Your habits power your Hero. Pick a name and a colour.</p>
          <div className="row">
            <button type="button" onClick={() => setAuthMode('register')} style={authMode === 'register' ? { background: 'var(--accent)', color: '#fff' } : {}}>Register</button>
            <button type="button" onClick={() => setAuthMode('login')} style={authMode === 'login' ? { background: 'var(--accent)', color: '#fff' } : {}}>Login</button>
          </div>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Username" maxLength={20} required />
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (min 4 chars)" minLength={4} required />
          <div className="swatches">
            {COLORS.map((c) => (
              <button type="button" key={c} className={c === color ? 'on' : ''} style={{ background: c }} onClick={() => setColor(c)} aria-label={`colour ${c}`} />
            ))}
          </div>
          <div className="row" style={{ fontSize: '0.85rem' }}>
            <select value={focus} onChange={(e) => setFocus(e.target.value)} aria-label="Starter focus" style={{ flex: 1, padding: '8px', borderRadius: '10px', border: '2px solid var(--soft)' }}>
              <option value="cardio">Focus: Cardio (Ranger)</option>
              <option value="strength">Focus: Gym (Guardian)</option>
              <option value="mind">Focus: Mind (Sage)</option>
              <option value="social">Focus: Social (Bard)</option>
            </select>
            <select value={sleep} onChange={(e) => setSleep(e.target.value)} aria-label="Sleep habit" style={{ flex: 1, padding: '8px', borderRadius: '10px', border: '2px solid var(--soft)' }}>
              <option value="steady">Sleep: Steady</option>
              <option value="short">Sleep: Short</option>
            </select>
          </div>
          <button type="submit">{authMode === 'login' ? 'Log in & Enter Town' : 'Register & Enter Town'}</button>
          {error && <p className="error">{error}</p>}
        </form>
        </div>
      ) : dungeonRoom && dungeonState ? (
        <>
          <div className="hud">
            ⚔️ {(BIOME_THEMES[dungeonState.biome]?.name || 'Dungeon')} · Wave {dungeonState.wave} · Score {dungeonState.score} · {Object.keys(dungeonState.heroes).length} in party · DMG {dungeonState.heroes[dungeonRoom.sessionId]?.damage ?? 18} · Arrows x{dungeonState.heroes[dungeonRoom.sessionId]?.multishot ?? 1}
          </div>
          {(dungeonState.heroes[dungeonRoom.sessionId]?.upgrades ?? 0) > 0 && (
            <div className="panel" style={{ bottom: 84, top: 'auto', width: 'min(480px, calc(100vw - 24px))', padding: 12 }}>
              <strong style={{ textAlign: 'center' }}>⬆️ Level Up! Choose a Dungeon Upgrade ({dungeonState.heroes[dungeonRoom.sessionId].upgrades} left)</strong>
              <div className="row">
                <button type="button" onClick={() => dungeonRoom.send('upgrade', { kind: 'multishot' })}>🏹 +1 Arrow</button>
                <button type="button" onClick={() => dungeonRoom.send('upgrade', { kind: 'rapid' })}>⚡ Rapid Fire</button>
                <button type="button" onClick={() => dungeonRoom.send('upgrade', { kind: 'power' })}>⚔️ +8 DMG</button>
                <button type="button" onClick={() => dungeonRoom.send('upgrade', { kind: 'vitality' })}>❤️ +30 HP</button>
              </div>
            </div>
          )}
          <div className="panel" style={{ bottom: 16, top: 'auto', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', width: 'auto' }}>
            <button
              type="button"
              onClick={() => dungeonRoom.send('ability')}
              disabled={(dungeonState.heroes[dungeonRoom.sessionId]?.cooldown ?? 0) > 0}
            >
              {(dungeonState.heroes[dungeonRoom.sessionId]?.cooldown ?? 0) > 0
                ? `Nova (${Math.ceil(dungeonState.heroes[dungeonRoom.sessionId].cooldown)}s)`
                : '✨ Nova [Space]'}
            </button>
            {dungeonState.status === 'gameover' && (
              <button type="button" onClick={() => dungeonRoom.send('restart')}>Restart Run</button>
            )}
            <button type="button" onClick={leaveDungeon} style={{ background: 'var(--soft)', color: 'var(--ink)' }}>Back to Town</button>
          </div>
        </>
      ) : (
        <>
          <button className="hero-btn" onClick={() => setMenu(true)}>Hero (C)</button>
          {menu && mine && <HeroMenu hero={mine} code={code} onClose={() => setMenu(false)} />}
          {toast && <div className="toast">{toast}</div>}
          <div className="hud">
            WASD move · Shift sprint · Space double-jump · E dash · Drag rotate · {Object.keys(heroes).length} in town
            {starterHero ? ` · ${starterHero.heroClass}` : ''}
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem('health_hack_token');
                localStorage.removeItem('health_hack_hero');
                room?.leave();
                setRoom(null);
              }}
              style={{ marginLeft: 10, padding: '2px 10px', fontSize: '0.75rem', background: 'var(--soft)', color: 'var(--ink)' }}
            >
              Logout
            </button>
          </div>
          {emote && (
            <div className="panel" style={{ bottom: 80, top: 'auto', width: 'auto', padding: '8px 16px', fontWeight: 700, pointerEvents: 'none' }}>
              {emote}
            </div>
          )}
          <div className="panel sheet">
            <div><strong>{mine?.name}</strong> <span className={`pill${mine?.linked ? ' on' : ''}`}>Companion code <b>{code}</b>{mine?.linked ? ' · linked' : ''}</span></div>
            <div className="row stats">
              <span>👣 {(mine?.steps ?? 0).toLocaleString()} steps today</span>
              <span>💧 Mana {mine?.mana ?? 0}</span>
            </div>
            <button type="button" onClick={() => room.send('checkin', { kind: 'water' })}>I drank a glass of water</button>
            <form className="row" onSubmit={bindCode}>
              <input name="code" placeholder="Code from your app" maxLength={5} autoCapitalize="characters" />
              <button type="submit">Bind</button>
            </form>
          </div>
          <QuestHud heroName={name || 'Hero'} />
          <button className="dungeon-btn" onClick={() => setPickerOpen(true)}>⚔️ Dungeons</button>
          <DungeonPickerModal open={pickerOpen} onClose={() => setPickerOpen(false)} onJoin={enterDungeon} />
          <StatsModal profile={{ hero: { ...(starterHero || {}), level: mine?.level ?? 1, xp: mine?.xp ?? 0, streak: mine?.streak ?? 0, mana: mine?.mana ?? 0, attributes: mine?.attributes || starterHero?.attributes || {} } }} heroes={heroes} />
          <DemoModal />
          <Npc />
          <TownQuiz code={code} />
        </>
      )}
    </>
  );
}

class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="panel join">
        <h2>Something went wrong</h2>
        <p style={{ fontSize: '0.85rem' }}>{String(this.state.error?.message || this.state.error)}</p>
        <button type="button" onClick={() => { localStorage.removeItem('health_hack_token'); location.reload(); }}>Reload &amp; Reset Session</button>
      </div>
    );
  }
}

createRoot(document.getElementById('root')).render(<StrictMode><ErrorBoundary><App /></ErrorBoundary></StrictMode>);
