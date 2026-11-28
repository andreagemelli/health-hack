import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import { Hero } from './Hero.jsx';
import { BeerStein, FlowerLotus, Skull, Sword } from '@phosphor-icons/react';
import { AlanHq, ArcDeTriomphe, Canal, ChampDeMars, EiffelTower, LouvrePyramid, NotreDame, ParisSkyline, QuestMarker3D, SacreCoeur, Townsfolk } from './ParisLandmarks.jsx';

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
export function CameraRig({ posRef, active, yawRef, rightOrbit = false }) {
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
      mouseButtons={rightOrbit ? { LEFT: null, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE } : undefined}
    />
  );
}

// ---------- Sky, Sun, Clouds, Mountains & Floating Isles ----------
export function SkyAndVista({ tint = '#ffffff', mountains: showMountains = true } = {}) {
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

      {/* Distant panoramic mountain peaks (the town has Paris rooftops instead) */}
      {showMountains && mountains.map((m, i) => (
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
          <sphereGeometry args={[1, 14, 10]} />
          <meshStandardMaterial color={h.color} roughness={0.95} />
        </mesh>
      ))}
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
          <cylinderGeometry args={[0.2, 0.34, 2.2, 10]} />
          <meshStandardMaterial color="#6c4830" roughness={0.92} />
        </mesh>
        <mesh position={[0, 2.75, 0]} castShadow>
          <sphereGeometry args={[1.3, 16, 14]} />
          <meshStandardMaterial color="#46853c" roughness={0.86} />
        </mesh>
        <mesh position={[0.82, 2.4, 0.44]} castShadow>
          <sphereGeometry args={[0.88, 14, 12]} />
          <meshStandardMaterial color="#589b48" roughness={0.86} />
        </mesh>
        <mesh position={[-0.75, 2.5, -0.36]} castShadow>
          <sphereGeometry args={[0.96, 14, 12]} />
          <meshStandardMaterial color="#3b7234" roughness={0.86} />
        </mesh>
      </group>
    );
  }
  if (kind === 'blossom') {
    return (
      <group position={position} scale={scale}>
        <mesh position={[0, 1.15, 0]} castShadow>
          <cylinderGeometry args={[0.18, 0.28, 2.3, 10]} />
          <meshStandardMaterial color="#5c3d2e" roughness={0.9} />
        </mesh>
        <mesh position={[0, 2.72, 0]} castShadow>
          <sphereGeometry args={[1.25, 16, 14]} />
          <meshStandardMaterial color="#f9a8d4" roughness={0.82} />
        </mesh>
        <mesh position={[0.78, 2.35, 0.35]} castShadow>
          <sphereGeometry args={[0.82, 14, 12]} />
          <meshStandardMaterial color="#fbcfe8" roughness={0.82} />
        </mesh>
        <mesh position={[-0.7, 2.48, -0.32]} castShadow>
          <sphereGeometry args={[0.86, 14, 12]} />
          <meshStandardMaterial color="#f472b6" roughness={0.82} />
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

// ---------- Arcane Dungeon Portal (Runic Arch + Orbiting Shards + Braziers) ----------
function DungeonPortal({ onEnter, highlighted = false }) {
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
      {highlighted && <QuestMarker3D y={4.45} />}
      <Html zIndexRange={[3, 0]} position={[0, 3.75, 0]} center>
        <div className={`world-tag portal-tag${highlighted ? ' quest-highlight' : ''}`} onClick={() => onEnter?.()}>
          {highlighted && <span className="quest-bang" aria-hidden="true">!</span>}
          <Skull size={13} weight="fill" /> Les Catacombes · Dungeons
        </div>
      </Html>
    </group>
  );
}

// ---------- Marché stalls by Alan HQ (NW) ----------
function MarketStalls() {
  return (
    <group>
      <MarketStall position={[-11, 0, -10]} rotation={[0, 0.35, 0]} color="#dc2626" accent="#fef2f2" />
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

function makeWaterTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#25899a';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 44; i++) {
    const x = (i * 47) % 256;
    const y = (i * 89) % 256;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(186, 236, 245, 0.38)' : 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 18, y - 4, x + 36, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(12, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------- Parisian Café Bistro Tables & Plaza Park Benches ----------
function ParisianStreetFurniture() {
  return (
    <group>
      {/* Bistro terrace tables outside Gus's Café */}
      {[[-3.4, -4.6, '#b91c1c'], [3.9, -4.6, '#1d4ed8']].map(([x, z, color], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 0.36, 0]} castShadow><cylinderGeometry args={[0.06, 0.08, 0.72, 8]} /><meshStandardMaterial color="#1e293b" /></mesh>
          <mesh position={[0, 0.74, 0]} castShadow receiveShadow><cylinderGeometry args={[0.55, 0.55, 0.06, 16]} /><meshStandardMaterial color="#f5f0e6" roughness={0.6} /></mesh>
          <mesh position={[0, 1.55, 0]} castShadow><cylinderGeometry args={[0.04, 0.04, 1.65, 6]} /><meshStandardMaterial color="#784a26" /></mesh>
          <mesh position={[0, 2.3, 0]} castShadow><coneGeometry args={[1.15, 0.42, 10]} /><meshStandardMaterial color={color} roughness={0.85} /></mesh>
          {/* Warm tabletop candle */}
          <mesh position={[0.16, 0.84, 0.1]}><cylinderGeometry args={[0.05, 0.05, 0.14, 8]} /><meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.6} /></mesh>
        </group>
      ))}
      {/* Parisian wooden park benches facing Place de la Fontaine */}
      {[[0, 5.2, 0], [-5.2, 0, Math.PI / 2], [5.2, 0, -Math.PI / 2]].map(([x, z, ry], i) => (
        <group key={i} position={[x, 0, z]} rotation={[0, ry, 0]}>
          <mesh position={[0, 0.38, 0]} castShadow receiveShadow><boxGeometry args={[1.65, 0.1, 0.48]} /><meshStandardMaterial color="#784a26" roughness={0.88} /></mesh>
          <mesh position={[0, 0.68, 0.2]} rotation={[-0.18, 0, 0]} castShadow><boxGeometry args={[1.65, 0.34, 0.08]} /><meshStandardMaterial color="#6b4020" roughness={0.88} /></mesh>
          {[-0.65, 0.65].map((lx) => (
            <mesh key={lx} position={[lx, 0.2, 0]} castShadow><boxGeometry args={[0.1, 0.38, 0.42]} /><meshStandardMaterial color="#1e293b" metalness={0.4} /></mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

// ---------- Azure River (The Seine), Arched Wooden Bridge, Pond & Waterfall (South) ----------
function AzureRiverAndBridge() {
  const waterTex = useMemo(() => makeWaterTexture(), []);
  const waterRef = useRef();
  const fallRef = useRef();
  useFrame(({ clock }, dt) => {
    const t = clock.getElapsedTime();
    waterTex.offset.x += dt * 0.12;
    if (waterRef.current) {
      waterRef.current.emissiveIntensity = 0.18 + Math.sin(t * 2.2) * 0.06;
    }
    if (fallRef.current) {
      fallRef.current.position.y = 2.6 + Math.sin(t * 14) * 0.08;
    }
  });
  return (
    <group>
      {/* Flowing Seine river & pond + wide Parisian Limestone Quais & Bouquiniste Bookstalls */}
      <group position={[0, 0, 18.5]} rotation={[0, 0.15, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} receiveShadow>
          <planeGeometry args={[56, 6.2]} />
          <meshStandardMaterial ref={waterRef} map={waterTex} color="#2f93a8" emissive="#0e7490" emissiveIntensity={0.18} roughness={0.18} metalness={0.15} />
        </mesh>
        {/* Wide Rive Droite & Rive Gauche Limestone Quai Promenades */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.022, -4.6]} receiveShadow>
          <planeGeometry args={[56, 3.2]} />
          <meshStandardMaterial color="#dfd4be" roughness={0.9} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.022, 4.6]} receiveShadow>
          <planeGeometry args={[56, 3.2]} />
          <meshStandardMaterial color="#dfd4be" roughness={0.9} />
        </mesh>
        {/* Low stone quai parapets */}
        <mesh position={[0, 0.18, -3.15]} castShadow receiveShadow><boxGeometry args={[56, 0.36, 0.45]} /><meshStandardMaterial color="#d6cbb8" roughness={0.9} /></mesh>
        <mesh position={[0, 0.18, 3.15]} castShadow receiveShadow><boxGeometry args={[56, 0.36, 0.45]} /><meshStandardMaterial color="#d6cbb8" roughness={0.9} /></mesh>
        {/* Classic dark-green Parisian Bouquiniste bookstalls along the North Quai */}
        {[-16, -9, 10, 17].map((bx) => (
          <group key={bx} position={[bx, 0.36, -3.15]}>
            <mesh position={[0, 0.28, 0]} castShadow><boxGeometry args={[2.1, 0.56, 0.52]} /><meshStandardMaterial color="#1f4d3a" roughness={0.75} /></mesh>
            <mesh position={[0, 0.62, -0.18]} rotation={[0.45, 0, 0]} castShadow><boxGeometry args={[2.12, 0.06, 0.54]} /><meshStandardMaterial color="#183d2e" roughness={0.75} /></mesh>
          </group>
        ))}
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-15, 0.04, 24]} receiveShadow>
        <circleGeometry args={[8.5, 28]} />
        <meshStandardMaterial map={waterTex} color="#288499" emissive="#0e7490" emissiveIntensity={0.16} roughness={0.18} metalness={0.18} />
      </mesh>
      {/* Lily pads */}
      {[[-12, 22], [-16, 26], [-18, 21], [-10, 25], [8, 19.5]].map(([lx, lz], i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, i]} position={[lx, 0.07, lz]}>
          <circleGeometry args={[0.48, 10, 0, Math.PI * 1.8]} />
          <meshStandardMaterial color="#3c8a4b" roughness={0.78} />
        </mesh>
      ))}
      {/* Pont de Lutèce — Parisian Limestone Bridge with ornate golden globe lamps (x=0, z=18.5) */}
      <group position={[0, 0, 18.5]}>
        <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.7, 0.28, 8.2]} />
          <meshStandardMaterial color="#ddd2bc" roughness={0.86} />
        </mesh>
        {[-1.72, 1.72].map((rx) => (
          <group key={rx}>
            <mesh position={[rx, 0.72, 0]} castShadow><boxGeometry args={[0.28, 0.65, 8.2]} /><meshStandardMaterial color="#cfc3ab" roughness={0.88} /></mesh>
            {[-3.7, 3.7].map((pz) => (
              <group key={pz} position={[rx, 0, pz]}>
                <mesh position={[0, 0.9, 0]} castShadow><boxGeometry args={[0.42, 0.95, 0.42]} /><meshStandardMaterial color="#d8cdb6" roughness={0.85} /></mesh>
                <mesh position={[0, 1.8, 0]} castShadow><cylinderGeometry args={[0.05, 0.07, 1.1, 8]} /><meshStandardMaterial color="#1f3b32" metalness={0.4} /></mesh>
                <mesh position={[0, 2.42, 0]}><sphereGeometry args={[0.19, 10, 10]} /><meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.5} /></mesh>
              </group>
            ))}
          </group>
        ))}
      </group>
      {/* Limestone Seine Stepping Pillars (parkour crossing east of the bridge) */}
      {[[6.2, 0.85, 19.4], [9.2, 1.65, 19.9], [12.2, 0.95, 20.3]].map(([px, py, pz], i) => (
        <group key={i} position={[px, 0, pz]}>
          <mesh position={[0, py / 2, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.96, 1.1, py, 10]} />
            <meshStandardMaterial color="#cfc3ab" roughness={0.88} />
          </mesh>
          <mesh position={[0, py, 0]} receiveShadow>
            <cylinderGeometry args={[0.94, 0.96, 0.1, 10]} />
            <meshStandardMaterial color="#e6dcc6" roughness={0.84} />
          </mesh>
        </group>
      ))}
      {/* Mossy Rock Cascade feeding the basin */}
      <group position={[-23, 0, 29]}>
        <mesh position={[0, 2.6, 0]} scale={[1.1, 0.85, 1.0]} castShadow><sphereGeometry args={[4.1, 14, 10]} /><meshStandardMaterial color="#878d8e" roughness={0.92} /></mesh>
        <mesh position={[2.8, 1.7, -1.2]} scale={[1.0, 0.85, 1.0]} castShadow><sphereGeometry args={[2.8, 12, 10]} /><meshStandardMaterial color="#737a7c" roughness={0.92} /></mesh>
        <mesh ref={fallRef} position={[2.6, 2.6, -2.5]} rotation={[0.35, -0.5, 0]}>
          <boxGeometry args={[1.6, 5.2, 0.35]} />
          <meshStandardMaterial color="#bae6fd" emissive="#7dd3fc" emissiveIntensity={0.35} transparent opacity={0.82} />
        </mesh>
      </group>
    </group>
  );
}

// ---------- Jardin du Luxembourg Rotunda & Classical Parkour Terraces (SE: 24, 24) ----------
function MoonstoneRuins() {
  const finialRef = useRef();
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (finialRef.current) {
      finialRef.current.rotation.y = t * 0.6;
      finialRef.current.position.y = 3.5 + Math.sin(t * 1.8) * 0.12;
    }
  });
  return (
    <group position={[24, 0, 24]}>
      {/* Classical limestone garden terrace */}
      <mesh position={[0, 0.12, 0]} receiveShadow>
        <cylinderGeometry args={[4.8, 5.2, 0.24, 16]} />
        <meshStandardMaterial color="#dfd4be" roughness={0.88} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.26, 0]}>
        <ringGeometry args={[2.3, 2.65, 32]} />
        <meshStandardMaterial color="#d4af37" metalness={0.45} roughness={0.4} />
      </mesh>
      {/* Classical central pedestal + Golden Sunburst Finial */}
      <mesh position={[0, 1.5, 0]} castShadow><cylinderGeometry args={[0.75, 0.95, 2.8, 12]} /><meshStandardMaterial color="#e8dcc4" roughness={0.86} /></mesh>
      <mesh ref={finialRef} position={[0, 3.5, 0]} castShadow>
        <octahedronGeometry args={[0.75, 0]} />
        <meshStandardMaterial color="#ffd166" emissive="#f59e0b" emissiveIntensity={0.85} metalness={0.55} roughness={0.25} />
      </mesh>
      {/* Classical Parisian garden columns */}
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 4.3, 1.5, Math.sin(a) * 4.3]} castShadow>
            <cylinderGeometry args={[0.26, 0.3, 3.0, 10]} />
            <meshStandardMaterial color="#e6dcc6" roughness={0.86} />
          </mesh>
        );
      })}
      {/* 4 Ascending Classical Limestone Parkour Terraces (exact collision.js coordinates!) */}
      {[[-3.6, 1.25, 0], [0, 2.65, -3.6], [3.6, 4.05, 0], [0, 5.4, 3.6]].map(([sx, sy, sz], i) => (
        <group key={i} position={[sx, sy - 0.14, sz]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[i === 3 ? 2.4 : 2.1, 0.28, i === 3 ? 2.4 : 2.1]} />
            <meshStandardMaterial color="#e8dcc4" roughness={0.85} />
          </mesh>
          <mesh position={[0, -sy / 2, 0]} castShadow>
            <cylinderGeometry args={[0.42, 0.5, sy - 0.14, 10]} />
            <meshStandardMaterial color="#cfc3ab" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.15, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.55, 0.72, 16]} />
            <meshBasicMaterial color="#ffd166" transparent opacity={0.8} />
          </mesh>
        </group>
      ))}
      <pointLight position={[0, 3.6, 0]} color="#fde047" intensity={4.0} distance={11} />
    </group>
  );
}

// Mathematically exact Parisian cobblestone avenue with limestone sidewalk curbs on both sides.
function ParisAvenue({ from, to, width = 3.2, cobbleTex }) {
  const [x1, z1] = from;
  const [x2, z2] = to;
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  const mx = (x1 + x2) / 2;
  const mz = (z1 + z2) / 2;
  const yaw = -Math.atan2(dz, dx);
  return (
    <group position={[mx, 0, mz]} rotation={[0, yaw, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.013, 0]} receiveShadow>
        <planeGeometry args={[len, width]} />
        <meshStandardMaterial map={cobbleTex} color="#eee5d2" roughness={0.88} />
      </mesh>
      {/* Crisp limestone sidewalk curbs on both edges */}
      <mesh position={[0, 0.04, width / 2 + 0.16]} receiveShadow>
        <boxGeometry args={[len, 0.08, 0.32]} />
        <meshStandardMaterial color="#d8cdb6" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.04, -(width / 2 + 0.16)]} receiveShadow>
        <boxGeometry args={[len, 0.08, 0.32]} />
        <meshStandardMaterial color="#d8cdb6" roughness={0.9} />
      </mesh>
    </group>
  );
}

// Parisian wrought-iron wayfinder signpost at Place de la Fontaine so players always know where every district is.
function ParisSignpost({ position = [-3.6, 0, 5.4] }) {
  return (
    <group position={position}>
      <mesh position={[0, 1.35, 0]} castShadow><cylinderGeometry args={[0.06, 0.09, 2.7, 8]} /><meshStandardMaterial color="#1f3b32" metalness={0.4} roughness={0.5} /></mesh>
      <mesh position={[0.45, 2.35, 0]} rotation={[0, 0.25, 0]} castShadow><boxGeometry args={[0.95, 0.22, 0.06]} /><meshStandardMaterial color="#1e3a5f" /></mesh>
      <mesh position={[-0.45, 2.05, 0]} rotation={[0, -0.15, 0]} castShadow><boxGeometry args={[0.95, 0.22, 0.06]} /><meshStandardMaterial color="#1e3a5f" /></mesh>
      <mesh position={[0, 1.75, 0.45]} rotation={[0, Math.PI / 2, 0]} castShadow><boxGeometry args={[0.9, 0.22, 0.06]} /><meshStandardMaterial color="#1e3a5f" /></mesh>
      <mesh position={[0, 2.76, 0]}><sphereGeometry args={[0.11, 8, 8]} /><meshStandardMaterial color="#d4af37" metalness={0.5} /></mesh>
    </group>
  );
}

// ---------- Cohesive Parisian Plazas, Reflecting Pools, Manicured Hedges & Morris Columns ----------
function ParisianUrbanFabric({ cobbleTex }) {
  return (
    <group>
      {/* Place de l'Étoile — Grand circular limestone plaza under the Arc de Triomphe (22, 7) */}
      <group position={[22, 0, 7]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.016, 0]} receiveShadow>
          <circleGeometry args={[6.8, 36]} />
          <meshStandardMaterial map={cobbleTex} color="#efe6d5" roughness={0.88} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.019, 0]}>
          <ringGeometry args={[6.5, 7.05, 36]} />
          <meshStandardMaterial color="#d4c7b0" roughness={0.9} />
        </mesh>
      </group>

      {/* Cour Napoléon — Formal stone courtyard + twin reflecting pools under the Louvre Pyramid (20, -16) */}
      <group position={[20, 0, -16]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.016, 0]} receiveShadow>
          <planeGeometry args={[14.5, 12.5]} />
          <meshStandardMaterial map={cobbleTex} color="#f0e8d8" roughness={0.86} />
        </mesh>
        {[-4.6, 4.6].map((rx) => (
          <group key={rx} position={[rx, 0, 1.5]}>
            <mesh position={[0, 0.06, 0]} receiveShadow><boxGeometry args={[2.5, 0.12, 4.4]} /><meshStandardMaterial color="#d6cbb8" roughness={0.88} /></mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.13, 0]}><planeGeometry args={[2.1, 4.0]} /><meshStandardMaterial color="#58b8c9" roughness={0.12} metalness={0.25} /></mesh>
          </group>
        ))}
      </group>

      {/* Parvis de Notre-Dame — Grand limestone cathedral square (6, 29.5) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[6, 0.015, 29.5]} receiveShadow>
        <planeGeometry args={[15, 16.5]} />
        <meshStandardMaterial map={cobbleTex} color="#ece2ce" roughness={0.88} />
      </mesh>

      {/* Place d'Alan HQ & Marché — Paved guild courtyard (-14.5, -12.5) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-14.5, 0.015, -12.5]} receiveShadow>
        <planeGeometry args={[13.5, 12.5]} />
        <meshStandardMaterial map={cobbleTex} color="#ece2ce" roughness={0.88} />
      </mesh>

      {/* Paved Limestone Esplanade under the Eiffel Tower (-33, 2) + manicured Champ de Mars hedges */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-33, 0.015, 2]} receiveShadow>
        <circleGeometry args={[6.8, 32]} />
        <meshStandardMaterial map={cobbleTex} color="#e8dec9" roughness={0.88} />
      </mesh>
      {[-2.8, 6.8].map((hz) => (
        <mesh key={hz} position={[-24, 0.35, hz]} castShadow receiveShadow>
          <boxGeometry args={[13.5, 0.7, 0.65]} />
          <meshStandardMaterial color="#3c7338" roughness={0.9} />
        </mesh>
      ))}

      {/* Classic Parisian Green Morris Columns (poster kiosks) at key intersections */}
      {[[-7.5, -2.5], [8.5, 4.5], [-6.5, 11.5], [11.5, -12]].map(([mx, mz], i) => (
        <group key={i} position={[mx, 0, mz]}>
          <mesh position={[0, 1.15, 0]} castShadow><cylinderGeometry args={[0.42, 0.46, 2.3, 12]} /><meshStandardMaterial color="#1f4d3a" roughness={0.75} /></mesh>
          <mesh position={[0, 1.15, 0]}><cylinderGeometry args={[0.435, 0.435, 1.35, 12]} /><meshStandardMaterial color="#f5ebd6" roughness={0.85} /></mesh>
          <mesh position={[0, 2.45, 0]} castShadow><sphereGeometry args={[0.52, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#2b6b52" roughness={0.65} /></mesh>
          <mesh position={[0, 3.05, 0]}><coneGeometry args={[0.12, 0.45, 8]} /><meshStandardMaterial color="#d4af37" metalness={0.5} /></mesh>
        </group>
      ))}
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
// Plane trees line the avenues, cherry blossoms in the gardens. Kept in sync with the trunks in server/collision.js.
const TREE_LIST = [
  [-10, -4, 1.1, 'blossom'], [9, -8, 1.2, 'oak'], [-7, 9, 1.0, 'blossom'], [11, 6, 1.1, 'oak'],
  [3, 12, 1.05, 'oak'], [-13, 3, 1.2, 'blossom'], [13, -2, 0.95, 'oak'], [-4, -12, 1.15, 'oak'],
  [-26, -18, 1.4, 'oak'], [-8, -22, 1.25, 'oak'], [6, -20, 1.3, 'oak'],
  [16, -24, 1.35, 'oak'], [28, -10, 1.25, 'oak'], [30, 2, 1.2, 'oak'], [32, 16, 1.3, 'oak'],
  [14, 28, 1.2, 'oak'], [-12, 26, 1.15, 'blossom'], [-34, -10, 1.4, 'oak'],
  [-20, 28, 1.25, 'blossom'], [34, -22, 1.45, 'oak'], [-32, 24, 1.3, 'blossom'],
  [38, 10, 1.35, 'oak'], [-38, -2, 1.35, 'oak'], [12, -32, 1.4, 'oak'], [-16, -32, 1.35, 'oak'],
  [28, 34, 1.3, 'blossom'], [-26, -30, 1.4, 'oak'], [40, -14, 1.35, 'oak'], [-40, 14, 1.35, 'blossom'],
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

export function TownWorld({ heroes, npcs, myId, myPosRef, onTap, onEnterDungeon, onTalkNpc, yawRef, localControl, introStep = -1 }) {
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

      <SkyAndVista mountains={false} />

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

      {/* Place de la Fontaine — Central Parisian Roundabout */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} receiveShadow>
        <circleGeometry args={[7.6, 36]} />
        <meshStandardMaterial map={cobbleTex} color="#f0e7d5" roughness={0.86} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.019, 0]}>
        <ringGeometry args={[7.35, 7.85, 36]} />
        <meshStandardMaterial color="#d4c7b0" roughness={0.9} />
      </mesh>
      {/* Clean, mathematically aligned Parisian Avenues from Plaza rim to each District Plaza */}
      <ParisAvenue from={[0, -7.2]} to={[0, -4.6]} width={3.6} cobbleTex={cobbleTex} />
      <ParisAvenue from={[0, 7.2]} to={[0, 14.6]} width={3.4} cobbleTex={cobbleTex} />
      <ParisAvenue from={[0, 22.3]} to={[5.2, 24.5]} width={3.2} cobbleTex={cobbleTex} />
      <ParisAvenue from={[7.1, 2.2]} to={[16.2, 5.2]} width={3.2} cobbleTex={cobbleTex} />
      <ParisAvenue from={[5.2, -5.2]} to={[14.2, -11.8]} width={3.0} cobbleTex={cobbleTex} />
      <ParisAvenue from={[-5.2, -5.2]} to={[-10.2, -8.8]} width={3.0} cobbleTex={cobbleTex} />
      <ParisAvenue from={[-7.3, 0.6]} to={[-17.2, 1.8]} width={3.2} cobbleTex={cobbleTex} />
      <ParisSignpost />
      <ParisianUrbanFabric cobbleTex={cobbleTex} />

      {/* Landmarks & Districts */}
      <GrandFountain />
      {[[-4.5, 3.2], [4.5, 3.2], [-4.5, -3.2], [4.5, -3.2]].map(([lx, lz], i) => (
        <LanternPost key={i} position={[lx, 0, lz]} />
      ))}
      <HearthTavern />
      <ParisianStreetFurniture />
      <DungeonPortal onEnter={onEnterDungeon} highlighted={introStep === 2} />
      <MarketStalls />
      <AzureRiverAndBridge />
      <MoonstoneRuins />

      {/* Fantasy Paris */}
      <EiffelTower />
      <ChampDeMars />
      <NotreDame />
      <ArcDeTriomphe />
      <LouvrePyramid />
      <AlanHq />
      <Canal />
      <SacreCoeur />
      <ParisSkyline />
      <Townsfolk npcs={npcs} onTalk={onTalkNpc} highlightNpc={introStep === 0 ? 'gus' : introStep === 1 ? 'mo' : null} />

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
        <Hero key={id} hero={h} me={id === myId} myPosRef={myPosRef} localControl={id === myId ? localControl : null} cheerId={id} />
      ))}

      <CameraRig posRef={myPosRef} active={Boolean(myId && heroes[myId])} yawRef={yawRef} />
    </>
  );
}
