import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';

const WALL = 12.3;

// ---------- Floating Atmospheric Particles (Pollen, Wisps, Embers, Starlight) ----------
const PARTICLE_CFG = {
  meadow:  { count: 36, color: '#fef08a', size: 0.08, speed: 0.45, drift: 0.9, maxY: 6.5 },
  crypt:   { count: 34, color: '#a5b4fc', size: 0.1,  speed: 0.55, drift: 0.6, maxY: 6.0 },
  volcano: { count: 48, color: '#fb923c', size: 0.09, speed: 1.45, drift: 0.8, maxY: 8.5 },
  citadel: { count: 48, color: '#7dd3fc', size: 0.085, speed: 0.6, drift: 1.1, maxY: 9.0 },
};

export function BiomeParticles({ biome }) {
  const cfg = PARTICLE_CFG[biome] || PARTICLE_CFG.crypt;
  const groupRef = useRef();
  const seeds = useMemo(() => (
    Array.from({ length: cfg.count }, (_, i) => ({
      x: Math.sin(i * 12.9898) * 11.2,
      z: Math.cos(i * 78.233) * 11.2,
      phase: (i * 0.37) % 1,
      amp: 0.4 + (i % 5) * 0.18,
      s: 0.65 + (i % 4) * 0.2,
    }))
  ), [cfg.count]);

  useFrame(({ clock }) => {
    const g = groupRef.current;
    if (!g) return;
    const t = clock.getElapsedTime();
    g.children.forEach((m, i) => {
      const p = seeds[i];
      if (!p) return;
      const frac = (p.phase + (t * cfg.speed) / cfg.maxY) % 1;
      m.position.x = p.x + Math.sin(t * cfg.drift + i) * p.amp;
      m.position.z = p.z + Math.cos(t * cfg.drift * 0.8 + i) * p.amp;
      m.position.y = 0.3 + frac * cfg.maxY;
      const fade = Math.sin(frac * Math.PI);
      m.scale.setScalar(p.s * fade);
    });
  });

  return (
    <group ref={groupRef}>
      {seeds.map((_, i) => (
        <mesh key={i}>
          <octahedronGeometry args={[cfg.size, 0]} />
          <meshBasicMaterial color={cfg.color} transparent opacity={0.85} />
        </mesh>
      ))}
    </group>
  );
}

// ---------- Biome-Specific Cover Pillars ----------
export function BiomePillar({ biome, x, z, r, idx, theme }) {
  const animRef = useRef();
  const lightRef = useRef();

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (lightRef.current) lightRef.current.intensity = 5.5 + Math.sin(t * 7 + idx * 1.7) * 1.2;
    if (animRef.current) {
      if (biome === 'citadel') {
        animRef.current.position.y = 1.75 + Math.sin(t * 2.2 + idx) * 0.22;
        animRef.current.rotation.y = t * 0.7 + idx;
      } else if (biome === 'meadow') {
        animRef.current.position.y = 2.65 + Math.sin(t * 2.8 + idx) * 0.16;
      } else {
        const s = 0.9 + Math.sin(t * 12 + idx) * 0.16;
        animRef.current.scale.set(s, s * 1.25, s);
      }
    }
  });

  if (biome === 'meadow') {
    // Ancient mossy druid runestone with floating firefly lantern
    return (
      <group position={[x, 0, z]}>
        <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[r * 0.96, r * 1.05, 0.36, 9]} />
          <meshStandardMaterial color="#78716c" roughness={0.92} flatShading />
        </mesh>
        <mesh position={[0, 1.15, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[r * 0.58, r * 0.82, 1.75, 7]} />
          <meshStandardMaterial color="#a8a29e" roughness={0.9} flatShading />
        </mesh>
        <mesh position={[0, 0.55, 0]}>
          <torusGeometry args={[r * 0.76, 0.11, 6, 12]} />
          <meshStandardMaterial color="#4ade80" roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0, 1.35, 0]}>
          <torusGeometry args={[r * 0.62, 0.05, 6, 12]} />
          <meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={1.2} />
        </mesh>
        <mesh ref={animRef} position={[0, 2.65, 0]}>
          <octahedronGeometry args={[0.24, 0]} />
          <meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={2.0} />
        </mesh>
        <pointLight ref={lightRef} position={[0, 2.7, 0]} color="#fde047" intensity={4.5} distance={9} />
      </group>
    );
  }

  if (biome === 'volcano') {
    // Jagged obsidian basalt spire (central crag is a roaring Molten Anvil!)
    const isCenter = Math.hypot(x, z) < 1;
    return (
      <group position={[x, 0, z]}>
        <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[r * 0.92, r * 1.08, 0.5, 7]} />
          <meshStandardMaterial color="#271c19" roughness={0.92} flatShading />
        </mesh>
        <mesh position={[0, isCenter ? 1.55 : 1.35, 0]} castShadow receiveShadow>
          <coneGeometry args={[r * 0.82, isCenter ? 2.6 : 2.2, 6]} />
          <meshStandardMaterial color="#3b2621" roughness={0.88} flatShading />
        </mesh>
        {/* Glowing magma fissures */}
        <mesh position={[0, 0.75, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[r * 0.74, 0.06, 6, 12]} />
          <meshStandardMaterial color="#fb923c" emissive="#ea580c" emissiveIntensity={2.0} />
        </mesh>
        <mesh ref={animRef} position={[0, isCenter ? 2.95 : 2.55, 0]}>
          <coneGeometry args={[isCenter ? 0.45 : 0.3, isCenter ? 1.05 : 0.75, 6]} />
          <meshStandardMaterial color="#fb923c" emissive="#ef4444" emissiveIntensity={2.5} />
        </mesh>
        <pointLight ref={lightRef} position={[0, 3.1, 0]} color="#fb923c" intensity={7} distance={12} />
      </group>
    );
  }

  if (biome === 'citadel') {
    // Levitating Astral Crystal Monolith over a golden rune pedestal
    return (
      <group position={[x, 0, z]}>
        <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[r * 0.88, r * 0.98, 0.32, 8]} />
          <meshStandardMaterial color="#2e1f5e" roughness={0.5} metalness={0.45} flatShading />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.34, 0]}>
          <ringGeometry args={[r * 0.55, r * 0.8, 24]} />
          <meshBasicMaterial color="#fbbf24" transparent opacity={0.85} />
        </mesh>
        <group ref={animRef} position={[0, 1.75, 0]}>
          <mesh scale={[r * 0.55, 1.45, r * 0.55]} castShadow>
            <octahedronGeometry args={[1, 0]} />
            <meshStandardMaterial color="#c084fc" emissive="#7c3aed" emissiveIntensity={1.4} roughness={0.18} metalness={0.35} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0.25, 0]}>
            <torusGeometry args={[r * 0.72, 0.045, 8, 24]} />
            <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={1.2} metalness={0.7} roughness={0.2} />
          </mesh>
        </group>
        <pointLight ref={lightRef} position={[0, 2.4, 0]} color="#c084fc" intensity={5.5} distance={11} />
      </group>
    );
  }

  // Crypt: Tall Gothic Soul Obelisk with flickering blue-violet flame
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
        <boxGeometry args={[r * 1.45, 0.44, r * 1.45]} />
        <meshStandardMaterial color="#475569" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0, 1.55, 0]} castShadow receiveShadow>
        <boxGeometry args={[r * 0.92, 2.35, r * 0.92]} />
        <meshStandardMaterial color={theme.wall} roughness={0.88} flatShading />
      </mesh>
      <mesh position={[0, 2.8, 0]} castShadow>
        <boxGeometry args={[r * 1.15, 0.22, r * 1.15]} />
        <meshStandardMaterial color="#334155" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.55, 0]}>
        <boxGeometry args={[r * 0.98, 0.16, r * 0.98]} />
        <meshStandardMaterial color="#818cf8" emissive="#6366f1" emissiveIntensity={1.4} />
      </mesh>
      <mesh ref={animRef} position={[0, 3.22, 0]}>
        <coneGeometry args={[0.28, 0.72, 6]} />
        <meshStandardMaterial color="#a5b4fc" emissive="#818cf8" emissiveIntensity={2.3} />
      </mesh>
      <pointLight ref={lightRef} position={[0, 3.4, 0]} color="#818cf8" intensity={6} distance={11} />
    </group>
  );
}

// ---------- Interactive Biome Floor Zones ----------
function SunwellPad({ x, z, r }) {
  const ringRef = useRef();
  useFrame(({ clock }) => {
    if (!ringRef.current) return;
    const t = clock.getElapsedTime();
    ringRef.current.rotation.z = t * 0.6;
    const s = 0.94 + Math.sin(t * 3.2) * 0.06;
    ringRef.current.scale.set(s, s, 1);
  });
  return (
    <group position={[x, 0.03, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[r, 32]} />
        <meshBasicMaterial color="#34d399" transparent opacity={0.18} />
      </mesh>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[r - 0.22, r, 32]} />
        <meshBasicMaterial color="#4ade80" transparent opacity={0.85} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[r * 0.45, r * 0.56, 24]} />
        <meshBasicMaterial color="#fef08a" transparent opacity={0.7} />
      </mesh>
      <mesh position={[0, 1.3, 0]}>
        <cylinderGeometry args={[r * 0.55, r * 0.8, 2.6, 16, 1, true]} />
        <meshBasicMaterial color="#6ee7b7" transparent opacity={0.08} side={2} depthWrite={false} />
      </mesh>
    </group>
  );
}

function SanctuaryPad({ x, z, r }) {
  const ref = useRef();
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.z = -clock.getElapsedTime() * 0.45;
  });
  return (
    <group position={[x, 0.03, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[r, 8]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.14} />
      </mesh>
      <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[r - 0.2, r, 8]} />
        <meshBasicMaterial color="#7dd3fc" transparent opacity={0.85} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[r * 0.55, r * 0.64, 8]} />
        <meshBasicMaterial color="#fbbf24" transparent opacity={0.65} />
      </mesh>
    </group>
  );
}

function SpikeGrate({ x, z, r }) {
  return (
    <group position={[x, 0.025, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[r, 16]} />
        <meshStandardMaterial color="#1e1b2e" roughness={0.85} metalness={0.5} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[r - 0.14, r, 24]} />
        <meshBasicMaterial color="#f87171" transparent opacity={0.55} />
      </mesh>
      {[-0.8, -0.4, 0, 0.4, 0.8].map((o) => (
        <mesh key={o} position={[o * r * 0.7, 0.02, 0]}>
          <boxGeometry args={[0.09, 0.03, r * 1.55]} />
          <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.35} />
        </mesh>
      ))}
    </group>
  );
}

function ForgeRing({ x, z, r }) {
  const ref = useRef();
  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.material.opacity = 0.55 + Math.sin(clock.getElapsedTime() * 4.5) * 0.22;
  });
  return (
    <group position={[x, 0.03, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.7, r, 40]} />
        <meshBasicMaterial color="#fb923c" transparent opacity={0.14} />
      </mesh>
      <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[r - 0.22, r, 40]} />
        <meshBasicMaterial color="#f97316" transparent opacity={0.75} />
      </mesh>
    </group>
  );
}

function WarpPortalPad({ x, z, r }) {
  const spinRef = useRef();
  useFrame(({ clock }) => {
    if (spinRef.current) spinRef.current.rotation.z = clock.getElapsedTime() * 1.8;
  });
  return (
    <group position={[x, 0.04, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[r, 28]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.28} />
      </mesh>
      <mesh ref={spinRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[r * 0.65, r, 6]} />
        <meshBasicMaterial color="#e879f9" transparent opacity={0.9} />
      </mesh>
      <mesh position={[0, 1.0, 0]}>
        <cylinderGeometry args={[r * 0.45, r * 0.65, 2.0, 16, 1, true]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.14} side={2} depthWrite={false} />
      </mesh>
    </group>
  );
}

// ---------- Giant Rotating Astrolabe Rings for Astral Citadel ----------
function CitadelAstrolabe() {
  const r1 = useRef();
  const r2 = useRef();
  const r3 = useRef();
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (r1.current) r1.current.rotation.y = t * 0.14;
    if (r2.current) { r2.current.rotation.x = Math.PI / 6 + Math.sin(t * 0.2) * 0.12; r2.current.rotation.z = t * 0.11; }
    if (r3.current) { r3.current.rotation.y = -t * 0.18; r3.current.rotation.x = -Math.PI / 7; }
  });
  return (
    <group position={[0, 8.5, 0]}>
      <mesh ref={r1} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[16.5, 0.22, 8, 64]} />
        <meshStandardMaterial color="#fbbf24" emissive="#d97706" emissiveIntensity={0.65} metalness={0.8} roughness={0.2} />
      </mesh>
      <mesh ref={r2}>
        <torusGeometry args={[19.5, 0.16, 8, 64]} />
        <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.85} metalness={0.5} roughness={0.25} />
      </mesh>
      <mesh ref={r3}>
        <torusGeometry args={[14.2, 0.14, 8, 56]} />
        <meshStandardMaterial color="#c084fc" emissive="#7c3aed" emissiveIntensity={0.75} metalness={0.6} roughness={0.2} />
      </mesh>
    </group>
  );
}

// ---------- Pulsing Molten Lava Sea for Ember Caldera ----------
function VolcanoLavaSea() {
  const matRef = useRef();
  useFrame(({ clock }) => {
    if (matRef.current) matRef.current.emissiveIntensity = 1.25 + Math.sin(clock.getElapsedTime() * 2.2) * 0.3;
  });
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.35, 0]}>
      <circleGeometry args={[110, 48]} />
      <meshStandardMaterial ref={matRef} color="#dc2626" emissive="#ea580c" emissiveIntensity={1.3} roughness={0.4} />
    </mesh>
  );
}

// ---------- 4 Handcrafted Biome Architectures ----------
export function BiomeArchitecture({ biome, theme, cobble }) {
  if (biome === 'meadow') {
    // Sunlit open glade with low garden stone balustrade, timber arches & emerald Sunwells
    return (
      <group>
        {/* Central woven stone compass medallion */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
          <ringGeometry args={[2.3, 2.75, 32]} />
          <meshStandardMaterial color="#e7e0d0" roughness={0.88} />
        </mesh>
        <SunwellPad x={-6.2} z={4.5} r={2.1} />
        <SunwellPad x={6.2} z={-4.5} r={2.1} />

        {/* Scattered wildflower tufts across the sunlit glade */}
        {[
          [-8.5, -7.2, '#f9a8d4'], [-3.2, 7.8, '#fde047'], [7.8, 6.4, '#93c5fd'],
          [8.6, -8.2, '#f9a8d4'], [-9.2, 1.4, '#fde047'], [2.5, -8.8, '#fef08a'],
          [-1.8, 3.2, '#f9a8d4'], [5.2, 2.4, '#fde047'],
        ].map(([fx, fz, col], i) => (
          <group key={i} position={[fx, 0.06, fz]}>
            <mesh position={[0, 0, 0]}><dodecahedronGeometry args={[0.16, 0]} /><meshStandardMaterial color={col} roughness={0.7} /></mesh>
            <mesh position={[0.24, -0.02, 0.14]}><dodecahedronGeometry args={[0.12, 0]} /><meshStandardMaterial color="#ffffff" roughness={0.7} /></mesh>
            <mesh position={[-0.2, -0.02, 0.18]}><dodecahedronGeometry args={[0.11, 0]} /><meshStandardMaterial color={col} roughness={0.7} /></mesh>
          </group>
        ))}

        {/* Low rustic stone border & timber flower arches */}
        {[
          [0, -WALL, 24.4, 0.55], [-WALL, 0, 0.55, 24.4], [WALL, 0, 0.55, 24.4],
          [-7.25, WALL, 10.2, 0.55], [7.25, WALL, 10.2, 0.55],
        ].map(([x, z, w, d], i) => (
          <mesh key={i} position={[x, 0.42, z]} castShadow receiveShadow>
            <boxGeometry args={[w, 0.84, d]} />
            <meshStandardMaterial map={cobble} color="#d6cbb5" roughness={0.92} />
          </mesh>
        ))}

        {/* 4 Timber Garden Pergola Arches on the perimeter */}
        {[
          [0, -WALL, 0],
          [0, WALL, 0],
          [-WALL, 0, Math.PI / 2],
          [WALL, 0, Math.PI / 2],
        ].map(([x, z, ry], i) => (
          <group key={i} position={[x, 0, z]} rotation={[0, ry, 0]}>
            {[-2.1, 2.1].map((px) => (
              <mesh key={px} position={[px, 1.5, 0]} castShadow>
                <boxGeometry args={[0.38, 3.0, 0.38]} />
                <meshStandardMaterial color="#784a2a" roughness={0.88} />
              </mesh>
            ))}
            <mesh position={[0, 3.1, 0]} castShadow>
              <boxGeometry args={[5.0, 0.36, 0.65]} />
              <meshStandardMaterial color="#784a2a" roughness={0.88} />
            </mesh>
            {/* Blossom canopy over each arch */}
            {[-1.5, 0, 1.5].map((bx) => (
              <mesh key={bx} position={[bx, 3.45, 0]} castShadow>
                <dodecahedronGeometry args={[0.58, 0]} />
                <meshStandardMaterial color={i % 2 === 0 ? '#f9a8d4' : '#86efac'} roughness={0.82} flatShading />
              </mesh>
            ))}
          </group>
        ))}
      </group>
    );
  }

  if (biome === 'volcano') {
    // Suspended Obsidian Forge Platform over a pulsing molten lava moat
    return (
      <group>
        <VolcanoLavaSea />
        {/* Thick obsidian cliff rim under the arena platform */}
        <mesh position={[0, -0.55, 0]} receiveShadow>
          <boxGeometry args={[25.4, 1.05, 25.4]} />
          <meshStandardMaterial color="#271c19" roughness={0.95} flatShading />
        </mesh>
        <ForgeRing x={0} z={0} r={3.9} />

        {/* Glowing branching magma fissures across the obsidian arena floor */}
        {[
          [4.8, -5.2, 4.5, 0.16, 0.6], [-5.2, 5.4, 4.8, 0.16, -0.5],
          [-6.4, -7.2, 3.6, 0.14, 1.1], [6.8, 6.2, 3.8, 0.14, -1.2],
        ].map(([cx, cz, len, w, rot], i) => (
          <mesh key={i} position={[cx, 0.02, cz]} rotation={[-Math.PI / 2, 0, rot]}>
            <planeGeometry args={[len, w]} />
            <meshBasicMaterial color="#fb923c" transparent opacity={0.65} />
          </mesh>
        ))}

        {/* Jagged basalt perimeter ridges & glowing iron braziers */}
        {[
          [0, -WALL, 24.8, 0.9], [-WALL, 0, 0.9, 24.8], [WALL, 0, 0.9, 24.8],
          [-7.25, WALL, 10.4, 0.9], [7.25, WALL, 10.4, 0.9],
        ].map(([x, z, w, d], i) => (
          <mesh key={i} position={[x, 0.65, z]} castShadow receiveShadow>
            <boxGeometry args={[w, 1.3, d]} />
            <meshStandardMaterial color="#3b2621" roughness={0.94} flatShading />
          </mesh>
        ))}

        {[[-WALL, -WALL], [WALL, -WALL], [-WALL, WALL], [WALL, WALL]].map(([x, z], i) => (
          <group key={i} position={[x, 0, z]}>
            <mesh position={[0, 2.1, 0]} castShadow>
              <coneGeometry args={[1.65, 4.2, 6]} />
              <meshStandardMaterial color="#2c1d1a" roughness={0.94} flatShading />
            </mesh>
            <mesh position={[0, 4.2, 0]}>
              <coneGeometry args={[0.55, 1.2, 6]} />
              <meshStandardMaterial color="#fb923c" emissive="#ef4444" emissiveIntensity={2.2} />
            </mesh>
          </group>
        ))}
      </group>
    );
  }

  if (biome === 'citadel') {
    // Floating Starlight Observatory with golden astrolabe rings & linked Warp Portals
    return (
      <group>
        <CitadelAstrolabe />
        {/* Gold inlaid celestial constellation rings on the observatory floor */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
          <ringGeometry args={[5.4, 5.65, 48]} />
          <meshBasicMaterial color="#fbbf24" transparent opacity={0.45} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
          <ringGeometry args={[9.4, 9.65, 64]} />
          <meshBasicMaterial color="#c084fc" transparent opacity={0.45} />
        </mesh>

        {/* Linked Astral Warp Portals */}
        <WarpPortalPad x={-8.5} z={0} r={1.4} />
        <WarpPortalPad x={8.5} z={0} r={1.4} />

        {/* Floating crystalline border pylons with glowing energy rail */}
        {[[-WALL, -WALL], [WALL, -WALL], [-WALL, WALL], [WALL, WALL], [0, -WALL], [-WALL, 0], [WALL, 0]].map(([x, z], i) => (
          <group key={i} position={[x, 0, z]}>
            <mesh position={[0, 1.6, 0]} castShadow>
              <cylinderGeometry args={[0.45, 0.72, 3.2, 6]} />
              <meshStandardMaterial color="#312066" metalness={0.5} roughness={0.35} flatShading />
            </mesh>
            <mesh position={[0, 3.6, 0]}>
              <octahedronGeometry args={[0.62, 0]} />
              <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.8} />
            </mesh>
          </group>
        ))}
        {[
          [0, -WALL, 24.6, 0.14], [-WALL, 0, 0.14, 24.6], [WALL, 0, 0.14, 24.6],
          [-7.25, WALL, 10.2, 0.14], [7.25, WALL, 10.2, 0.14],
        ].map(([x, z, w, d], i) => (
          <mesh key={i} position={[x, 1.15, z]}>
            <boxGeometry args={[w, 0.12, d]} />
            <meshBasicMaterial color="#a855f7" transparent opacity={0.65} />
          </mesh>
        ))}
      </group>
    );
  }

  // Shadow Crypt: Gothic sunken catacomb with Sanctuary circle, iron Spike Grates & Soul Bell Towers
  return (
    <group>
      <SanctuaryPad x={0} z={0} r={2.5} />
      <SpikeGrate x={0} z={-5.2} r={1.8} />
      <SpikeGrate x={0} z={5.2} r={1.8} />

      {[
        [0, -WALL, 25, 0.85], [-WALL, 0, 0.85, 25], [WALL, 0, 0.85, 25],
        [-7.25, WALL, 10.5, 0.85], [7.25, WALL, 10.5, 0.85],
      ].map(([x, z, w, d], i) => (
        <mesh key={i} position={[x, 0.95, z]} castShadow receiveShadow>
          <boxGeometry args={[w, 1.9, d]} />
          <meshStandardMaterial map={cobble} color={theme.wall} roughness={0.9} />
        </mesh>
      ))}
      {[[-WALL, -WALL], [WALL, -WALL], [-WALL, WALL], [WALL, WALL]].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 1.8, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[1.2, 1.4, 3.6, 8]} />
            <meshStandardMaterial color={theme.wall} roughness={0.9} flatShading />
          </mesh>
          <mesh position={[0, 4.7, 0]} castShadow>
            <coneGeometry args={[1.55, 2.4, 8]} />
            <meshStandardMaterial color={theme.roof} roughness={0.78} flatShading />
          </mesh>
          <mesh position={[0, 2.5, 0]}>
            <boxGeometry args={[2.55, 0.45, 0.14]} />
            <meshStandardMaterial color="#a5b4fc" emissive="#6366f1" emissiveIntensity={1.3} />
          </mesh>
        </group>
      ))}
      {/* South Gothic Portal Gate */}
      <group position={[0, 0, WALL]}>
        {[-1.9, 1.9].map((x) => (
          <mesh key={x} position={[x, 1.25, 0]} castShadow><boxGeometry args={[0.85, 2.5, 1.0]} /><meshStandardMaterial color="#1e293b" roughness={0.85} /></mesh>
        ))}
        <mesh position={[0, 2.65, 0]} castShadow><boxGeometry args={[4.7, 0.5, 1.1]} /><meshStandardMaterial color="#0f172a" roughness={0.85} /></mesh>
        <mesh position={[0, 1.2, 0.2]}>
          <planeGeometry args={[3, 2.4]} />
          <meshBasicMaterial color="#4f46e5" transparent opacity={0.45} />
        </mesh>
      </group>
    </group>
  );
}
