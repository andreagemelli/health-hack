import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import { Hero } from './Hero.jsx';
import { BeerStein, FlowerLotus, Sword } from '@phosphor-icons/react';

// ---------- Procedural Canvas Textures (Zero external assets, painterly MMORPG feel) ----------
export function makeGrassTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5c9e47';
  ctx.fillRect(0, 0, 512, 512);

  // Soft sunlit meadow patches
  for (let i = 0; i < 90; i++) {
    const x = (Math.sin(i * 12.9898) * 0.5 + 0.5) * 512;
    const y = (Math.cos(i * 78.233) * 0.5 + 0.5) * 512;
    const r = 24 + (i % 5) * 14;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    grad.addColorStop(0, i % 2 === 0 ? 'rgba(130, 198, 88, 0.34)' : 'rgba(65, 128, 52, 0.28)');
    grad.addColorStop(1, 'rgba(92, 158, 71, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Crisp painterly grass blades
  for (let i = 0; i < 900; i++) {
    const x = ((i * 73) % 512);
    const y = ((i * 197) % 512);
    ctx.strokeStyle = i % 3 === 0 ? '#7ec35c' : i % 3 === 1 ? '#4a8538' : '#96d46b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + ((i % 5) - 2) * 1.4, y - 5 - (i % 4));
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeCobbleTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8b8170';
  ctx.fillRect(0, 0, 256, 256);

  const tones = ['#c8bca6', '#bfb19a', '#d3c8b4', '#b0a28b', '#c3b9a8'];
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

export function makeDirtTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b99c6e';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 320; i++) {
    const x = (i * 53) % 256;
    const y = (i * 101) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(155, 124, 80, 0.45)' : 'rgba(214, 189, 145, 0.45)';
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

function makeSkyTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#1e4e8c');
  g.addColorStop(0.26, '#3b82c4');
  g.addColorStop(0.45, '#8ecae6');
  g.addColorStop(0.54, '#f8e6c8');
  g.addColorStop(0.62, '#d4e9d7');
  g.addColorStop(1.0, '#4a7c45');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------- Camera Rig (Cinematic Idle Orbit on Login -> Smooth Follow In-Game) ----------
export function CameraRig({ posRef, active, yawRef }) {
  const ctrlRef = useRef();
  const prev = useRef(null);

  useFrame(({ camera, clock }) => {
    const ctrl = ctrlRef.current;
    if (!ctrl) return;
    if (!active || !posRef?.current) {
      // Sweeping scenic MMORPG panorama while on the login screen
      const t = clock.getElapsedTime() * 0.14;
      camera.position.set(Math.sin(t) * 26, 13.5 + Math.sin(t * 1.4) * 1.5, Math.cos(t) * 26);
      ctrl.target.set(0, 2.2, -2);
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
      maxDistance={32}
    />
  );
}

// ---------- Sky, Sun, Clouds, Mountains & Floating Isles ----------
export function SkyAndVista({ tint = '#ffffff' } = {}) {
  const skyTex = useMemo(() => makeSkyTexture(), []);
  const mountains = useMemo(() => {
    const list = [];
    const count = 30;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const dist = 84 + (i % 3) * 16;
      const h = 24 + ((i * 19) % 28);
      const r = 16 + ((i * 11) % 14);
      list.push({
        x: Math.cos(a) * dist,
        z: Math.sin(a) * dist,
        h,
        r,
        rot: i * 1.1,
        snow: h > 34,
        color: i % 3 === 0 ? '#5c7285' : i % 3 === 1 ? '#4e6378' : '#657a88',
      });
    }
    return list;
  }, []);

  const foothills = useMemo(() => {
    const list = [];
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + 0.14;
      const dist = 66 + (i % 2) * 8;
      list.push({
        x: Math.cos(a) * dist,
        z: Math.sin(a) * dist,
        rx: 14 + (i % 4) * 4,
        ry: 5 + (i % 3) * 3.5,
        rz: 12 + (i % 3) * 4,
        color: i % 2 === 0 ? '#4f8c42' : '#437c3b',
      });
    }
    return list;
  }, []);

  return (
    <group>
      {/* Sky dome */}
      <mesh>
        <sphereGeometry args={[185, 24, 16]} />
        <meshBasicMaterial map={skyTex} color={tint} side={THREE.BackSide} fog={false} />
      </mesh>

      {/* Sun disc + warm halo */}
      <group position={[65, 62, -90]}>
        <mesh>
          <sphereGeometry args={[7.5, 16, 16]} />
          <meshBasicMaterial color="#fff7cc" fog={false} />
        </mesh>
        <mesh>
          <sphereGeometry args={[12.5, 16, 16]} />
          <meshBasicMaterial color="#fde68a" transparent opacity={0.28} fog={false} />
        </mesh>
      </group>

      {/* Distant panoramic mountain peaks */}
      {mountains.map((m, i) => (
        <group key={i} position={[m.x, -2, m.z]} rotation={[0, m.rot, 0]}>
          <mesh position={[0, m.h / 2, 0]}>
            <coneGeometry args={[m.r, m.h, 6]} />
            <meshStandardMaterial color={m.color} roughness={0.95} flatShading />
          </mesh>
          {m.snow && (
            <mesh position={[0, m.h * 0.84, 0]}>
              <coneGeometry args={[m.r * 0.34, m.h * 0.34, 6]} />
              <meshStandardMaterial color="#f1f5f9" roughness={0.85} flatShading />
            </mesh>
          )}
        </group>
      ))}

      {/* Rolling green valley foothills */}
      {foothills.map((h, i) => (
        <mesh key={i} position={[h.x, -1, h.z]} scale={[h.rx, h.ry, h.rz]}>
          <sphereGeometry args={[1, 12, 8]} />
          <meshStandardMaterial color={h.color} roughness={0.95} flatShading />
        </mesh>
      ))}

      {/* Distant floating sky-islands for MMORPG wonder */}
      <FloatingIsle position={[-58, 34, -52]} scale={1.3} />
      <FloatingIsle position={[64, 38, -42]} scale={1.0} />
    </group>
  );
}

function FloatingIsle({ position, scale = 1 }) {
  const ref = useRef();
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = position[1] + Math.sin(clock.getElapsedTime() * 0.7 + position[0]) * 1.1;
  });
  return (
    <group ref={ref} position={position} scale={scale}>
      <mesh position={[0, -2.5, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[5.5, 6.5, 7]} />
        <meshStandardMaterial color="#64748b" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0, 0.8, 0]}>
        <cylinderGeometry args={[5.8, 5.2, 1.1, 7]} />
        <meshStandardMaterial color="#5ea44b" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0, 3.2, 0]}>
        <octahedronGeometry args={[1.1, 0]} />
        <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={1.2} />
      </mesh>
    </group>
  );
}

export function Cloud({ startX, y, z, scale = 1, speed = 0.35 }) {
  const ref = useRef();
  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.position.x = ((startX + clock.getElapsedTime() * speed + 75) % 150) - 75;
  });
  return (
    <group ref={ref} position={[startX, y, z]} scale={scale}>
      <mesh><sphereGeometry args={[2.4, 12, 10]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.82} /></mesh>
      <mesh position={[2.2, -0.3, 0.3]}><sphereGeometry args={[1.8, 12, 10]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.82} /></mesh>
      <mesh position={[-2.0, -0.4, -0.2]}><sphereGeometry args={[1.7, 12, 10]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.82} /></mesh>
      <mesh position={[0.6, 0.8, -0.3]}><sphereGeometry args={[1.5, 10, 8]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.85} /></mesh>
    </group>
  );
}

// ---------- Stylized Nature: Conifers, Broad-Leaf Oaks, Cherry Blossoms, Boulders ----------
export function StylizedTree({ position, scale = 1, kind = 'pine' }) {
  if (kind === 'oak') {
    return (
      <group position={position} scale={scale}>
        <mesh position={[0, 1.1, 0]} castShadow>
          <cylinderGeometry args={[0.22, 0.36, 2.2, 8]} />
          <meshStandardMaterial color="#734b32" roughness={0.92} />
        </mesh>
        <mesh position={[0, 2.8, 0]} castShadow>
          <dodecahedronGeometry args={[1.45, 1]} />
          <meshStandardMaterial color="#488f3e" roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0.9, 2.45, 0.5]} castShadow>
          <dodecahedronGeometry args={[0.95, 1]} />
          <meshStandardMaterial color="#5ea84c" roughness={0.85} flatShading />
        </mesh>
        <mesh position={[-0.8, 2.55, -0.4]} castShadow>
          <dodecahedronGeometry args={[1.05, 1]} />
          <meshStandardMaterial color="#3c7d36" roughness={0.85} flatShading />
        </mesh>
      </group>
    );
  }
  if (kind === 'blossom') {
    return (
      <group position={position} scale={scale}>
        <mesh position={[0, 1.15, 0]} castShadow>
          <cylinderGeometry args={[0.18, 0.3, 2.3, 8]} />
          <meshStandardMaterial color="#5c3d2e" roughness={0.9} />
        </mesh>
        <mesh position={[0, 2.75, 0]} castShadow>
          <dodecahedronGeometry args={[1.35, 1]} />
          <meshStandardMaterial color="#f9a8d4" roughness={0.8} flatShading />
        </mesh>
        <mesh position={[0.85, 2.35, 0.35]} castShadow>
          <dodecahedronGeometry args={[0.88, 1]} />
          <meshStandardMaterial color="#fbcfe8" roughness={0.8} flatShading />
        </mesh>
        <mesh position={[-0.75, 2.5, -0.35]} castShadow>
          <dodecahedronGeometry args={[0.92, 1]} />
          <meshStandardMaterial color="#f472b6" roughness={0.8} flatShading />
        </mesh>
      </group>
    );
  }
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.75, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.32, 1.5, 7]} />
        <meshStandardMaterial color="#6e4730" roughness={0.92} />
      </mesh>
      <mesh position={[0, 1.9, 0]} castShadow>
        <coneGeometry args={[1.45, 2.0, 7]} />
        <meshStandardMaterial color="#2f6f44" roughness={0.88} flatShading />
      </mesh>
      <mesh position={[0, 3.0, 0]} castShadow>
        <coneGeometry args={[1.1, 1.8, 7]} />
        <meshStandardMaterial color="#3c8551" roughness={0.88} flatShading />
      </mesh>
      <mesh position={[0, 3.95, 0]} castShadow>
        <coneGeometry args={[0.72, 1.4, 7]} />
        <meshStandardMaterial color="#4ea061" roughness={0.88} flatShading />
      </mesh>
    </group>
  );
}

export function Boulder({ position, scale = 1 }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.45, 0]} rotation={[0.2, 0.6, 0.1]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.9, 0]} />
        <meshStandardMaterial color="#7b8691" roughness={0.92} flatShading />
      </mesh>
      <mesh position={[0.55, 0.25, 0.35]} rotation={[0.4, 1.2, 0]} castShadow>
        <dodecahedronGeometry args={[0.5, 0]} />
        <meshStandardMaterial color="#64748b" roughness={0.92} flatShading />
      </mesh>
    </group>
  );
}

// ---------- Heartstone Plaza Fountain (Animated Water Jet & Ripples) ----------
function GrandFountain() {
  const jetRef = useRef();
  const rippleRef = useRef();
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (jetRef.current) {
      jetRef.current.scale.y = 0.92 + Math.sin(t * 7) * 0.1;
    }
    if (rippleRef.current) {
      const s = 0.6 + ((t * 0.55) % 1) * 0.65;
      rippleRef.current.scale.set(s, s, 1);
      rippleRef.current.material.opacity = (1 - ((t * 0.55) % 1)) * 0.65;
    }
  });
  return (
    <group position={[0, 0, 0]}>
      {/* Outer octagonal stone basin */}
      <mesh position={[0, 0.32, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.65, 1.8, 0.64, 8]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.85} flatShading />
      </mesh>
      <mesh position={[0, 0.66, 0]} castShadow>
        <torusGeometry args={[1.62, 0.14, 8, 8]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.8} flatShading />
      </mesh>
      {/* Sparkling water surface */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.54, 0]}>
        <circleGeometry args={[1.48, 24]} />
        <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.25} roughness={0.18} metalness={0.15} />
      </mesh>
      <mesh ref={rippleRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.56, 0]}>
        <ringGeometry args={[0.45, 0.55, 24]} />
        <meshBasicMaterial color="#e0f2fe" transparent opacity={0.5} />
      </mesh>
      {/* Center carved pedestal & upper tier */}
      <mesh position={[0, 1.05, 0]} castShadow>
        <cylinderGeometry args={[0.32, 0.45, 1.3, 8]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.82} />
      </mesh>
      <mesh position={[0, 1.65, 0]} castShadow>
        <cylinderGeometry args={[0.78, 0.36, 0.32, 8]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.82} />
      </mesh>
      {/* Animated fountain spray */}
      <mesh ref={jetRef} position={[0, 2.25, 0]}>
        <cylinderGeometry args={[0.14, 0.08, 1.05, 10]} />
        <meshStandardMaterial color="#bae6fd" transparent opacity={0.85} emissive="#7dd3fc" emissiveIntensity={0.4} />
      </mesh>
      <mesh position={[0, 2.75, 0]}>
        <sphereGeometry args={[0.24, 10, 10]} />
        <meshBasicMaterial color="#e0f2fe" transparent opacity={0.85} />
      </mesh>
    </group>
  );
}

// ---------- Medieval Wrought-Iron Lantern Post ----------
export function LanternPost({ position }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.14, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.24, 0.28, 6]} />
        <meshStandardMaterial color="#475569" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.35, 0]} castShadow>
        <cylinderGeometry args={[0.055, 0.085, 2.4, 8]} />
        <meshStandardMaterial color="#1e293b" roughness={0.6} metalness={0.4} />
      </mesh>
      <mesh position={[0.22, 2.45, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.035, 0.035, 0.48, 6]} />
        <meshStandardMaterial color="#1e293b" roughness={0.6} metalness={0.4} />
      </mesh>
      <mesh position={[0.4, 2.25, 0]}>
        <cylinderGeometry args={[0.13, 0.1, 0.28, 6]} />
        <meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={1.6} />
      </mesh>
      <mesh position={[0.4, 2.44, 0]}>
        <coneGeometry args={[0.18, 0.14, 6]} />
        <meshStandardMaterial color="#1e293b" roughness={0.6} metalness={0.4} />
      </mesh>
      <pointLight position={[0.4, 2.2, 0]} color="#fde047" intensity={3.2} distance={8} />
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
      const phase = (t * 0.45 + i * 0.25) % 1;
      m.position.y = 5.4 + phase * 3.0;
      m.position.x = 1.5 + Math.sin(t * 1.4 + i) * 0.35 * phase;
      const s = 0.25 + phase * 0.55;
      m.scale.set(s, s, s);
      m.material.opacity = (1 - phase) * 0.5;
    });
  });
  return (
    <>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} ref={(el) => { puffs.current[i] = el; }} position={[1.5, 5.4, -0.7]}>
          <sphereGeometry args={[0.5, 10, 10]} />
          <meshBasicMaterial color="#f1f5f9" transparent opacity={0.4} />
        </mesh>
      ))}
    </>
  );
}

function HearthTavern() {
  return (
    <group position={[0, 0, -7]}>
      {/* Stone foundation */}
      <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.9, 0.7, 3.9]} />
        <meshStandardMaterial color="#64748b" roughness={0.9} />
      </mesh>
      {/* Main half-timbered plaster walls */}
      <mesh position={[0, 1.85, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.6, 2.4, 3.6]} />
        <meshStandardMaterial color="#f5ebd6" roughness={0.86} />
      </mesh>
      {/* Dark oak timber corner beams & cross framing */}
      {[[-2.28, -1.78], [2.28, -1.78], [-2.28, 1.78], [2.28, 1.78]].map(([bx, bz], i) => (
        <mesh key={i} position={[bx, 1.85, bz]} castShadow>
          <boxGeometry args={[0.2, 2.45, 0.2]} />
          <meshStandardMaterial color="#5c3a21" roughness={0.85} />
        </mesh>
      ))}
      <mesh position={[0, 2.98, 1.82]}>
        <boxGeometry args={[4.75, 0.18, 0.14]} />
        <meshStandardMaterial color="#5c3a21" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.85, 1.82]}>
        <boxGeometry args={[4.75, 0.14, 0.12]} />
        <meshStandardMaterial color="#5c3a21" roughness={0.85} />
      </mesh>
      {/* Steep medieval gabled roof */}
      <mesh position={[0, 4.05, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[4.15, 2.35, 4]} />
        <meshStandardMaterial color="#9e3b33" roughness={0.82} flatShading />
      </mesh>
      {/* Stone chimney + smoke */}
      <mesh position={[1.5, 4.4, -0.7]} castShadow>
        <boxGeometry args={[0.68, 2.0, 0.68]} />
        <meshStandardMaterial color="#64748b" roughness={0.9} />
      </mesh>
      <ChimneySmoke />
      {/* Arched oak door + stone steps + awning */}
      <mesh position={[0, 1.0, 1.82]}>
        <boxGeometry args={[1.0, 1.65, 0.12]} />
        <meshStandardMaterial color="#6b3e26" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.14, 2.15]} receiveShadow>
        <boxGeometry args={[1.4, 0.28, 0.65]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.9} />
      </mesh>
      <mesh position={[0, 2.0, 2.18]} rotation={[0.35, 0, 0]} castShadow>
        <boxGeometry args={[1.6, 0.12, 0.78]} />
        <meshStandardMaterial color="#b45309" roughness={0.8} />
      </mesh>
      {/* Warm glowing windows */}
      {[-1.4, 1.4].map((wx) => (
        <group key={wx} position={[wx, 1.45, 1.82]}>
          <mesh>
            <boxGeometry args={[0.72, 0.72, 0.08]} />
            <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.1} />
          </mesh>
          <mesh position={[0, 0, 0.05]}>
            <boxGeometry args={[0.76, 0.07, 0.04]} />
            <meshStandardMaterial color="#5c3a21" />
          </mesh>
          <mesh position={[0, 0, 0.05]}>
            <boxGeometry args={[0.07, 0.76, 0.04]} />
            <meshStandardMaterial color="#5c3a21" />
          </mesh>
        </group>
      ))}
      {/* Barrels beside the tavern */}
      {[[-1.9, 2.15], [-1.35, 2.2]].map(([bx, bz], i) => (
        <mesh key={i} position={[bx, 0.35, bz]} castShadow>
          <cylinderGeometry args={[0.25, 0.23, 0.68, 10]} />
          <meshStandardMaterial color="#78350f" roughness={0.88} />
        </mesh>
      ))}
      <pointLight position={[0, 2.0, 2.5]} color="#fbbf24" intensity={3.5} distance={8} />
    </group>
  );
}

// ---------- Gus the Innkeeper NPC ----------
function GusNpc({ onTalk }) {
  const ref = useRef();
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = Math.sin(clock.getElapsedTime() * 2.8) * 0.04;
  });
  return (
    <group
      ref={ref}
      position={[2.6, 0, -5.0]}
      rotation={[0, -0.4, 0]}
      onClick={(e) => { e.stopPropagation(); onTalk?.(); }}
    >
      <mesh position={[0, 0.58, 0]} castShadow><cylinderGeometry args={[0.28, 0.36, 0.72, 12]} /><meshStandardMaterial color="#b45309" roughness={0.75} /></mesh>
      <mesh position={[0, 0.52, 0.27]} castShadow><boxGeometry args={[0.38, 0.52, 0.08]} /><meshStandardMaterial color="#fef3c7" roughness={0.85} /></mesh>
      <mesh position={[0, 1.18, 0]} castShadow><sphereGeometry args={[0.26, 16, 16]} /><meshStandardMaterial color="#ffe0c7" roughness={0.55} /></mesh>
      <mesh position={[0, 1.42, 0]} castShadow><cylinderGeometry args={[0.24, 0.26, 0.28, 12]} /><meshStandardMaterial color="#ffffff" roughness={0.85} /></mesh>
      <Html zIndexRange={[3, 0]} position={[0, 1.95, 0]} center>
        <div className="world-tag npc-tag" onClick={() => onTalk?.()}><BeerStein size={13} weight="fill" /> Gus · Innkeeper</div>
      </Html>
    </group>
  );
}

// ---------- Arcane Dungeon Portal (Runic Arch + Orbiting Shards + Braziers) ----------
function DungeonPortal({ onEnter }) {
  const ring = useRef();
  const shards = useRef();
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (ring.current) ring.current.rotation.z = t * 1.3;
    if (shards.current) shards.current.rotation.z = -t * 0.7;
  });
  return (
    <group position={[7.5, 0, -3.5]} rotation={[0, -0.45, 0]} onClick={(e) => { e.stopPropagation(); onEnter?.(); }}>
      {/* Stepped stone dais */}
      <mesh position={[0, 0.12, 0]} receiveShadow>
        <boxGeometry args={[3.4, 0.24, 1.6]} />
        <meshStandardMaterial color="#334155" roughness={0.9} />
      </mesh>
      {/* Obsidian rune pillars */}
      <mesh position={[-1.2, 1.55, 0]} castShadow><boxGeometry args={[0.55, 2.9, 0.65]} /><meshStandardMaterial color="#334155" roughness={0.82} /></mesh>
      <mesh position={[1.2, 1.55, 0]} castShadow><boxGeometry args={[0.55, 2.9, 0.65]} /><meshStandardMaterial color="#334155" roughness={0.82} /></mesh>
      <mesh position={[0, 3.05, 0]} castShadow><boxGeometry args={[3.2, 0.55, 0.78]} /><meshStandardMaterial color="#1e293b" roughness={0.82} /></mesh>
      {/* Glowing rune strips */}
      {[-1.2, 1.2].map((px) => (
        <mesh key={px} position={[px, 1.55, 0.34]}>
          <boxGeometry args={[0.12, 2.1, 0.04]} />
          <meshBasicMaterial color="#c084fc" />
        </mesh>
      ))}
      {/* Swirling arcane vortex */}
      <mesh ref={ring} position={[0, 1.55, 0]}>
        <torusGeometry args={[0.92, 0.13, 10, 28]} />
        <meshStandardMaterial color="#c084fc" emissive="#9333ea" emissiveIntensity={1.6} />
      </mesh>
      <mesh position={[0, 1.55, 0]}>
        <circleGeometry args={[0.88, 24]} />
        <meshBasicMaterial color="#4f46e5" transparent opacity={0.72} side={THREE.DoubleSide} />
      </mesh>
      {/* Orbiting arcane shards */}
      <group ref={shards} position={[0, 1.55, 0.15]}>
        {[0, 1, 2, 3].map((i) => {
          const a = (i / 4) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 1.12, Math.sin(a) * 1.12, 0]}>
              <octahedronGeometry args={[0.14, 0]} />
              <meshStandardMaterial color="#38bdf8" emissive="#818cf8" emissiveIntensity={1.5} />
            </mesh>
          );
        })}
      </group>
      {/* Twin glowing braziers */}
      {[-1.75, 1.75].map((bx) => (
        <group key={bx} position={[bx, 0, 0.65]}>
          <mesh position={[0, 0.45, 0]} castShadow><cylinderGeometry args={[0.25, 0.18, 0.9, 6]} /><meshStandardMaterial color="#475569" /></mesh>
          <mesh position={[0, 0.98, 0]}><dodecahedronGeometry args={[0.2, 0]} /><meshBasicMaterial color="#f97316" /></mesh>
        </group>
      ))}
      <pointLight position={[0, 1.7, 0.9]} color="#a855f7" intensity={7} distance={10} />
      <Html zIndexRange={[3, 0]} position={[0, 3.75, 0]} center>
        <div className="world-tag portal-tag" onClick={() => onEnter?.()}><Sword size={13} weight="fill" /> Arcane Dungeon Gate</div>
      </Html>
    </group>
  );
}

// ---------- Sage's Whispering Sanctuary ----------
function SageSanctuary() {
  const crystalRef = useRef();
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (crystalRef.current) {
      crystalRef.current.rotation.y = t * 0.9;
      crystalRef.current.position.y = 2.45 + Math.sin(t * 2) * 0.15;
    }
  });
  return (
    <group position={[-6, 0, 2]}>
      {/* Raised zen stone platform */}
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <cylinderGeometry args={[2.8, 3.0, 0.16, 24]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.88} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.17, 0]}>
        <ringGeometry args={[2.1, 2.45, 36]} />
        <meshBasicMaterial color="#818cf8" transparent opacity={0.75} />
      </mesh>
      {/* Wooden torii sanctuary gate behind Sage */}
      <group position={[0, 0, -2.55]}>
        <mesh position={[-1.4, 1.4, 0]} castShadow><cylinderGeometry args={[0.12, 0.14, 2.8, 8]} /><meshStandardMaterial color="#991b1b" roughness={0.75} /></mesh>
        <mesh position={[1.4, 1.4, 0]} castShadow><cylinderGeometry args={[0.12, 0.14, 2.8, 8]} /><meshStandardMaterial color="#991b1b" roughness={0.75} /></mesh>
        <mesh position={[0, 2.75, 0]} castShadow><boxGeometry args={[3.5, 0.22, 0.28]} /><meshStandardMaterial color="#7f1d1d" roughness={0.75} /></mesh>
        <mesh position={[0, 2.25, 0]} castShadow><boxGeometry args={[2.9, 0.14, 0.16]} /><meshStandardMaterial color="#991b1b" roughness={0.75} /></mesh>
      </group>
      {/* Floating mana crystal */}
      <mesh ref={crystalRef} position={[0, 2.45, 0]}>
        <octahedronGeometry args={[0.26, 0]} />
        <meshStandardMaterial color="#c4b5fd" emissive="#8b5cf6" emissiveIntensity={1.6} />
      </mesh>
      {/* Sage NPC */}
      <mesh position={[0, 0.65, 0]} castShadow><coneGeometry args={[0.45, 1.15, 16]} /><meshStandardMaterial color="#5b52d6" roughness={0.7} /></mesh>
      <mesh position={[0, 1.38, 0]} castShadow><sphereGeometry args={[0.26, 16, 16]} /><meshStandardMaterial color="#f1c27d" roughness={0.6} /></mesh>
      <mesh position={[0, 1.15, 0.18]}><coneGeometry args={[0.16, 0.42, 12]} /><meshStandardMaterial color="#f8fafc" roughness={0.8} /></mesh>
      <pointLight position={[0, 2.2, 0]} color="#a78bfa" intensity={3.5} distance={7} />
      <Html zIndexRange={[3, 0]} position={[0, 2.15, 0]} center>
        <div className="world-tag sage-tag"><FlowerLotus size={13} weight="fill" /> Sage · Meditation Sanctuary</div>
      </Html>
    </group>
  );
}

// ---------- Sunspire Watchtower & Market Square (NW) ----------
function WatchtowerAndMarket() {
  const flagRef = useRef();
  useFrame(({ clock }) => {
    if (flagRef.current) flagRef.current.rotation.y = Math.sin(clock.getElapsedTime() * 3.5) * 0.22;
  });
  return (
    <group>
      {/* Stone Medieval Watchtower */}
      <group position={[-16, 0, -15]}>
        <mesh position={[0, 3.6, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.95, 2.35, 7.2, 10]} />
          <meshStandardMaterial color="#8c96a4" roughness={0.9} flatShading />
        </mesh>
        <mesh position={[0, 7.35, 0]} castShadow>
          <cylinderGeometry args={[2.35, 2.1, 0.9, 10]} />
          <meshStandardMaterial color="#64748b" roughness={0.88} flatShading />
        </mesh>
        <mesh position={[0, 9.2, 0]} castShadow>
          <coneGeometry args={[2.65, 3.0, 10]} />
          <meshStandardMaterial color="#2c4a7c" roughness={0.78} flatShading />
        </mesh>
        {/* Flagpole + fluttering pennant */}
        <mesh position={[0, 11.4, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 1.8, 6]} />
          <meshStandardMaterial color="#cbd5e1" />
        </mesh>
        <mesh ref={flagRef} position={[0.65, 11.8, 0]}>
          <boxGeometry args={[1.3, 0.55, 0.05]} />
          <meshStandardMaterial color="#eab308" emissive="#ca8a04" emissiveIntensity={0.25} />
        </mesh>
        {/* Glowing arched window */}
        <mesh position={[0.9, 5.4, 1.75]} rotation={[0, 0.5, 0]}>
          <boxGeometry args={[0.55, 0.85, 0.1]} />
          <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.2} />
        </mesh>
        {/* Climbable Spiral Stone Parkour Ledges & Lookout Balcony */}
        <mesh position={[0, 1.1, 2.8]} castShadow receiveShadow>
          <boxGeometry args={[2.2, 0.3, 1.7]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
        </mesh>
        <mesh position={[2.9, 2.6, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.7, 0.3, 2.2]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
        </mesh>
        <mesh position={[0, 4.2, -2.8]} castShadow receiveShadow>
          <boxGeometry args={[2.2, 0.3, 1.7]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
        </mesh>
        <mesh position={[0, 5.75, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.55, 2.4, 0.25, 10]} />
          <meshStandardMaterial color="#92400e" roughness={0.85} />
        </mesh>
        {/* Golden Vista Chest on Watchtower Balcony */}
        <mesh position={[0, 6.1, 1.95]} castShadow>
          <boxGeometry args={[0.65, 0.45, 0.45]} />
          <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={0.45} metalness={0.4} roughness={0.35} />
        </mesh>
      </group>

      {/* Market Stall 1 */}
      <MarketStall position={[-11, 0, -10]} rotation={[0, 0.35, 0]} color="#dc2626" accent="#fef2f2" />
      {/* Market Stall 2 */}
      <MarketStall position={[-15.5, 0, -8.5]} rotation={[0, 0.85, 0]} color="#0d9488" accent="#f0fdfa" />
    </group>
  );
}

function MarketStall({ position, rotation, color, accent }) {
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.8, 1.0, 1.6]} />
        <meshStandardMaterial color="#854d0e" roughness={0.88} />
      </mesh>
      {[[-1.25, -0.68], [1.25, -0.68], [-1.25, 0.68], [1.25, 0.68]].map(([px, pz], i) => (
        <mesh key={i} position={[px, 1.45, pz]} castShadow>
          <cylinderGeometry args={[0.07, 0.07, 2.2, 6]} />
          <meshStandardMaterial color="#5c3a21" roughness={0.9} />
        </mesh>
      ))}
      {/* Striped canopy */}
      <mesh position={[0, 2.52, 0]} rotation={[0.14, 0, 0]} castShadow>
        <boxGeometry args={[3.1, 0.14, 2.0]} />
        <meshStandardMaterial color={color} roughness={0.82} />
      </mesh>
      <mesh position={[0, 2.56, 0]} rotation={[0.14, 0, 0]}>
        <boxGeometry args={[1.0, 0.15, 2.02]} />
        <meshStandardMaterial color={accent} roughness={0.82} />
      </mesh>
      {/* Goods on counter */}
      <mesh position={[-0.7, 1.2, 0.2]}><sphereGeometry args={[0.18, 8, 8]} /><meshStandardMaterial color="#ef4444" /></mesh>
      <mesh position={[-0.35, 1.2, 0.1]}><sphereGeometry args={[0.18, 8, 8]} /><meshStandardMaterial color="#22c55e" /></mesh>
      <mesh position={[0.6, 1.22, 0.1]}><cylinderGeometry args={[0.16, 0.16, 0.34, 8]} /><meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.6} /></mesh>
    </group>
  );
}

// ---------- Ember Forge & Training Grounds (East) ----------
function EmberForge() {
  const fireRef = useRef();
  useFrame(({ clock }) => {
    if (fireRef.current) {
      const s = 0.9 + Math.sin(clock.getElapsedTime() * 11) * 0.16;
      fireRef.current.scale.set(s, s * 1.15, s);
    }
  });
  return (
    <group>
      <group position={[21, 0, 7]} rotation={[0, -0.35, 0]}>
        {/* Stone floor */}
        <mesh position={[0, 0.12, 0]} receiveShadow>
          <boxGeometry args={[4.8, 0.24, 3.6]} />
          <meshStandardMaterial color="#475569" roughness={0.92} />
        </mesh>
        {/* Timber pillars & sloped shingle roof */}
        {[[-2.1, -1.5], [2.1, -1.5], [-2.1, 1.5], [2.1, 1.5]].map(([px, pz], i) => (
          <mesh key={i} position={[px, 1.5, pz]} castShadow>
            <boxGeometry args={[0.24, 2.8, 0.24]} />
            <meshStandardMaterial color="#451a03" roughness={0.9} />
          </mesh>
        ))}
        <mesh position={[0, 3.05, 0]} rotation={[0.18, 0, 0]} castShadow>
          <boxGeometry args={[5.2, 0.22, 4.1]} />
          <meshStandardMaterial color="#334155" roughness={0.85} />
        </mesh>
        {/* Stone furnace with glowing embers */}
        <mesh position={[-1.2, 1.1, -0.6]} castShadow>
          <boxGeometry args={[1.5, 2.0, 1.3]} />
          <meshStandardMaterial color="#52525b" roughness={0.92} />
        </mesh>
        <mesh ref={fireRef} position={[-1.2, 0.9, 0.12]}>
          <dodecahedronGeometry args={[0.42, 0]} />
          <meshStandardMaterial color="#fb923c" emissive="#ea580c" emissiveIntensity={2.2} />
        </mesh>
        <pointLight position={[-1.2, 1.2, 0.6]} color="#f97316" intensity={5.5} distance={9} />
        {/* Iron anvil */}
        <mesh position={[0.9, 0.55, 0.3]} castShadow>
          <boxGeometry args={[0.85, 0.45, 0.48]} />
          <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.4} />
        </mesh>
      </group>
      {/* Climbable Crate Step beside the Forge */}
      <mesh position={[18.2, 0.52, 6.2]} castShadow receiveShadow>
        <boxGeometry args={[1.5, 1.04, 1.5]} />
        <meshStandardMaterial color="#92400e" roughness={0.88} />
      </mesh>
      {/* Training dummies */}
      {[[16.5, 10.5], [18.5, 11.5]].map(([dx, dz], i) => (
        <group key={i} position={[dx, 0, dz]}>
          <mesh position={[0, 0.9, 0]} castShadow><cylinderGeometry args={[0.1, 0.12, 1.8, 8]} /><meshStandardMaterial color="#78350f" /></mesh>
          <mesh position={[0, 1.25, 0]} castShadow><cylinderGeometry args={[0.28, 0.24, 0.72, 10]} /><meshStandardMaterial color="#d6b98c" /></mesh>
          <mesh position={[0, 1.35, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.07, 0.07, 1.2, 6]} /><meshStandardMaterial color="#78350f" /></mesh>
          <mesh position={[0, 1.8, 0]} castShadow><sphereGeometry args={[0.22, 10, 10]} /><meshStandardMaterial color="#d6b98c" /></mesh>
        </group>
      ))}
    </group>
  );
}

// ---------- Azure River, Arched Wooden Bridge, Pond & Waterfall (South) ----------
function AzureRiverAndBridge() {
  const waterRef = useRef();
  const fallRef = useRef();
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (waterRef.current) {
      waterRef.current.emissiveIntensity = 0.22 + Math.sin(t * 2.2) * 0.08;
    }
    if (fallRef.current) {
      fallRef.current.position.y = 2.6 + Math.sin(t * 14) * 0.08;
    }
  });
  return (
    <group>
      {/* Winding river segments & pond */}
      <mesh rotation={[-Math.PI / 2, 0, -0.15]} position={[0, 0.03, 18.5]} receiveShadow>
        <planeGeometry args={[52, 6.2]} />
        <meshStandardMaterial ref={waterRef} color="#0ea5e9" emissive="#0284c7" emissiveIntensity={0.25} roughness={0.15} metalness={0.2} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-15, 0.04, 24]} receiveShadow>
        <circleGeometry args={[8.5, 28]} />
        <meshStandardMaterial color="#0284c7" emissive="#0369a1" emissiveIntensity={0.2} roughness={0.16} metalness={0.22} />
      </mesh>
      {/* Lily pads */}
      {[[-12, 22], [-16, 26], [-18, 21], [-10, 25], [8, 19.5]].map(([lx, lz], i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, i]} position={[lx, 0.07, lz]}>
          <circleGeometry args={[0.48, 10, 0, Math.PI * 1.8]} />
          <meshStandardMaterial color="#22c55e" roughness={0.75} />
        </mesh>
      ))}
      {/* Arched Wooden Bridge crossing the river at x=0, z=18.5 */}
      <group position={[0, 0, 18.5]}>
        <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.4, 0.25, 7.6]} />
          <meshStandardMaterial color="#92400e" roughness={0.85} />
        </mesh>
        {[-1.55, 1.55].map((rx) => (
          <group key={rx}>
            <mesh position={[rx, 0.95, 0]} castShadow><boxGeometry args={[0.14, 0.14, 7.6]} /><meshStandardMaterial color="#78350f" /></mesh>
            {[-3.4, -1.7, 0, 1.7, 3.4].map((pz) => (
              <mesh key={pz} position={[rx, 0.65, pz]} castShadow><boxGeometry args={[0.16, 0.9, 0.16]} /><meshStandardMaterial color="#5c3a21" /></mesh>
            ))}
          </group>
        ))}
      </group>
      {/* River Stepping-Stone Pillars (parkour crossing!) */}
      {[[6.2, 0.85, 19.4], [9.2, 1.65, 19.9], [12.2, 0.95, 20.3]].map(([px, py, pz], i) => (
        <group key={i} position={[px, 0, pz]}>
          <mesh position={[0, py / 2, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.95, 1.1, py, 8]} />
            <meshStandardMaterial color="#64748b" roughness={0.9} flatShading />
          </mesh>
          <mesh position={[0, py, 0]} receiveShadow>
            <cylinderGeometry args={[0.92, 0.95, 0.08, 8]} />
            <meshStandardMaterial color="#86efac" roughness={0.85} />
          </mesh>
        </group>
      ))}
      {/* Rocky Waterfall Cliff feeding the pond */}
      <group position={[-23, 0, 29]}>
        <mesh position={[0, 2.8, 0]} castShadow><dodecahedronGeometry args={[4.4, 0]} /><meshStandardMaterial color="#64748b" roughness={0.92} flatShading /></mesh>
        <mesh position={[2.8, 1.8, -1.2]} castShadow><dodecahedronGeometry args={[3.0, 0]} /><meshStandardMaterial color="#475569" roughness={0.92} flatShading /></mesh>
        <mesh ref={fallRef} position={[2.6, 2.6, -2.5]} rotation={[0.35, -0.5, 0]}>
          <boxGeometry args={[1.6, 5.2, 0.35]} />
          <meshStandardMaterial color="#bae6fd" emissive="#7dd3fc" emissiveIntensity={0.45} transparent opacity={0.85} />
        </mesh>
      </group>
    </group>
  );
}

// ---------- Ancient Moonstone Ruins & Levitating Obelisk (SE) ----------
function MoonstoneRuins() {
  const obeliskRef = useRef();
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (obeliskRef.current) {
      obeliskRef.current.rotation.y = t * 0.65;
      obeliskRef.current.position.y = 2.9 + Math.sin(t * 1.8) * 0.25;
    }
  });
  return (
    <group position={[24, 0, 24]}>
      <mesh position={[0, 0.12, 0]} receiveShadow>
        <cylinderGeometry args={[4.5, 5.0, 0.24, 8]} />
        <meshStandardMaterial color="#475569" roughness={0.9} flatShading />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.26, 0]}>
        <ringGeometry args={[2.3, 2.7, 24]} />
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.75} />
      </mesh>
      {/* Levitating crystal obelisk */}
      <mesh ref={obeliskRef} position={[0, 2.9, 0]} castShadow>
        <octahedronGeometry args={[1.05, 0]} />
        <meshStandardMaterial color="#67e8f9" emissive="#06b6d4" emissiveIntensity={1.5} roughness={0.2} metalness={0.3} />
      </mesh>
      {/* Standing ancient monoliths */}
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * Math.PI * 2;
        const h = i % 2 === 0 ? 3.4 : 2.2;
        return (
          <mesh key={i} position={[Math.cos(a) * 4.2, h / 2, Math.sin(a) * 4.2]} rotation={[0, -a, (i % 3 - 1) * 0.08]} castShadow>
            <boxGeometry args={[0.7, h, 0.55]} />
            <meshStandardMaterial color="#64748b" roughness={0.92} />
          </mesh>
        );
      })}
      {/* Levitating Ancient Parkour Slabs ascending around the Obelisk */}
      {[[-3.6, 1.25, 0], [0, 2.65, -3.6], [3.6, 4.05, 0], [0, 5.4, 3.6]].map(([sx, sy, sz], i) => (
        <group key={i} position={[sx, sy - 0.14, sz]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[i === 3 ? 2.4 : 2.1, 0.28, i === 3 ? 2.4 : 2.1]} />
            <meshStandardMaterial color="#475569" roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.15, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.6, 0.78, 4]} />
            <meshBasicMaterial color="#22d3ee" transparent opacity={0.85} />
          </mesh>
        </group>
      ))}
      <pointLight position={[0, 3.0, 0]} color="#22d3ee" intensity={5.5} distance={12} />
    </group>
  );
}

// ---------- Campfire Glade (West) & Woodland Cottage (NE) ----------
function CampfireGlade() {
  const flameRef = useRef();
  useFrame(({ clock }) => {
    if (flameRef.current) {
      const s = 0.88 + Math.sin(clock.getElapsedTime() * 13) * 0.18;
      flameRef.current.scale.set(s, s * 1.25, s);
    }
  });
  return (
    <group>
      <group position={[-24, 0, 14]}>
        {/* Stone campfire ring */}
        {[0, 1, 2, 3, 4, 5, 6].map((i) => {
          const a = (i / 7) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.65, 0.14, Math.sin(a) * 0.65]}>
              <dodecahedronGeometry args={[0.22, 0]} />
              <meshStandardMaterial color="#64748b" roughness={0.9} />
            </mesh>
          );
        })}
        <mesh ref={flameRef} position={[0, 0.45, 0]}>
          <coneGeometry args={[0.32, 0.85, 6]} />
          <meshStandardMaterial color="#fb923c" emissive="#f97316" emissiveIntensity={2.2} />
        </mesh>
        <pointLight position={[0, 0.8, 0]} color="#fb923c" intensity={5} distance={10} />
        {/* Log bench */}
        <mesh position={[1.8, 0.25, 0.6]} rotation={[0, 0.4, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.24, 0.24, 1.8, 8]} />
          <meshStandardMaterial color="#78350f" roughness={0.9} />
        </mesh>
      </group>
      {/* Adventurer canvas tent */}
      <group position={[-27.5, 0, 12.5]} rotation={[0, 0.5, 0]}>
        <mesh position={[0, 1.1, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[2.1, 2.2, 4]} />
          <meshStandardMaterial color="#d97706" roughness={0.88} flatShading />
        </mesh>
      </group>
      {/* Herbalist Woodland Cottage (NE) */}
      <group position={[20, 0, -16]} rotation={[0, -0.55, 0]}>
        <mesh position={[0, 1.3, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.8, 2.5, 3.0]} />
          <meshStandardMaterial color="#efe3c8" roughness={0.88} />
        </mesh>
        <mesh position={[0, 3.35, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[3.4, 2.1, 4]} />
          <meshStandardMaterial color="#4d7c0f" roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0, 1.15, 1.52]}>
          <boxGeometry args={[0.7, 0.7, 0.08]} />
          <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.1} />
        </mesh>
      </group>
    </group>
  );
}

// ---------- Ambient Living World: Fireflies & Soaring Birds ----------
function LivingAmbience() {
  const fireflies = useRef([]);
  const birds = useRef();
  const seeds = useMemo(() => Array.from({ length: 24 }, (_, i) => ({
    x: Math.sin(i * 4.3) * 32,
    z: Math.cos(i * 3.1) * 32,
    y: 0.9 + (i % 5) * 0.55,
    speed: 0.6 + (i % 4) * 0.25,
    phase: i * 1.7,
  })), []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    fireflies.current.forEach((m, i) => {
      if (!m) return;
      const s = seeds[i];
      m.position.x = s.x + Math.sin(t * s.speed + s.phase) * 1.4;
      m.position.y = s.y + Math.sin(t * 1.8 + s.phase) * 0.45;
      m.position.z = s.z + Math.cos(t * s.speed + s.phase) * 1.4;
    });
    if (birds.current) {
      birds.current.rotation.y = t * 0.22;
    }
  });

  return (
    <group>
      {seeds.map((s, i) => (
        <mesh key={i} ref={(el) => { fireflies.current[i] = el; }} position={[s.x, s.y, s.z]}>
          <sphereGeometry args={[0.075, 6, 6]} />
          <meshBasicMaterial color={i % 3 === 0 ? '#fef08a' : i % 3 === 1 ? '#a5f3fc' : '#e9d5ff'} />
        </mesh>
      ))}
      <group ref={birds} position={[0, 17, 0]}>
        {[0, 1, 2, 3].map((i) => {
          const a = (i / 4) * Math.PI * 2;
          return (
            <group key={i} position={[Math.cos(a) * 26, (i % 2) * 2.5, Math.sin(a) * 26]} rotation={[0, -a, 0]}>
              <mesh position={[-0.25, 0, 0]} rotation={[0, 0, 0.25]}><boxGeometry args={[0.55, 0.05, 0.2]} /><meshBasicMaterial color="#f8fafc" /></mesh>
              <mesh position={[0.25, 0, 0]} rotation={[0, 0, -0.25]}><boxGeometry args={[0.55, 0.05, 0.2]} /><meshBasicMaterial color="#f8fafc" /></mesh>
            </group>
          );
        })}
      </group>
    </group>
  );
}

// ---------- Click-to-Move Marker ----------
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

// ---------- Main Open-World Town Scene ----------
const TREE_LIST = [
  [-10, -4, 1.1, 'blossom'], [9, -8, 1.2, 'pine'], [-7, 9, 1.0, 'blossom'], [11, 6, 1.1, 'oak'],
  [3, 12, 1.05, 'oak'], [-13, 3, 1.2, 'blossom'], [13, -2, 0.95, 'oak'], [-4, -12, 1.15, 'pine'],
  [-22, -6, 1.3, 'pine'], [-26, -18, 1.4, 'pine'], [-8, -22, 1.25, 'pine'], [6, -20, 1.3, 'oak'],
  [16, -24, 1.35, 'pine'], [28, -10, 1.25, 'oak'], [30, 2, 1.2, 'pine'], [32, 16, 1.3, 'oak'],
  [14, 28, 1.2, 'oak'], [-12, 26, 1.15, 'blossom'], [-28, 4, 1.35, 'pine'], [-34, -10, 1.4, 'pine'],
  [-20, 28, 1.25, 'oak'], [4, 34, 1.3, 'pine'], [34, -22, 1.45, 'pine'], [-32, 24, 1.3, 'pine'],
  [38, 10, 1.35, 'pine'], [-38, -2, 1.35, 'pine'], [12, -32, 1.4, 'pine'], [-16, -32, 1.35, 'pine'],
  [28, 34, 1.3, 'oak'], [-26, -30, 1.4, 'pine'], [40, -14, 1.35, 'pine'], [-40, 14, 1.35, 'pine'],
];

const BOULDER_LIST = [
  [-18, 6, 1.1], [15, -12, 1.0], [-6, -26, 1.4], [26, 16, 1.2],
  [-30, 20, 1.3], [10, 22, 1.0], [32, -4, 1.4], [-20, -24, 1.3],
];

const FLOWER_PATCHES = [
  [-8, 3, '#f472b6'], [-6, -2, '#facc15'], [7, 4, '#fb7185'], [5, 8, '#c084fc'],
  [-3, 9, '#facc15'], [10, 1, '#f472b6'], [14, 14, '#38bdf8'], [-14, 12, '#facc15'],
  [18, -8, '#fb7185'], [-18, -4, '#c084fc'], [6, 26, '#f472b6'], [-8, -16, '#facc15'],
];

export function TownWorld({ heroes, myId, myPosRef, onTap, onEnterDungeon, onTalkGus, yawRef, localControl }) {
  const downPos = useRef(null);
  const grassTex = useMemo(() => makeGrassTexture(), []);
  const cobbleTex = useMemo(() => makeCobbleTexture(), []);
  const dirtTex = useMemo(() => makeDirtTexture(), []);

  return (
    <>
      <fog attach="fog" args={['#cfe6f5', 48, 138]} />
      <hemisphereLight args={['#b8e1ff', '#3a6b35', 1.15]} />
      <directionalLight
        position={[28, 38, 18]}
        intensity={1.65}
        color="#fff6e0"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-44}
        shadow-camera-right={44}
        shadow-camera-top={44}
        shadow-camera-bottom={-44}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-22, 14, -24]} intensity={0.45} color="#93c5fd" />

      <SkyAndVista />

      {/* Drifting fluffy clouds */}
      <Cloud startX={-45} y={24} z={-36} scale={1.8} speed={0.32} />
      <Cloud startX={12} y={28} z={-28} scale={1.5} speed={0.24} />
      <Cloud startX={48} y={22} z={18} scale={1.6} speed={0.28} />
      <Cloud startX={-24} y={26} z={34} scale={1.4} speed={0.22} />

      {/* Expansive textured open-world valley floor */}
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

      {/* Heartstone Cobblestone Plaza & Branching Adventure Trails */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} receiveShadow>
        <circleGeometry args={[6.8, 32]} />
        <meshStandardMaterial map={cobbleTex} roughness={0.88} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.018, 0]}>
        <ringGeometry args={[6.6, 7.05, 32]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.9} />
      </mesh>
      {/* North trail to Tavern */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, -5.0]} receiveShadow>
        <planeGeometry args={[2.6, 5.2]} />
        <meshStandardMaterial map={cobbleTex} roughness={0.9} />
      </mesh>
      {/* East trail to Dungeon Gate & Forge */}
      <mesh rotation={[-Math.PI / 2, 0, -0.35]} position={[9.5, 0.011, 1.5]} receiveShadow>
        <planeGeometry args={[17, 2.1]} />
        <meshStandardMaterial map={dirtTex} roughness={0.94} />
      </mesh>
      {/* South trail to Azure River Bridge */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.011, 11.5]} receiveShadow>
        <planeGeometry args={[2.4, 14]} />
        <meshStandardMaterial map={dirtTex} roughness={0.94} />
      </mesh>
      {/* NW trail to Sunspire Market */}
      <mesh rotation={[-Math.PI / 2, 0, 0.72]} position={[-8.5, 0.011, -7.2]} receiveShadow>
        <planeGeometry args={[14, 2.0]} />
        <meshStandardMaterial map={dirtTex} roughness={0.94} />
      </mesh>
      {/* SW trail to Campfire Glade */}
      <mesh rotation={[-Math.PI / 2, 0, -0.52]} position={[-14.5, 0.011, 8.2]} receiveShadow>
        <planeGeometry args={[18, 1.8]} />
        <meshStandardMaterial map={dirtTex} roughness={0.94} />
      </mesh>

      {/* Landmarks & Districts */}
      <GrandFountain />
      {[[-4.5, 3.2], [4.5, 3.2], [-4.5, -3.2], [4.5, -3.2]].map(([lx, lz], i) => (
        <LanternPost key={i} position={[lx, 0, lz]} />
      ))}
      <HearthTavern />
      <GusNpc onTalk={onTalkGus} />
      <DungeonPortal onEnter={onEnterDungeon} />
      <SageSanctuary />
      <WatchtowerAndMarket />
      <EmberForge />
      <AzureRiverAndBridge />
      <MoonstoneRuins />
      <CampfireGlade />

      {/* Stylized Trees & Boulders */}
      {TREE_LIST.map(([x, z, s, kind]) => (
        <StylizedTree key={`${x},${z}`} position={[x, 0, z]} scale={s} kind={kind} />
      ))}
      {BOULDER_LIST.map(([x, z, s], i) => (
        <Boulder key={i} position={[x, 0, z]} scale={s} />
      ))}

      {/* Wildflower patches */}
      {FLOWER_PATCHES.map(([fx, fz, fc], i) => (
        <group key={i} position={[fx, 0, fz]}>
          <mesh position={[0, 0.1, 0]}><sphereGeometry args={[0.15, 7, 7]} /><meshBasicMaterial color={fc} /></mesh>
          <mesh position={[0.28, 0.08, 0.2]}><sphereGeometry args={[0.12, 7, 7]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[-0.22, 0.09, 0.25]}><sphereGeometry args={[0.13, 7, 7]} /><meshBasicMaterial color={fc} /></mesh>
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
