import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import { Hero } from './Hero.jsx';
import { RIVER_Z } from '../server/collision.js';

// ---------- Painterly Procedural Canvas Textures ----------
function makeGrassTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#68964c';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 80; i++) {
    const x = (Math.sin(i * 12.9898) * 0.5 + 0.5) * 512;
    const y = (Math.cos(i * 78.233) * 0.5 + 0.5) * 512;
    const r = 28 + (i % 5) * 16;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, i % 2 === 0 ? 'rgba(132, 178, 86, 0.28)' : 'rgba(72, 118, 56, 0.24)');
    grad.addColorStop(1, 'rgba(104, 150, 76, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 650; i++) {
    const x = (i * 73) % 512;
    const y = (i * 197) % 512;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(146, 192, 98, 0.5)' : 'rgba(64, 108, 48, 0.4)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + ((i % 5) - 2) * 1.2, y - 4 - (i % 4));
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(20, 20);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCobbleTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#918676';
  ctx.fillRect(0, 0, 256, 256);

  const tones = ['#d2c6b0', '#c7baa2', '#dcd2be', '#b8aa92', '#ccc0aa'];
  const rows = 8;
  const h = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 6;
    const w = 256 / cols;
    const off = (r % 2) * (w * 0.5);
    for (let col = -1; col <= cols; col++) {
      const idx = Math.abs(r * 7 + col * 13);
      ctx.fillStyle = tones[idx % tones.length];
      ctx.beginPath();
      ctx.roundRect(col * w + off + 2.5, r * h + 2.5, w - 5, h - 5, 6);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDirtTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#bfa67e';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 280; i++) {
    const x = (i * 53) % 256;
    const y = (i * 101) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(155, 128, 90, 0.35)' : 'rgba(222, 202, 168, 0.35)';
    ctx.beginPath();
    ctx.arc(x, y, 2 + (i % 4), 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWaterTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2d9398';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 42; i++) {
    const x = (i * 47) % 256;
    const y = (i * 89) % 256;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(186, 236, 240, 0.35)' : 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 18, y - 4, x + 36, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSkyTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#2a5f96');
  g.addColorStop(0.28, '#5b9bd5');
  g.addColorStop(0.47, '#a8d1ea');
  g.addColorStop(0.55, '#ede6d8');
  g.addColorStop(0.64, '#c7dbc9');
  g.addColorStop(1.0, '#5a824e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------- Camera Rig (Scenic Orbit on Login -> Smooth Follow In-Game) ----------
function CameraRig({ posRef, active, yawRef }) {
  const ctrlRef = useRef();
  const prev = useRef(null);

  useFrame(({ camera, clock }) => {
    const ctrl = ctrlRef.current;
    if (!ctrl) return;
    if (!active || !posRef?.current) {
      const t = clock.getElapsedTime() * 0.12;
      camera.position.set(Math.sin(t) * 24, 12.5 + Math.sin(t * 1.2) * 1.2, Math.cos(t) * 24);
      ctrl.target.set(0, 2.0, -2);
      ctrl.update();
      prev.current = null;
      return;
    }
    const { x, y = 0, z } = posRef.current;
    if (!prev.current) {
      prev.current = { x, y, z };
      ctrl.target.set(x, y + 1.1, z);
      camera.position.set(x, y + 10.5, z + 14.5);
      ctrl.update();
      return;
    }
    const dx = x - prev.current.x;
    const dy = (y - prev.current.y) * 0.2;
    const dz = z - prev.current.z;
    if (dx !== 0 || dy !== 0 || dz !== 0) {
      ctrl.target.x += dx;
      ctrl.target.y += dy;
      ctrl.target.z += dz;
      camera.position.x += dx;
      camera.position.y += dy;
      camera.position.z += dz;
      prev.current.x = x;
      prev.current.y += dy;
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
      minPolarAngle={0.22}
      maxPolarAngle={Math.PI / 2.22}
      minDistance={6.5}
      maxDistance={30}
    />
  );
}

// ---------- Soft Storybook Horizon (Rolling Hills & Distant Misty Peaks) ----------
function SkyAndHorizon() {
  const skyTex = useMemo(() => makeSkyTexture(), []);
  const hills = useMemo(() => Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2;
    const dist = 76 + (i % 3) * 10;
    return {
      x: Math.cos(a) * dist,
      z: Math.sin(a) * dist,
      rx: 20 + (i % 4) * 5,
      ry: 7 + (i % 3) * 4,
      rz: 18 + (i % 3) * 5,
      color: i % 2 === 0 ? '#5b8a4b' : '#4e7b45',
    };
  }), []);

  const peaks = useMemo(() => Array.from({ length: 18 }, (_, i) => {
    const a = (i / 18) * Math.PI * 2 + 0.18;
    const dist = 112 + (i % 2) * 14;
    const h = 26 + ((i * 13) % 18);
    return {
      x: Math.cos(a) * dist,
      z: Math.sin(a) * dist,
      h,
      r: 22 + (i % 4) * 6,
      color: i % 2 === 0 ? '#8ba5b8' : '#7b97ad',
    };
  }), []);

  return (
    <group>
      <mesh>
        <sphereGeometry args={[185, 24, 16]} />
        <meshBasicMaterial map={skyTex} side={THREE.BackSide} fog={false} />
      </mesh>
      {/* Warm golden sun */}
      <group position={[65, 58, -95]}>
        <mesh><sphereGeometry args={[6.5, 16, 16]} /><meshBasicMaterial color="#fff8d6" fog={false} /></mesh>
        <mesh><sphereGeometry args={[11, 16, 16]} /><meshBasicMaterial color="#fde68a" transparent opacity={0.24} fog={false} /></mesh>
      </group>
      {/* Soft distant misty mountains (blended smoothly into horizon fog) */}
      {peaks.map((m, i) => (
        <mesh key={i} position={[m.x, m.h * 0.42 - 2, m.z]}>
          <coneGeometry args={[m.r, m.h, 8]} />
          <meshStandardMaterial color={m.color} roughness={0.95} />
        </mesh>
      ))}
      {/* Gentle rolling green hills around the valley */}
      {hills.map((h, i) => (
        <mesh key={i} position={[h.x, -1.5, h.z]} scale={[h.rx, h.ry, h.rz]}>
          <sphereGeometry args={[1, 14, 10]} />
          <meshStandardMaterial color={h.color} roughness={0.95} />
        </mesh>
      ))}
    </group>
  );
}

function Cloud({ startX, y, z, scale = 1, speed = 0.25 }) {
  const ref = useRef();
  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.position.x = ((startX + clock.getElapsedTime() * speed + 80) % 160) - 80;
  });
  return (
    <group ref={ref} position={[startX, y, z]} scale={scale}>
      <mesh><sphereGeometry args={[2.3, 14, 10]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.78} /></mesh>
      <mesh position={[2.1, -0.25, 0.2]}><sphereGeometry args={[1.7, 14, 10]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.78} /></mesh>
      <mesh position={[-2.0, -0.3, -0.2]}><sphereGeometry args={[1.6, 14, 10]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.78} /></mesh>
    </group>
  );
}

// ---------- Smooth Cohesive Storybook Trees & Props ----------
function StorybookTree({ position, scale = 1, kind = 'oak' }) {
  if (kind === 'pine') {
    return (
      <group position={position} scale={scale}>
        <mesh position={[0, 0.8, 0]} castShadow>
          <cylinderGeometry args={[0.18, 0.3, 1.6, 8]} />
          <meshStandardMaterial color="#65432d" roughness={0.92} />
        </mesh>
        <mesh position={[0, 2.0, 0]} castShadow>
          <coneGeometry args={[1.35, 2.0, 9]} />
          <meshStandardMaterial color="#2f5d3e" roughness={0.88} />
        </mesh>
        <mesh position={[0, 3.05, 0]} castShadow>
          <coneGeometry args={[1.05, 1.7, 9]} />
          <meshStandardMaterial color="#3b7049" roughness={0.88} />
        </mesh>
        <mesh position={[0, 3.95, 0]} castShadow>
          <coneGeometry args={[0.68, 1.3, 9]} />
          <meshStandardMaterial color="#498354" roughness={0.88} />
        </mesh>
      </group>
    );
  }
  const palette = kind === 'orchard'
    ? ['#7da852', '#90b860', '#a6c46e']
    : ['#43783b', '#528c45', '#396934'];
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 1.15, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.33, 2.3, 10]} />
        <meshStandardMaterial color="#6c4830" roughness={0.92} />
      </mesh>
      <mesh position={[0, 2.75, 0]} castShadow>
        <sphereGeometry args={[1.25, 16, 14]} />
        <meshStandardMaterial color={palette[0]} roughness={0.86} />
      </mesh>
      <mesh position={[0.78, 2.38, 0.42]} castShadow>
        <sphereGeometry args={[0.85, 14, 12]} />
        <meshStandardMaterial color={palette[1]} roughness={0.86} />
      </mesh>
      <mesh position={[-0.72, 2.48, -0.35]} castShadow>
        <sphereGeometry args={[0.92, 14, 12]} />
        <meshStandardMaterial color={palette[2]} roughness={0.86} />
      </mesh>
    </group>
  );
}

function Boulder({ position, scale = 1 }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.42, 0]} rotation={[0.15, 0.5, 0.08]} scale={[1.15, 0.78, 1.0]} castShadow receiveShadow>
        <sphereGeometry args={[0.88, 12, 10]} />
        <meshStandardMaterial color="#878d8e" roughness={0.92} />
      </mesh>
      <mesh position={[0.55, 0.24, 0.35]} scale={[1.1, 0.72, 0.9]} castShadow>
        <sphereGeometry args={[0.48, 10, 8]} />
        <meshStandardMaterial color="#737a7c" roughness={0.92} />
      </mesh>
    </group>
  );
}

function WoodFence({ position, rotation = [0, 0, 0], length = 6 }) {
  const posts = Math.max(2, Math.round(length / 2) + 1);
  return (
    <group position={position} rotation={rotation}>
      {Array.from({ length: posts }, (_, i) => {
        const x = -length / 2 + (i / (posts - 1)) * length;
        return (
          <mesh key={i} position={[x, 0.45, 0]} castShadow>
            <boxGeometry args={[0.14, 0.9, 0.14]} />
            <meshStandardMaterial color="#6b4423" roughness={0.9} />
          </mesh>
        );
      })}
      <mesh position={[0, 0.68, 0]} castShadow>
        <boxGeometry args={[length, 0.1, 0.08]} />
        <meshStandardMaterial color="#7d522d" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.36, 0]} castShadow>
        <boxGeometry args={[length, 0.1, 0.08]} />
        <meshStandardMaterial color="#7d522d" roughness={0.9} />
      </mesh>
    </group>
  );
}

// ---------- Heartstone Plaza Fountain & Benches ----------
function GrandFountain() {
  const jetRef = useRef();
  const rippleRef = useRef();
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (jetRef.current) jetRef.current.scale.y = 0.92 + Math.sin(t * 7) * 0.1;
    if (rippleRef.current) {
      const p = (t * 0.5) % 1;
      const s = 0.6 + p * 0.65;
      rippleRef.current.scale.set(s, s, 1);
      rippleRef.current.material.opacity = (1 - p) * 0.55;
    }
  });
  return (
    <group position={[0, 0, 0]}>
      <mesh position={[0, 0.32, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.65, 1.82, 0.64, 12]} />
        <meshStandardMaterial color="#b4aba0" roughness={0.86} />
      </mesh>
      <mesh position={[0, 0.65, 0]} castShadow>
        <torusGeometry args={[1.62, 0.13, 10, 24]} />
        <meshStandardMaterial color="#cfc6b8" roughness={0.82} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.54, 0]}>
        <circleGeometry args={[1.48, 24]} />
        <meshStandardMaterial color="#38a3a5" emissive="#1d6f72" emissiveIntensity={0.2} roughness={0.18} metalness={0.12} />
      </mesh>
      <mesh ref={rippleRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.56, 0]}>
        <ringGeometry args={[0.45, 0.54, 24]} />
        <meshBasicMaterial color="#e0f7fa" transparent opacity={0.5} />
      </mesh>
      <mesh position={[0, 1.05, 0]} castShadow>
        <cylinderGeometry args={[0.3, 0.44, 1.3, 12]} />
        <meshStandardMaterial color="#cfc6b8" roughness={0.84} />
      </mesh>
      <mesh position={[0, 1.65, 0]} castShadow>
        <cylinderGeometry args={[0.78, 0.35, 0.3, 12]} />
        <meshStandardMaterial color="#b4aba0" roughness={0.84} />
      </mesh>
      <mesh ref={jetRef} position={[0, 2.22, 0]}>
        <cylinderGeometry args={[0.12, 0.07, 1.0, 10]} />
        <meshStandardMaterial color="#cceef2" transparent opacity={0.82} />
      </mesh>
    </group>
  );
}

function LanternPost({ position }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.14, 0]} castShadow><cylinderGeometry args={[0.18, 0.24, 0.28, 8]} /><meshStandardMaterial color="#6b6862" roughness={0.88} /></mesh>
      <mesh position={[0, 1.35, 0]} castShadow><cylinderGeometry args={[0.055, 0.08, 2.4, 8]} /><meshStandardMaterial color="#2b2e33" roughness={0.55} metalness={0.4} /></mesh>
      <mesh position={[0.22, 2.45, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.035, 0.035, 0.46, 6]} /><meshStandardMaterial color="#2b2e33" roughness={0.55} metalness={0.4} /></mesh>
      <mesh position={[0.4, 2.25, 0]}><cylinderGeometry args={[0.12, 0.09, 0.26, 6]} /><meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.4} /></mesh>
      <mesh position={[0.4, 2.43, 0]}><coneGeometry args={[0.17, 0.14, 6]} /><meshStandardMaterial color="#2b2e33" roughness={0.55} metalness={0.4} /></mesh>
      <pointLight position={[0.4, 2.2, 0]} color="#fde047" intensity={2.6} distance={8} />
    </group>
  );
}

// ---------- Hearth & Kettle Tavern (Half-Timbered Medieval Inn) ----------
function ChimneySmoke() {
  const puffs = useRef([]);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    puffs.current.forEach((m, i) => {
      if (!m) return;
      const phase = (t * 0.4 + i * 0.25) % 1;
      m.position.y = 5.4 + phase * 2.8;
      m.position.x = 1.5 + Math.sin(t * 1.2 + i) * 0.3 * phase;
      const s = 0.24 + phase * 0.5;
      m.scale.set(s, s, s);
      m.material.opacity = (1 - phase) * 0.42;
    });
  });
  return (
    <>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} ref={(el) => { puffs.current[i] = el; }} position={[1.5, 5.4, -0.7]}>
          <sphereGeometry args={[0.48, 10, 10]} />
          <meshBasicMaterial color="#f5f3ef" transparent opacity={0.35} />
        </mesh>
      ))}
    </>
  );
}

function HearthTavern() {
  return (
    <group position={[0, 0, -7]}>
      <mesh position={[0, 0.35, 0]} castShadow receiveShadow><boxGeometry args={[4.9, 0.7, 3.9]} /><meshStandardMaterial color="#8c8478" roughness={0.92} /></mesh>
      <mesh position={[0, 1.85, 0]} castShadow receiveShadow><boxGeometry args={[4.6, 2.4, 3.6]} /><meshStandardMaterial color="#f2e8d5" roughness={0.88} /></mesh>
      {[[-2.28, -1.78], [2.28, -1.78], [-2.28, 1.78], [2.28, 1.78]].map(([bx, bz], i) => (
        <mesh key={i} position={[bx, 1.85, bz]} castShadow><boxGeometry args={[0.2, 2.45, 0.2]} /><meshStandardMaterial color="#5c3a21" roughness={0.86} /></mesh>
      ))}
      <mesh position={[0, 2.98, 1.82]}><boxGeometry args={[4.75, 0.18, 0.14]} /><meshStandardMaterial color="#5c3a21" roughness={0.86} /></mesh>
      <mesh position={[0, 1.85, 1.82]}><boxGeometry args={[4.75, 0.14, 0.12]} /><meshStandardMaterial color="#5c3a21" roughness={0.86} /></mesh>
      <mesh position={[0, 4.05, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[4.15, 2.35, 4]} /><meshStandardMaterial color="#a44234" roughness={0.84} /></mesh>
      <mesh position={[1.5, 4.4, -0.7]} castShadow><boxGeometry args={[0.68, 2.0, 0.68]} /><meshStandardMaterial color="#7d7569" roughness={0.92} /></mesh>
      <ChimneySmoke />
      <mesh position={[0, 1.0, 1.82]}><boxGeometry args={[1.0, 1.65, 0.12]} /><meshStandardMaterial color="#633922" roughness={0.82} /></mesh>
      <mesh position={[0, 0.14, 2.15]} receiveShadow><boxGeometry args={[1.45, 0.28, 0.65]} /><meshStandardMaterial color="#a8a095" roughness={0.9} /></mesh>
      <mesh position={[0, 1.98, 2.18]} rotation={[0.28, 0, 0]} castShadow><boxGeometry args={[1.7, 0.14, 0.88]} /><meshStandardMaterial color="#8f4528" roughness={0.84} /></mesh>
      {[-1.4, 1.4].map((wx) => (
        <group key={wx} position={[wx, 1.45, 1.82]}>
          <mesh><boxGeometry args={[0.72, 0.72, 0.08]} /><meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.0} /></mesh>
          <mesh position={[0, 0, 0.05]}><boxGeometry args={[0.76, 0.07, 0.04]} /><meshStandardMaterial color="#5c3a21" /></mesh>
          <mesh position={[0, 0, 0.05]}><boxGeometry args={[0.07, 0.76, 0.04]} /><meshStandardMaterial color="#5c3a21" /></mesh>
        </group>
      ))}
      {/* Climbable barrels beside the tavern */}
      {[[-1.95, 2.15], [-1.42, 2.18]].map(([bx, bz], i) => (
        <mesh key={i} position={[bx, 0.39, bz]} castShadow receiveShadow>
          <cylinderGeometry args={[0.27, 0.25, 0.78, 12]} />
          <meshStandardMaterial color="#78421b" roughness={0.88} />
        </mesh>
      ))}
      <pointLight position={[0, 2.0, 2.5]} color="#fbbf24" intensity={3.0} distance={8} />
    </group>
  );
}

function GusNpc({ onTalk }) {
  const ref = useRef();
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = Math.sin(clock.getElapsedTime() * 2.6) * 0.035;
  });
  return (
    <group ref={ref} position={[2.6, 0, -5.0]} rotation={[0, -0.4, 0]} onClick={(e) => { e.stopPropagation(); onTalk?.(); }}>
      <mesh position={[0, 0.58, 0]} castShadow><cylinderGeometry args={[0.28, 0.36, 0.72, 12]} /><meshStandardMaterial color="#a85520" roughness={0.78} /></mesh>
      <mesh position={[0, 0.52, 0.27]} castShadow><boxGeometry args={[0.38, 0.52, 0.08]} /><meshStandardMaterial color="#f5ebd6" roughness={0.88} /></mesh>
      <mesh position={[0, 1.18, 0]} castShadow><sphereGeometry args={[0.26, 16, 16]} /><meshStandardMaterial color="#f5cfa8" roughness={0.58} /></mesh>
      <mesh position={[0, 1.42, 0]} castShadow><cylinderGeometry args={[0.24, 0.26, 0.26, 12]} /><meshStandardMaterial color="#faf7f0" roughness={0.85} /></mesh>
      <Html zIndexRange={[3, 0]} position={[0, 1.95, 0]} center>
        <div className="world-tag npc-tag" onClick={() => onTalk?.()}>🍺 Gus · Innkeeper</div>
      </Html>
    </group>
  );
}

// ---------- Arcane Dungeon Gate (Mossy Ancient Stone Arch) ----------
function DungeonPortal({ onEnter }) {
  const ring = useRef();
  useFrame(({ clock }) => {
    if (ring.current) ring.current.rotation.z = clock.getElapsedTime() * 1.1;
  });
  return (
    <group position={[7.5, 0, -3.5]} rotation={[0, -0.45, 0]} onClick={(e) => { e.stopPropagation(); onEnter?.(); }}>
      <mesh position={[0, 0.12, 0]} receiveShadow><boxGeometry args={[3.4, 0.24, 1.6]} /><meshStandardMaterial color="#5b5c61" roughness={0.92} /></mesh>
      <mesh position={[-1.2, 1.55, 0]} castShadow><boxGeometry args={[0.56, 2.9, 0.66]} /><meshStandardMaterial color="#52555e" roughness={0.88} /></mesh>
      <mesh position={[1.2, 1.55, 0]} castShadow><boxGeometry args={[0.56, 2.9, 0.66]} /><meshStandardMaterial color="#52555e" roughness={0.88} /></mesh>
      <mesh position={[0, 3.05, 0]} castShadow><boxGeometry args={[3.2, 0.55, 0.78]} /><meshStandardMaterial color="#3f424a" roughness={0.88} /></mesh>
      {[-1.2, 1.2].map((px) => (
        <mesh key={px} position={[px, 1.55, 0.34]}><boxGeometry args={[0.1, 2.0, 0.04]} /><meshBasicMaterial color="#c084fc" /></mesh>
      ))}
      <mesh ref={ring} position={[0, 1.55, 0]}>
        <torusGeometry args={[0.9, 0.11, 10, 28]} />
        <meshStandardMaterial color="#c084fc" emissive="#9333ea" emissiveIntensity={1.4} />
      </mesh>
      <mesh position={[0, 1.55, 0]}>
        <circleGeometry args={[0.86, 24]} />
        <meshBasicMaterial color="#4f46e5" transparent opacity={0.68} side={THREE.DoubleSide} />
      </mesh>
      {[-1.7, 1.7].map((bx) => (
        <group key={bx} position={[bx, 0, 0.65]}>
          <mesh position={[0, 0.45, 0]} castShadow><cylinderGeometry args={[0.24, 0.18, 0.9, 8]} /><meshStandardMaterial color="#5b5c61" /></mesh>
          <mesh position={[0, 0.96, 0]}><sphereGeometry args={[0.18, 8, 8]} /><meshBasicMaterial color="#fb923c" /></mesh>
        </group>
      ))}
      <pointLight position={[0, 1.7, 0.9]} color="#a855f7" intensity={5.5} distance={9} />
      <Html zIndexRange={[3, 0]} position={[0, 3.7, 0]} center>
        <div className="world-tag portal-tag" onClick={() => onEnter?.()}>⚔️ Arcane Dungeon Gate</div>
      </Html>
    </group>
  );
}

// ---------- Sage's Grove (Cohesive Weathered Ancient Stone Circle) ----------
function SageGrove() {
  return (
    <group position={[-6, 0, 2]}>
      <mesh position={[0, 0.07, 0]} receiveShadow>
        <cylinderGeometry args={[2.75, 2.95, 0.14, 24]} />
        <meshStandardMaterial color="#c9c2b2" roughness={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.15, 0]}>
        <ringGeometry args={[2.05, 2.35, 36]} />
        <meshBasicMaterial color="#818cf8" transparent opacity={0.65} />
      </mesh>
      {/* Mossy standing stone arch (matches medieval village architecture) */}
      <group position={[0, 0, -2.4]}>
        <mesh position={[-1.35, 1.25, 0]} castShadow><boxGeometry args={[0.45, 2.5, 0.45]} /><meshStandardMaterial color="#9c9689" roughness={0.92} /></mesh>
        <mesh position={[1.35, 1.25, 0]} castShadow><boxGeometry args={[0.45, 2.5, 0.45]} /><meshStandardMaterial color="#9c9689" roughness={0.92} /></mesh>
        <mesh position={[0, 2.55, 0]} castShadow><boxGeometry args={[3.4, 0.42, 0.52]} /><meshStandardMaterial color="#8a8477" roughness={0.92} /></mesh>
      </group>
      {/* Sage NPC */}
      <mesh position={[0, 0.65, 0]} castShadow><coneGeometry args={[0.44, 1.15, 16]} /><meshStandardMaterial color="#5b52c9" roughness={0.76} /></mesh>
      <mesh position={[0, 1.38, 0]} castShadow><sphereGeometry args={[0.26, 16, 16]} /><meshStandardMaterial color="#e8be8c" roughness={0.6} /></mesh>
      <mesh position={[0, 1.15, 0.18]}><coneGeometry args={[0.15, 0.4, 12]} /><meshStandardMaterial color="#f5f3ef" roughness={0.85} /></mesh>
      <pointLight position={[0, 2.0, 0]} color="#a78bfa" intensity={2.8} distance={7} />
      <Html zIndexRange={[3, 0]} position={[0, 2.1, 0]} center>
        <div className="world-tag sage-tag">🧘 Sage · Meditation Grove</div>
      </Html>
    </group>
  );
}

// ---------- Northern Watchtower & Village Market (NW) ----------
function WatchtowerAndMarket() {
  const flagRef = useRef();
  useFrame(({ clock }) => {
    if (flagRef.current) flagRef.current.rotation.y = Math.sin(clock.getElapsedTime() * 3.0) * 0.2;
  });
  return (
    <group>
      {/* Stone Medieval Watchtower (-16, -14) with climbable timber scaffolding */}
      <group position={[-16, 0, -14]}>
        <mesh position={[0, 3.4, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.95, 2.3, 6.8, 12]} />
          <meshStandardMaterial color="#9e978b" roughness={0.92} />
        </mesh>
        <mesh position={[0, 5.55, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.5, 2.35, 0.24, 12]} />
          <meshStandardMaterial color="#784a26" roughness={0.86} />
        </mesh>
        <mesh position={[0, 8.2, 0]} castShadow>
          <coneGeometry args={[2.5, 2.8, 12]} />
          <meshStandardMaterial color="#3c526b" roughness={0.82} />
        </mesh>
        <mesh position={[0, 10.2, 0]}><cylinderGeometry args={[0.04, 0.04, 1.6, 6]} /><meshStandardMaterial color="#d6d3d1" /></mesh>
        <mesh ref={flagRef} position={[0.6, 10.6, 0]}><boxGeometry args={[1.2, 0.5, 0.05]} /><meshStandardMaterial color="#d97706" /></mesh>
        <mesh position={[0.9, 4.4, 1.75]} rotation={[0, 0.5, 0]}><boxGeometry args={[0.5, 0.75, 0.1]} /><meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.0} /></mesh>
        {/* Climbable timber scaffolding ledges */}
        <mesh position={[0, 1.05, 2.8]} castShadow receiveShadow><boxGeometry args={[2.3, 0.28, 1.75]} /><meshStandardMaterial color="#7d4f2a" roughness={0.88} /></mesh>
        <mesh position={[2.9, 2.5, 0]} castShadow receiveShadow><boxGeometry args={[1.75, 0.28, 2.3]} /><meshStandardMaterial color="#7d4f2a" roughness={0.88} /></mesh>
        <mesh position={[0, 4.0, -2.8]} castShadow receiveShadow><boxGeometry args={[2.3, 0.28, 1.75]} /><meshStandardMaterial color="#7d4f2a" roughness={0.88} /></mesh>
        {/* Golden Lookout Chest on top balcony */}
        <mesh position={[0, 5.9, 1.85]} castShadow>
          <boxGeometry args={[0.65, 0.45, 0.45]} />
          <meshStandardMaterial color="#eab308" emissive="#ca8a04" emissiveIntensity={0.35} metalness={0.4} roughness={0.35} />
        </mesh>
      </group>
      {/* Cohesive Medieval Market Stalls */}
      <MarketStall position={[-10.5, 0, -8.5]} rotation={[0, 0.35, 0]} color="#9e3b33" accent="#f5ebd6" />
      <MarketStall position={[-14.8, 0, -7.2]} rotation={[0, 0.85, 0]} color="#3b6e52" accent="#f5ebd6" />
    </group>
  );
}

function MarketStall({ position, rotation, color, accent }) {
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0.52, 0]} castShadow receiveShadow><boxGeometry args={[2.8, 0.96, 1.6]} /><meshStandardMaterial color="#784a26" roughness={0.88} /></mesh>
      {[[-1.25, -0.68], [1.25, -0.68], [-1.25, 0.68], [1.25, 0.68]].map(([px, pz], i) => (
        <mesh key={i} position={[px, 1.42, pz]} castShadow><cylinderGeometry args={[0.07, 0.07, 2.1, 6]} /><meshStandardMaterial color="#5c3a21" roughness={0.9} /></mesh>
      ))}
      <mesh position={[0, 2.48, 0]} rotation={[0.12, 0, 0]} castShadow><boxGeometry args={[3.1, 0.14, 2.0]} /><meshStandardMaterial color={color} roughness={0.86} /></mesh>
      <mesh position={[0, 2.52, 0]} rotation={[0.12, 0, 0]}><boxGeometry args={[1.0, 0.15, 2.02]} /><meshStandardMaterial color={accent} roughness={0.86} /></mesh>
      <mesh position={[-0.7, 1.14, 0.2]}><sphereGeometry args={[0.17, 8, 8]} /><meshStandardMaterial color="#b91c1c" /></mesh>
      <mesh position={[-0.35, 1.14, 0.1]}><sphereGeometry args={[0.17, 8, 8]} /><meshStandardMaterial color="#65a30d" /></mesh>
      <mesh position={[0.6, 1.16, 0.1]}><cylinderGeometry args={[0.15, 0.15, 0.32, 8]} /><meshStandardMaterial color="#38a3a5" /></mesh>
    </group>
  );
}

// ---------- Blacksmith Forge & Training Yard (East: 18, 4) ----------
function BlacksmithForge() {
  const fireRef = useRef();
  useFrame(({ clock }) => {
    if (fireRef.current) {
      const s = 0.92 + Math.sin(clock.getElapsedTime() * 10) * 0.14;
      fireRef.current.scale.set(s, s * 1.12, s);
    }
  });
  return (
    <group>
      <group position={[18, 0, 4]} rotation={[0, -0.25, 0]}>
        <mesh position={[0, 0.12, 0]} receiveShadow><boxGeometry args={[4.8, 0.24, 3.6]} /><meshStandardMaterial color="#7d776e" roughness={0.92} /></mesh>
        {[[-2.1, -1.5], [2.1, -1.5], [-2.1, 1.5], [2.1, 1.5]].map(([px, pz], i) => (
          <mesh key={i} position={[px, 1.48, pz]} castShadow><boxGeometry args={[0.24, 2.75, 0.24]} /><meshStandardMaterial color="#4e3018" roughness={0.9} /></mesh>
        ))}
        <mesh position={[0, 3.0, 0]} rotation={[0.15, 0, 0]} castShadow><boxGeometry args={[5.2, 0.22, 4.1]} /><meshStandardMaterial color="#4a5568" roughness={0.86} /></mesh>
        <mesh position={[-1.2, 1.1, -0.6]} castShadow><boxGeometry args={[1.5, 2.0, 1.3]} /><meshStandardMaterial color="#6b6862" roughness={0.92} /></mesh>
        <mesh ref={fireRef} position={[-1.2, 0.9, 0.12]}><sphereGeometry args={[0.38, 10, 8]} /><meshStandardMaterial color="#fb923c" emissive="#ea580c" emissiveIntensity={2.0} /></mesh>
        <pointLight position={[-1.2, 1.2, 0.6]} color="#f97316" intensity={4.5} distance={9} />
        <mesh position={[0.9, 0.55, 0.3]} castShadow><boxGeometry args={[0.85, 0.45, 0.48]} /><meshStandardMaterial color="#2d3748" metalness={0.6} roughness={0.45} /></mesh>
      </group>
      {/* Climbable crate step beside Forge */}
      <mesh position={[15.2, 0.5, 3.2]} castShadow receiveShadow><boxGeometry args={[1.5, 1.0, 1.5]} /><meshStandardMaterial color="#7d4f2a" roughness={0.88} /></mesh>
      {/* Training dummies */}
      {[[14.5, 7.5], [16.5, 8.5]].map(([dx, dz], i) => (
        <group key={i} position={[dx, 0, dz]}>
          <mesh position={[0, 0.9, 0]} castShadow><cylinderGeometry args={[0.09, 0.11, 1.8, 8]} /><meshStandardMaterial color="#6b4423" /></mesh>
          <mesh position={[0, 1.25, 0]} castShadow><cylinderGeometry args={[0.26, 0.23, 0.7, 10]} /><meshStandardMaterial color="#d4bc94" /></mesh>
          <mesh position={[0, 1.35, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.06, 0.06, 1.15, 6]} /><meshStandardMaterial color="#6b4423" /></mesh>
          <mesh position={[0, 1.78, 0]} castShadow><sphereGeometry args={[0.21, 10, 10]} /><meshStandardMaterial color="#d4bc94" /></mesh>
        </group>
      ))}
    </group>
  );
}

// ---------- Clearwater Brook (Straight East-West at z=17.5), Stone Arch Bridge & Stepping Stones ----------
function ClearwaterBrook() {
  const waterTex = useMemo(() => makeWaterTexture(), []);
  useFrame((_, dt) => {
    waterTex.offset.x += dt * 0.14;
  });

  return (
    <group>
      {/* Flowing animated brook surface */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, RIVER_Z]} receiveShadow>
        <planeGeometry args={[124, 5.4]} />
        <meshStandardMaterial map={waterTex} color="#3aa6ab" roughness={0.2} metalness={0.12} />
      </mesh>
      {/* Natural sloped stone & pebble embankments along North & South banks */}
      <mesh position={[0, 0.08, 14.75]} receiveShadow>
        <boxGeometry args={[124, 0.18, 0.6]} />
        <meshStandardMaterial color="#9c9382" roughness={0.92} />
      </mesh>
      <mesh position={[0, 0.08, 20.25]} receiveShadow>
        <boxGeometry args={[124, 0.18, 0.6]} />
        <meshStandardMaterial color="#9c9382" roughness={0.92} />
      </mesh>
      {/* Wooden riverside fences framing the brook */}
      <WoodFence position={[-8, 0, 14.3]} length={11} />
      <WoodFence position={[20, 0, 14.3]} length={11} />
      <WoodFence position={[-8, 0, 20.7]} length={11} />
      {/* Crafted Stone & Timber Bridge on the South Road (x=0, z=17.5) */}
      <group position={[0, 0, RIVER_Z]}>
        <mesh position={[0, 0.32, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.6, 0.26, 6.8]} />
          <meshStandardMaterial color="#8a5a32" roughness={0.86} />
        </mesh>
        {[-1.7, 1.7].map((rx) => (
          <group key={rx}>
            <mesh position={[rx, 0.72, 0]} castShadow><boxGeometry args={[0.26, 0.65, 6.8]} /><meshStandardMaterial color="#aba396" roughness={0.9} /></mesh>
            {[-3.1, 0, 3.1].map((pz) => (
              <mesh key={pz} position={[rx, 1.05, pz]} castShadow><boxGeometry args={[0.36, 0.4, 0.36]} /><meshStandardMaterial color="#c4bcb0" roughness={0.88} /></mesh>
            ))}
          </group>
        ))}
      </group>
      {/* Natural flat river stepping stones east of the bridge */}
      {[[6.5, 0.42], [9.5, 0.62], [12.5, 0.42]].map(([px, py], i) => (
        <group key={i} position={[px, 0, RIVER_Z]}>
          <mesh position={[0, py / 2, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.98, 1.15, py, 10]} />
            <meshStandardMaterial color="#8f897d" roughness={0.9} />
          </mesh>
          <mesh position={[0, py + 0.02, 0]} receiveShadow>
            <cylinderGeometry args={[0.9, 0.96, 0.06, 10]} />
            <meshStandardMaterial color="#b5ad9e" roughness={0.88} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// ---------- West Campfire Overlook (HIGH DRY GROUND at -24, -4) & Herbalist Cottage (NE: 18, -14) ----------
function CampfireAndCottage() {
  const flameRef = useRef();
  useFrame(({ clock }) => {
    if (flameRef.current) {
      const s = 0.9 + Math.sin(clock.getElapsedTime() * 11) * 0.15;
      flameRef.current.scale.set(s, s * 1.2, s);
    }
  });
  return (
    <group>
      {/* Campfire Overlook on dry western meadow (-24, -4) */}
      <group position={[-24, 0, -4]}>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => {
          const a = (i / 7) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.65, 0.14, Math.sin(a) * 0.65]}>
              <sphereGeometry args={[0.2, 8, 8]} />
              <meshStandardMaterial color="#7d7970" roughness={0.92} />
            </mesh>
          );
        })}
        <mesh ref={flameRef} position={[0, 0.42, 0]}>
          <coneGeometry args={[0.3, 0.8, 7]} />
          <meshStandardMaterial color="#fb923c" emissive="#ea580c" emissiveIntensity={2.0} />
        </mesh>
        <pointLight position={[0, 0.8, 0]} color="#fb923c" intensity={4.5} distance={10} />
        <mesh position={[1.8, 0.24, 0.5]} rotation={[0, 0.35, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.22, 0.22, 1.8, 8]} />
          <meshStandardMaterial color="#6b4423" roughness={0.9} />
        </mesh>
      </group>
      {/* Linen Adventurer Tent (-27.5, -5.5) */}
      <group position={[-27.5, 0, -5.5]} rotation={[0, 0.5, 0]}>
        <mesh position={[0, 1.1, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[2.0, 2.2, 4]} />
          <meshStandardMaterial color="#c99a5b" roughness={0.9} />
        </mesh>
      </group>
      {/* Herbalist Woodland Cottage (NE: 18, -14) */}
      <group position={[18, 0, -14]} rotation={[0, -0.5, 0]}>
        <mesh position={[0, 1.3, 0]} castShadow receiveShadow><boxGeometry args={[3.8, 2.5, 3.0]} /><meshStandardMaterial color="#efe3c8" roughness={0.88} /></mesh>
        <mesh position={[0, 3.35, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[3.4, 2.1, 4]} /><meshStandardMaterial color="#587042" roughness={0.86} /></mesh>
        <mesh position={[0, 1.15, 1.52]}><boxGeometry args={[0.7, 0.7, 0.08]} /><meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.0} /></mesh>
      </group>
    </group>
  );
}

// ---------- South Meadow Ancient Stone Ruins (Cohesive Medieval Parkour at 14, 27) ----------
function SouthMeadowRuins() {
  return (
    <group position={[14, 0, 27]}>
      <mesh position={[0, 0.12, 0]} receiveShadow>
        <cylinderGeometry args={[4.4, 4.8, 0.24, 12]} />
        <meshStandardMaterial color="#9c9588" roughness={0.92} />
      </mesh>
      {/* Central ancient carved stone column with warm brazier beacon */}
      <mesh position={[0, 1.6, 0]} castShadow><cylinderGeometry args={[0.95, 1.15, 3.2, 10]} /><meshStandardMaterial color="#aba396" roughness={0.9} /></mesh>
      <mesh position={[0, 3.35, 0]}><sphereGeometry args={[0.42, 12, 10]} /><meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={1.4} /></mesh>
      <pointLight position={[0, 3.5, 0]} color="#fde047" intensity={4.0} distance={11} />
      {/* 4 Ascending Mossy Stone Parkour Ledges */}
      {[[-3.4, 1.15, 0], [0, 2.45, -3.4], [3.4, 3.85, 0], [0, 5.1, 3.4]].map(([sx, sy, sz], i) => (
        <group key={i} position={[sx, sy - 0.14, sz]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[i === 3 ? 2.5 : 2.1, 0.28, i === 3 ? 2.5 : 2.1]} />
            <meshStandardMaterial color="#b5ad9e" roughness={0.88} />
          </mesh>
          <mesh position={[0, -sy / 2, 0]} castShadow>
            <cylinderGeometry args={[0.45, 0.55, sy - 0.14, 8]} />
            <meshStandardMaterial color="#8f897d" roughness={0.92} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// ---------- Gentle Fireflies & Soaring Birds ----------
function LivingAmbience() {
  const fireflies = useRef([]);
  const birds = useRef();
  const seeds = useMemo(() => Array.from({ length: 18 }, (_, i) => ({
    x: Math.sin(i * 4.3) * 28,
    z: Math.cos(i * 3.1) * 24 - 2,
    y: 0.9 + (i % 4) * 0.5,
    speed: 0.5 + (i % 4) * 0.2,
    phase: i * 1.7,
  })), []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    fireflies.current.forEach((m, i) => {
      if (!m) return;
      const s = seeds[i];
      m.position.x = s.x + Math.sin(t * s.speed + s.phase) * 1.2;
      m.position.y = s.y + Math.sin(t * 1.6 + s.phase) * 0.35;
      m.position.z = s.z + Math.cos(t * s.speed + s.phase) * 1.2;
    });
    if (birds.current) birds.current.rotation.y = t * 0.18;
  });

  return (
    <group>
      {seeds.map((s, i) => (
        <mesh key={i} ref={(el) => { fireflies.current[i] = el; }} position={[s.x, s.y, s.z]}>
          <sphereGeometry args={[0.065, 6, 6]} />
          <meshBasicMaterial color="#fef08a" />
        </mesh>
      ))}
      <group ref={birds} position={[0, 18, 0]}>
        {[0, 1, 2].map((i) => {
          const a = (i / 3) * Math.PI * 2;
          return (
            <group key={i} position={[Math.cos(a) * 24, (i % 2) * 2, Math.sin(a) * 24]} rotation={[0, -a, 0]}>
              <mesh position={[-0.25, 0, 0]} rotation={[0, 0, 0.22]}><boxGeometry args={[0.5, 0.05, 0.18]} /><meshBasicMaterial color="#f8fafc" /></mesh>
              <mesh position={[0.25, 0, 0]} rotation={[0, 0, -0.22]}><boxGeometry args={[0.5, 0.05, 0.18]} /><meshBasicMaterial color="#f8fafc" /></mesh>
            </group>
          );
        })}
      </group>
    </group>
  );
}

function ClickMarker({ targetRef }) {
  const ref = useRef();
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const ct = targetRef?.current;
    if (!ct) { ref.current.visible = false; return; }
    ref.current.visible = true;
    ref.current.position.set(ct.x, 0.06, ct.z);
    const pulse = 0.85 + Math.sin(clock.getElapsedTime() * 8) * 0.15;
    ref.current.scale.set(pulse, pulse, 1);
  });
  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
      <ringGeometry args={[0.35, 0.55, 24]} />
      <meshBasicMaterial color="#ffd166" transparent opacity={0.9} />
    </mesh>
  );
}

// ---------- Tree & Boulder Placements (100% matched to server/collision.js, zero overlap!) ----------
const TREE_LIST = [
  [-10, -3, 1.05, 'orchard'], [10, -8, 1.15, 'pine'], [-8, 9, 1.0, 'orchard'], [11, 9, 1.1, 'oak'],
  [4, 11, 1.0, 'oak'], [-13, 3, 1.15, 'orchard'], [13, -1, 0.95, 'oak'], [-4, -13, 1.15, 'pine'],
  [-21, 4, 1.25, 'pine'], [-25, -16, 1.35, 'pine'], [-8, -20, 1.25, 'pine'], [7, -19, 1.25, 'oak'],
  [16, -22, 1.3, 'pine'], [26, -8, 1.2, 'oak'], [28, 3, 1.2, 'pine'], [28, 11, 1.25, 'oak'],
  [22, 24, 1.2, 'oak'], [-10, 25, 1.15, 'orchard'], [-26, 8, 1.3, 'pine'], [-32, -10, 1.35, 'pine'],
  [-20, 29, 1.25, 'oak'], [4, 31, 1.25, 'pine'], [31, -18, 1.35, 'pine'], [-28, 25, 1.25, 'pine'],
  [34, 8, 1.3, 'pine'], [-34, 2, 1.3, 'pine'], [11, -29, 1.35, 'pine'], [-15, -29, 1.3, 'pine'],
  [25, 32, 1.25, 'oak'], [-24, -27, 1.35, 'pine'], [35, -12, 1.3, 'pine'], [-34, -18, 1.35, 'pine'],
];

const BOULDER_LIST = [
  [-19, 6, 1.1], [14, -10, 1.0], [-5, -23, 1.35], [24, 10, 1.2],
  [-18, 26, 1.3], [6, 25, 1.05], [27, -4, 1.35], [-21, -21, 1.3],
];

const FLOWER_PATCHES = [
  [-8, 3, '#f472b6'], [-5, -2, '#facc15'], [7, 4, '#fb7185'], [5, 8, '#e879f9'],
  [-3, 9, '#facc15'], [10, 1, '#f472b6'], [8, 24, '#facc15'], [-14, 10, '#facc15'],
];

export function TownWorld({ heroes, myId, myPosRef, onTap, onEnterDungeon, onTalkGus, yawRef, localControl }) {
  const downPos = useRef(null);
  const grassTex = useMemo(() => makeGrassTexture(), []);
  const cobbleTex = useMemo(() => makeCobbleTexture(), []);
  const dirtTex = useMemo(() => makeDirtTexture(), []);

  return (
    <>
      <fog attach="fog" args={['#d9e6ee', 50, 132]} />
      <hemisphereLight args={['#c8e2f8', '#446b3c', 1.1]} />
      <directionalLight
        position={[26, 36, 16]}
        intensity={1.55}
        color="#fff2d6"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-44}
        shadow-camera-right={44}
        shadow-camera-top={44}
        shadow-camera-bottom={-44}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-20, 14, -22]} intensity={0.4} color="#a5c8eb" />

      <SkyAndHorizon />

      <Cloud startX={-45} y={24} z={-36} scale={1.7} speed={0.24} />
      <Cloud startX={14} y={27} z={-26} scale={1.4} speed={0.2} />
      <Cloud startX={46} y={23} z={16} scale={1.5} speed={0.22} />

      {/* Valley meadow ground */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        onPointerDown={(e) => { downPos.current = { x: e.clientX, y: e.clientY }; }}
        onPointerUp={(e) => {
          if (!downPos.current) return;
          if (Math.hypot(e.clientX - downPos.current.x, e.clientY - downPos.current.y) < 6) onTap?.(e.point);
          downPos.current = null;
        }}
      >
        <circleGeometry args={[120, 64]} />
        <meshStandardMaterial map={grassTex} roughness={0.95} />
      </mesh>

      {/* Heartstone Cobblestone Plaza & Connected Village Lanes */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} receiveShadow>
        <circleGeometry args={[6.8, 32]} />
        <meshStandardMaterial map={cobbleTex} roughness={0.88} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.018, 0]}>
        <ringGeometry args={[6.6, 7.05, 32]} />
        <meshStandardMaterial color="#a69c8e" roughness={0.9} />
      </mesh>
      {/* North cobbled lane to Tavern */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, -5.0]} receiveShadow>
        <planeGeometry args={[2.6, 5.2]} />
        <meshStandardMaterial map={cobbleTex} roughness={0.9} />
      </mesh>
      {/* East lane to Portal & Blacksmith */}
      <mesh rotation={[-Math.PI / 2, 0, -0.22]} position={[10, 0.011, 1.8]} receiveShadow>
        <planeGeometry args={[15, 2.2]} />
        <meshStandardMaterial map={dirtTex} roughness={0.94} />
      </mesh>
      {/* South lane to Stone Bridge & South Meadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.011, 10.6]} receiveShadow>
        <planeGeometry args={[2.6, 8.8]} />
        <meshStandardMaterial map={dirtTex} roughness={0.94} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.011, 24.5]} receiveShadow>
        <planeGeometry args={[2.6, 8.5]} />
        <meshStandardMaterial map={dirtTex} roughness={0.94} />
      </mesh>
      {/* NW lane to Market & Watchtower */}
      <mesh rotation={[-Math.PI / 2, 0, 0.72]} position={[-8.2, 0.011, -6.8]} receiveShadow>
        <planeGeometry args={[13.5, 2.1]} />
        <meshStandardMaterial map={dirtTex} roughness={0.94} />
      </mesh>
      {/* West lane to Campfire Overlook */}
      <mesh rotation={[-Math.PI / 2, 0, 0.16]} position={[-14.5, 0.011, -1.8]} receiveShadow>
        <planeGeometry args={[17, 1.9]} />
        <meshStandardMaterial map={dirtTex} roughness={0.94} />
      </mesh>

      {/* Village Landmarks */}
      <GrandFountain />
      {[[-4.5, 3.2], [4.5, 3.2], [-4.5, -3.2], [4.5, -3.2]].map(([lx, lz], i) => (
        <LanternPost key={i} position={[lx, 0, lz]} />
      ))}
      <HearthTavern />
      <GusNpc onTalk={onTalkGus} />
      <DungeonPortal onEnter={onEnterDungeon} />
      <SageGrove />
      <WatchtowerAndMarket />
      <BlacksmithForge />
      <ClearwaterBrook />
      <CampfireAndCottage />
      <SouthMeadowRuins />

      {/* Trees, Boulders & Wildflowers */}
      {TREE_LIST.map(([x, z, s, kind]) => (
        <StorybookTree key={`${x},${z}`} position={[x, 0, z]} scale={s} kind={kind} />
      ))}
      {BOULDER_LIST.map(([x, z, s], i) => (
        <Boulder key={i} position={[x, 0, z]} scale={s} />
      ))}
      {FLOWER_PATCHES.map(([fx, fz, fc], i) => (
        <group key={i} position={[fx, 0, fz]}>
          <mesh position={[0, 0.09, 0]}><sphereGeometry args={[0.13, 8, 8]} /><meshBasicMaterial color={fc} /></mesh>
          <mesh position={[0.25, 0.08, 0.18]}><sphereGeometry args={[0.11, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[-0.2, 0.08, 0.22]}><sphereGeometry args={[0.12, 8, 8]} /><meshBasicMaterial color={fc} /></mesh>
        </group>
      ))}

      <LivingAmbience />
      <ClickMarker targetRef={localControl?.clickTargetRef} />

      {Object.entries(heroes).map(([id, h]) => (
        <Hero key={id} hero={h} me={id === myId} myPosRef={myPosRef} localControl={id === myId ? localControl : null} />
      ))}

      <CameraRig posRef={myPosRef} active={Boolean(myId && heroes[myId])} yawRef={yawRef} />
    </>
  );
}

export {
  Boulder,
  CameraRig,
  Cloud,
  LanternPost,
  SkyAndHorizon as SkyAndVista,
  StorybookTree as StylizedTree,
  makeCobbleTexture,
  makeDirtTexture,
  makeGrassTexture,
};
