import { StrictMode, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { Client } from '@colyseus/sdk';

const wsUrl = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`;
const COLORS = ['#6fa8dc', '#e06666', '#93c47d', '#f6b26b', '#8e7cc3', '#ffd966'];

function Hero({ hero, me }) {
  const ref = useRef();
  useFrame(() => {
    if (!ref.current) return;
    ref.current.position.x += (hero.x - ref.current.position.x) * 0.2; // smooth the 10 Hz server updates
    ref.current.position.z += (hero.z - ref.current.position.z) * 0.2;
  });
  return (
    <group ref={ref} position={[hero.x, 0, hero.z]}>
      <mesh position={[0, 0.6, 0]}>
        <capsuleGeometry args={[0.35, 0.5, 4, 12]} />
        <meshToonMaterial color={hero.color} />
      </mesh>
      <mesh position={[0, 1.35, 0]}>
        <sphereGeometry args={[0.28, 16, 16]} />
        <meshToonMaterial color="#ffe0c7" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <circleGeometry args={[0.45, 24]} />
        <meshBasicMaterial color="#000" transparent opacity={0.12} />
      </mesh>
      <Html position={[0, 2, 0]} center className={`label${me ? ' me' : ''}${hero.synthetic ? ' synthetic' : ''}`}>
        {hero.name}
      </Html>
    </group>
  );
}

function Town({ heroes, myId, onTap }) {
  return (
    <>
      <color attach="background" args={['#cfe8f7']} />
      <fog attach="fog" args={['#cfe8f7', 30, 60]} />
      <hemisphereLight args={['#ffffff', '#b7d7a8', 1.4]} />
      <directionalLight position={[8, 12, 5]} intensity={1.2} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} onPointerDown={(e) => onTap(e.point)}>
        <circleGeometry args={[22, 64]} />
        <meshToonMaterial color="#b7e1a1" />
      </mesh>
      {/* inn and a few trees: placeholders until the CC0 KayKit / Quaternius models land */}
      <group position={[0, 0, -6]}>
        <mesh position={[0, 1.2, 0]}><boxGeometry args={[4, 2.4, 3]} /><meshToonMaterial color="#fff2cc" /></mesh>
        <mesh position={[0, 3, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[3.3, 1.6, 4]} /><meshToonMaterial color="#e6a19a" /></mesh>
      </group>
      {[[-10, -4], [9, -8], [-7, 9], [11, 6], [3, 12]].map(([x, z]) => (
        <group key={`${x},${z}`} position={[x, 0, z]}>
          <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.2, 0.25, 1]} /><meshToonMaterial color="#b4876b" /></mesh>
          <mesh position={[0, 1.6, 0]}><coneGeometry args={[1, 2, 8]} /><meshToonMaterial color="#7cbf8e" /></mesh>
        </group>
      ))}
      {Object.entries(heroes).map(([id, h]) => <Hero key={id} hero={h} me={id === myId} />)}
    </>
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

function App() {
  const [room, setRoom] = useState(null);
  const [heroes, setHeroes] = useState({});
  const [name, setName] = useState('');
  const [color, setColor] = useState(COLORS[0]);
  const [error, setError] = useState('');

  const join = async (e) => {
    e.preventDefault();
    try {
      const r = await new Client(wsUrl).joinOrCreate('town', { name: name || 'Hero', color });
      r.onStateChange((s) => {
        const next = {};
        s.heroes.forEach((h, id) => { next[id] = { name: h.name, color: h.color, x: h.x, z: h.z, synthetic: h.synthetic }; });
        setHeroes(next);
      });
      setRoom(r);
    } catch (err) {
      setError('Could not reach the town, try again in a moment.');
      console.error(err);
    }
  };
  useEffect(() => () => room?.leave(), [room]);

  return (
    <>
      <Canvas dpr={[1, 1.5]} camera={{ position: [0, 18, 18], fov: 45 }}>
        <Town heroes={heroes} myId={room?.sessionId} onTap={(p) => room?.send('move', { x: p.x, z: p.z })} />
      </Canvas>
      {!room ? (
        <form className="panel join" onSubmit={join}>
          <h1>Health Hack Town</h1>
          <p>Your habits power your Hero. Pick a name and a colour.</p>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Hero name" maxLength={20} />
          <div className="swatches">
            {COLORS.map((c) => (
              <button type="button" key={c} className={c === color ? 'on' : ''} style={{ background: c }} onClick={() => setColor(c)} aria-label={`colour ${c}`} />
            ))}
          </div>
          <button type="submit">Enter the town</button>
          {error && <p className="error">{error}</p>}
        </form>
      ) : (
        <>
          <div className="hud">Tap the ground to walk · {Object.keys(heroes).length} heroes in town</div>
          <Npc />
        </>
      )}
    </>
  );
}

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
