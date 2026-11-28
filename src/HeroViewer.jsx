// /hero?code=XXXXX: just this player's 3D Hero, slowly turning. The Companion shows it in a WebView,
// so the phone and the town draw the exact same KayKit model with the same earned gear (docs/design-sync.md).
import { Suspense, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { KayKitBody } from './KayKitBody.jsx';

const POLL_MS = 3000;

// Mounted inside Suspense next to the body, so it fires once the model has loaded: the Companion only shows the
// WebView after this message, so a server without this page can never leak the website into the app.
function Ready() {
  useEffect(() => { window.ReactNativeWebView?.postMessage('hero-ready'); }, []);
  return null;
} // equips and model changes on the phone show up here within a few seconds

function Viewer({ code }) {
  const [saved, setSaved] = useState(null);
  const [trying, setTrying] = useState({}); // pieces the phone is trying on, e.g. { weapon: 'sun_blade' }
  const motion = useRef({ speed: 0, air: false });
  useEffect(() => {
    const load = () => fetch(`/api/companion/${code}`).then((r) => r.ok && r.json()).then((s) => s && setSaved({
      model: s.model, meditating: false, weapon: s.loadout.weapon, shield: s.loadout.shield, head: s.loadout.head, cape: s.loadout.cape,
    })).catch(() => {});
    // The Companion drives these from its WebView: try a piece on, or reload right after an equip.
    window.heroTry = (patch) => setTrying(patch || {});
    window.heroReload = load;
    load();
    const id = setInterval(load, POLL_MS);
    return () => clearInterval(id);
  }, [code]);
  const hero = saved && { ...saved, ...trying };
  return (
    <Canvas dpr={[1, 2]} camera={{ position: [0, 1.3, 4.8], fov: 32 }} gl={{ alpha: true }}>
      <hemisphereLight args={['#ffffff', '#f6dfcd', 1.6]} />
      <directionalLight position={[3, 5, 4]} intensity={2.2} />
      <directionalLight position={[-3, 2, -4]} intensity={0.8} color="#a29cff" />
      <Suspense fallback={null}>{hero && <group key={hero.model} position={[0, -0.1, 0]}><KayKitBody hero={hero} motion={motion} /><Ready /></group>}</Suspense>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.09, 0]}>
        <circleGeometry args={[0.8, 32]} />
        <meshBasicMaterial color="#000" transparent opacity={0.12} />
      </mesh>
      <OrbitControls target={[0, 0.95, 0]} enablePan={false} enableZoom={false} autoRotate autoRotateSpeed={1.2}
        minPolarAngle={Math.PI / 3} maxPolarAngle={Math.PI / 2} />
    </Canvas>
  );
}

export function mountHeroViewer() {
  const q = new URLSearchParams(location.search);
  const code = (q.get('code') || '').toUpperCase();
  const bg = /^#[0-9a-f]{6}$/i.test(q.get('bg') || '') ? q.get('bg') : 'transparent';
  for (const el of [document.documentElement, document.body, document.getElementById('root')]) el.style.background = bg;
  createRoot(document.getElementById('root')).render(<Viewer code={code} />);
}
