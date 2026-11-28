// Fantasy Paris landmarks and its townsfolk, built from primitives. Positions match server/paris.js and server/collision.js.
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { KayKitBody } from './KayKitBody.jsx';
import { Barbell, FlowerLotus, Heart, MapPin, Sneaker, Storefront } from '@phosphor-icons/react';
import { GearIcon } from './icons.jsx';

const IRON = '#7a5a43'; // Eiffel bronze
const STONE = '#e8dcc4'; // Paris limestone
const ZINC = '#66788a'; // Haussmann roofs
const UP = new THREE.Vector3(0, 1, 0);

// A straight girder between two points.
function Beam({ from, to, w = 0.3, color = IRON }) {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const dir = b.clone().sub(a);
  const len = dir.length();
  const quat = new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize());
  return (
    <mesh position={a.add(b).multiplyScalar(0.5)} quaternion={quat} castShadow>
      <boxGeometry args={[w, len, w]} />
      <meshStandardMaterial color={color} metalness={0.35} roughness={0.6} />
    </mesh>
  );
}

const LEGS = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
const FACES = LEGS.map((l, i) => [l, LEGS[(i + 1) % 4]]);

// ---------- Eiffel Tower over the Champ de Mars, home of the Seine Run Club ----------
export function EiffelTower({ position = [-33, 0, 2] }) {
  const beacon = useRef();
  useFrame(({ clock }) => { if (beacon.current) beacon.current.rotation.y = clock.getElapsedTime() * 1.4; });
  const at = (s, y) => s * (y <= 5.2 ? 3.3 - (1.55 * y) / 5.2 : 1.75 - (0.9 * (y - 5.2)) / 6.2);
  return (
    <group position={position}>
      {LEGS.map(([sx, sz]) => (
        <group key={`${sx}${sz}`}>
          <Beam from={[sx * 3.3, 0, sz * 3.3]} to={[sx * 1.75, 5.2, sz * 1.75]} w={0.62} />
          <Beam from={[sx * 1.75, 5.2, sz * 1.75]} to={[sx * 0.85, 11.4, sz * 0.85]} w={0.4} />
        </group>
      ))}
      {/* lattice cross-bracing on every face */}
      {FACES.map(([[ax, az], [bx, bz]], i) => (
        <group key={i}>
          {[[0, 5.2], [5.2, 11.4]].map(([y0, y1]) => (
            <group key={y0}>
              <Beam from={[at(ax, y0), y0, at(az, y0)]} to={[at(bx, y1), y1, at(bz, y1)]} w={0.1} />
              <Beam from={[at(bx, y0), y0, at(bz, y0)]} to={[at(ax, y1), y1, at(az, y1)]} w={0.1} />
            </group>
          ))}
        </group>
      ))}
      {/* the four great arches at the base */}
      {[[0, 2.62, 0], [0, -2.62, 0], [2.62, 0, Math.PI / 2], [-2.62, 0, Math.PI / 2]].map(([x, z, ry], i) => (
        <mesh key={i} position={[x, 1.25, z]} rotation={[0, ry, 0]}>
          <torusGeometry args={[2.05, 0.16, 6, 18, Math.PI]} />
          <meshStandardMaterial color={IRON} metalness={0.35} roughness={0.6} />
        </mesh>
      ))}
      <mesh position={[0, 5.2, 0]} castShadow><boxGeometry args={[4.4, 0.45, 4.4]} /><meshStandardMaterial color={IRON} metalness={0.35} roughness={0.6} /></mesh>
      <mesh position={[0, 5.48, 0]}><boxGeometry args={[4.6, 0.08, 4.6]} /><meshStandardMaterial color="#ffd166" emissive="#f59e0b" emissiveIntensity={0.6} /></mesh>
      <mesh position={[0, 11.4, 0]} castShadow><boxGeometry args={[2.1, 0.35, 2.1]} /><meshStandardMaterial color={IRON} metalness={0.35} roughness={0.6} /></mesh>
      <mesh position={[0, 15.95, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <cylinderGeometry args={[0.3, 1.2, 9.1, 4]} /><meshStandardMaterial color={IRON} metalness={0.35} roughness={0.6} />
      </mesh>
      <mesh position={[0, 15.95, 0]} rotation={[0, Math.PI / 4, 0]}>
        <cylinderGeometry args={[0.32, 1.23, 9.1, 4, 9, true]} /><meshBasicMaterial color="#4a3426" wireframe />
      </mesh>
      <mesh position={[0, 20.8, 0]}><boxGeometry args={[0.8, 0.6, 0.8]} /><meshStandardMaterial color={IRON} /></mesh>
      <mesh position={[0, 22.4, 0]}><cylinderGeometry args={[0.05, 0.07, 2.6, 6]} /><meshStandardMaterial color="#9ca3af" /></mesh>
      <group ref={beacon} position={[0, 21.3, 0]}>
        <mesh position={[1.6, 0, 0]}><boxGeometry args={[3, 0.08, 0.08]} /><meshBasicMaterial color="#fff3b0" transparent opacity={0.55} /></mesh>
        <mesh><sphereGeometry args={[0.25, 10, 10]} /><meshBasicMaterial color="#fff3b0" /></mesh>
      </group>
      <Html zIndexRange={[3, 0]} position={[0, 7.4, 0]} center>
        <div className="world-tag landmark-tag"><MapPin size={13} weight="fill" /> Eiffel Tower · Champ de Mars</div>
      </Html>
    </group>
  );
}

// The Champ de Mars lawn and the Run Club's loop around it.
export function ChampDeMars() {
  return (
    <group position={[-24, 0, 2]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, 0]} receiveShadow>
        <planeGeometry args={[15, 9]} />
        <meshStandardMaterial color="#6fb052" roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} scale={[1, 0.6, 1]}>
        <ringGeometry args={[5.6, 6.4, 48]} />
        <meshStandardMaterial color="#c9a57a" roughness={0.95} />
      </mesh>
      <Html zIndexRange={[3, 0]} position={[0, 0.6, 4.8]} center>
        <div className="world-tag gather-tag"><Sneaker size={13} weight="fill" /> Seine Run Club · any pace</div>
      </Html>
    </group>
  );
}

// ---------- Notre-Dame and the breath circle on its parvis (Père Anselme) ----------
export function NotreDame({ position = [6, 0, 33.5] }) {
  const glow = useRef();
  useFrame(({ clock }) => { if (glow.current) glow.current.material.opacity = 0.55 + Math.sin(clock.getElapsedTime() * 1.2) * 0.2; });
  const stone = <meshStandardMaterial color={STONE} roughness={0.85} />;
  const lead = <meshStandardMaterial color="#56667a" roughness={0.7} metalness={0.2} flatShading />;
  return (
    <group position={position}>
      {/* west facade and its twin flat-topped towers */}
      <mesh position={[0, 3, -3.9]} castShadow receiveShadow><boxGeometry args={[5.2, 6, 1.2]} />{stone}</mesh>
      {[-1.75, 1.75].map((x) => (
        <group key={x}>
          <mesh position={[x, 7.6, -3.9]} castShadow><boxGeometry args={[1.7, 3.2, 1.4]} />{stone}</mesh>
          <mesh position={[x, 9.28, -3.9]}><boxGeometry args={[1.85, 0.16, 1.55]} /><meshStandardMaterial color="#cfc2a6" /></mesh>
          {[-0.4, 0.4].map((wx) => (
            <mesh key={wx} position={[x + wx, 7.7, -4.61]}><boxGeometry args={[0.28, 1.6, 0.04]} /><meshStandardMaterial color="#2b2f45" /></mesh>
          ))}
        </group>
      ))}
      <mesh position={[0, 6.35, -3.9]}><boxGeometry args={[1.8, 0.7, 0.9]} />{stone}</mesh>
      {/* rose window */}
      <mesh position={[0, 4.2, -4.52]}><circleGeometry args={[0.85, 24]} /><meshStandardMaterial color="#7c6cf0" emissive="#5b4bd6" emissiveIntensity={0.9} /></mesh>
      <mesh position={[0, 4.2, -4.53]}><torusGeometry args={[0.9, 0.08, 6, 24]} /><meshStandardMaterial color="#bfb193" /></mesh>
      <mesh position={[0, 2.55, -4.52]}><boxGeometry args={[5.2, 0.14, 0.05]} /><meshStandardMaterial color="#cfc2a6" /></mesh>
      {/* three portals */}
      {[-1.6, 0, 1.6].map((x) => (
        <group key={x} position={[x, 0, -4.52]}>
          <mesh position={[0, 0.85, 0]}><boxGeometry args={[0.9, 1.7, 0.05]} /><meshStandardMaterial color="#3b2f2a" /></mesh>
          <mesh position={[0, 1.7, 0]}><circleGeometry args={[0.45, 14, 0, Math.PI]} /><meshStandardMaterial color="#3b2f2a" /></mesh>
        </group>
      ))}
      {/* nave, transept, apse, spire */}
      <mesh position={[0, 2.3, 0.6]} castShadow receiveShadow><boxGeometry args={[3.6, 4.6, 7.6]} />{stone}</mesh>
      <mesh position={[0, 5.7, 0.6]} rotation={[-Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[2.19, 2.19, 7.6, 3]} />{lead}</mesh>
      <mesh position={[0, 2.1, 1.2]} castShadow><boxGeometry args={[6, 4.2, 1.6]} />{stone}</mesh>
      <mesh position={[0, 5.3, 1.2]} rotation={[-Math.PI / 2, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[1.25, 1.25, 6, 3]} />{lead}</mesh>
      <mesh position={[0, 2.3, 4.4]} castShadow><cylinderGeometry args={[1.8, 1.8, 4.6, 16, 1, false, -Math.PI / 2, Math.PI]} />{stone}</mesh>
      <mesh position={[0, 9.7, 1.2]} castShadow><coneGeometry args={[0.32, 4.2, 8]} /><meshStandardMaterial color="#475569" metalness={0.3} /></mesh>
      {/* flying buttresses */}
      {[-1, 1].map((sx) => [-2, 0, 2.6, 4].map((z) => (
        <group key={`${sx}${z}`}>
          <Beam from={[sx * 1.8, 4.2, z]} to={[sx * 2.9, 1.4, z]} w={0.2} color="#d6c9ad" />
          <mesh position={[sx * 2.9, 1.2, z]} castShadow><boxGeometry args={[0.36, 2.4, 0.36]} />{stone}</mesh>
        </group>
      )))}
      <pointLight position={[0, 4.2, -6]} color="#a78bfa" intensity={4} distance={9} />

      {/* the parvis and its breath circle */}
      <group position={[0, 0, -7.7]}>
        <mesh position={[0, 0.04, 0]} receiveShadow><cylinderGeometry args={[2.8, 2.9, 0.08, 32]} /><meshStandardMaterial color="#d9d2c3" roughness={0.9} /></mesh>
        <mesh ref={glow} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.09, 0]}>
          <ringGeometry args={[1.6, 2.2, 40]} /><meshBasicMaterial color="#a78bfa" transparent opacity={0.6} />
        </mesh>
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2;
          return (
            <group key={i} position={[Math.cos(a) * 2.55, 0.08, Math.sin(a) * 2.55]}>
              <mesh position={[0, 0.18, 0]}><cylinderGeometry args={[0.06, 0.06, 0.36, 8]} /><meshStandardMaterial color="#f8f1e0" /></mesh>
              <mesh position={[0, 0.42, 0]}><sphereGeometry args={[0.06, 8, 8]} /><meshBasicMaterial color="#ffd166" /></mesh>
            </group>
          );
        })}
        <pointLight position={[0, 1.2, 0]} color="#ffd9a0" intensity={3} distance={7} />
        <Html zIndexRange={[3, 0]} position={[0, 0.5, 3.2]} center>
          <div className="world-tag gather-tag"><FlowerLotus size={13} weight="fill" /> Breath circle · Notre-Dame</div>
        </Html>
      </group>
    </group>
  );
}

// ---------- Arc de Triomphe and Maître Bastien's strength yard ----------
export function ArcDeTriomphe({ position = [22, 0, 5.8] }) {
  const flag = useRef();
  useFrame(({ clock }) => { if (flag.current) flag.current.rotation.x = Math.sin(clock.getElapsedTime() * 1.3) * 0.06; });
  const stone = <meshStandardMaterial color={STONE} roughness={0.85} />;
  return (
    <group position={position}>
      {[-2.2, 2.2].map((x) => (
        <group key={x}>
          <mesh position={[x, 3, 0]} castShadow receiveShadow><boxGeometry args={[1.8, 6, 3]} />{stone}</mesh>
          {[-1.53, 1.53].map((z) => (
            <mesh key={z} position={[x, 2.2, z]}><boxGeometry args={[1.2, 1.7, 0.05]} /><meshStandardMaterial color="#d4c6a8" /></mesh>
          ))}
        </group>
      ))}
      <mesh position={[0, 5.5, 0]} castShadow><boxGeometry args={[2.6, 1, 3]} />{stone}</mesh>
      <mesh position={[0, 6.05, 0]}><boxGeometry args={[6.7, 0.2, 3.4]} /><meshStandardMaterial color="#d4c6a8" /></mesh>
      <mesh position={[0, 6.85, 0]} castShadow><boxGeometry args={[6.4, 1.6, 3.2]} />{stone}</mesh>
      <mesh position={[0, 7.72, 0]}><boxGeometry args={[6.7, 0.16, 3.5]} /><meshStandardMaterial color="#d4c6a8" /></mesh>
      {[-1.52, 1.52].map((z) => (
        <mesh key={z} position={[0, 3.7, z]}><torusGeometry args={[1.3, 0.13, 6, 18, Math.PI]} /><meshStandardMaterial color="#d4c6a8" /></mesh>
      ))}
      {/* the tricolore hanging inside the arch */}
      <group ref={flag} position={[0, 4.9, 0]}>
        {[['#1d4ed8', -0.8], ['#f8fafc', 0], ['#dc2626', 0.8]].map(([c, x]) => (
          <mesh key={c} position={[x, -1.4, 0]}><planeGeometry args={[0.8, 2.8]} /><meshStandardMaterial color={c} side={THREE.DoubleSide} /></mesh>
        ))}
      </group>
      <mesh position={[0, 0.22, 0]}><coneGeometry args={[0.16, 0.45, 8]} /><meshBasicMaterial color="#fb923c" /></mesh>
      <pointLight position={[0, 0.8, 0]} color="#fb923c" intensity={2.5} distance={6} />
      {/* strength yard: training dummies and a squat rack positioned cleanly on the north/west plaza */}
      {[[-4.4, -2.0], [-2.8, -3.4]].map(([dx, dz], i) => (
        <group key={i} position={[dx, 0, dz]}>
          <mesh position={[0, 0.9, 0]} castShadow><cylinderGeometry args={[0.1, 0.12, 1.8, 8]} /><meshStandardMaterial color="#78350f" /></mesh>
          <mesh position={[0, 1.25, 0]} castShadow><cylinderGeometry args={[0.28, 0.24, 0.72, 10]} /><meshStandardMaterial color="#d6b98c" /></mesh>
          <mesh position={[0, 1.35, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.07, 0.07, 1.2, 6]} /><meshStandardMaterial color="#78350f" /></mesh>
          <mesh position={[0, 1.8, 0]} castShadow><sphereGeometry args={[0.22, 10, 10]} /><meshStandardMaterial color="#d6b98c" /></mesh>
        </group>
      ))}
      <group position={[0.4, 0, -3.6]}>
        {[-0.7, 0.7].map((x) => <mesh key={x} position={[x, 0.7, 0]} castShadow><boxGeometry args={[0.1, 1.4, 0.1]} /><meshStandardMaterial color="#334155" /></mesh>)}
        <mesh position={[0, 1.2, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.04, 0.04, 2, 6]} /><meshStandardMaterial color="#9ca3af" metalness={0.7} /></mesh>
        {[-0.85, 0.85].map((x) => <mesh key={x} position={[x, 1.2, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.28, 0.28, 0.08, 14]} /><meshStandardMaterial color="#1f2937" /></mesh>)}
      </group>
      <Html zIndexRange={[3, 0]} position={[0, 8.6, 0]} center>
        <div className="world-tag landmark-tag"><Barbell size={13} weight="fill" /> Arc de Triomphe · Strength yard</div>
      </Html>
    </group>
  );
}

// ---------- The Louvre pyramid: Madame Colette's Boutique ----------
export function LouvrePyramid({ position = [20, 0, -16] }) {
  const glass = <meshStandardMaterial color="#b9e2ff" transparent opacity={0.5} metalness={0.6} roughness={0.08} />;
  return (
    <group position={position}>
      <mesh position={[0, 0.02, 0]} receiveShadow><boxGeometry args={[13.2, 0.04, 12.2]} /><meshStandardMaterial color="#e6dcc8" roughness={0.88} /></mesh>
      <mesh position={[0, 1.7, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[3.3, 3.4, 4]} />{glass}</mesh>
      <mesh position={[0, 1.7, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[3.32, 3.42, 4, 7, true]} /><meshBasicMaterial color="#e2e8f0" wireframe /></mesh>
      {[[-4.3, -1.2], [4.3, -1.2], [0, -4.3]].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, 0.45, z]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[0.9, 0.9, 4]} />{glass}</mesh>
      ))}
      {/* Symmetrical stone-rimmed Cour Napoléon reflecting pools */}
      {[-4.0, 4.0].map((x) => (
        <group key={x} position={[x, 0, 3.6]}>
          <mesh position={[0, 0.07, 0]} receiveShadow><boxGeometry args={[3.3, 0.14, 2.3]} /><meshStandardMaterial color="#d6cbb8" roughness={0.88} /></mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.15, 0]}><planeGeometry args={[2.9, 1.9]} /><meshStandardMaterial color="#4bb5c9" metalness={0.28} roughness={0.14} /></mesh>
        </group>
      ))}
      {/* Madame Colette's green Morris column placed cleanly at the courtyard entrance corner */}
      <group position={[-6.0, 0, 5.4]}>
        <mesh position={[0, 1.3, 0]} castShadow><cylinderGeometry args={[0.55, 0.6, 2.6, 16]} /><meshStandardMaterial color="#2f6b4f" roughness={0.6} /></mesh>
        <mesh position={[0, 1.4, 0]}><cylinderGeometry args={[0.57, 0.57, 1.3, 16, 1, true]} /><meshStandardMaterial color="#f5d0a9" /></mesh>
        <mesh position={[0, 2.75, 0]}><sphereGeometry args={[0.6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#2f6b4f" /></mesh>
      </group>
      <pointLight position={[0, 2, 0]} color="#e0f2fe" intensity={3} distance={8} />
      <Html zIndexRange={[3, 0]} position={[0, 4.4, 0]} center>
        <div className="world-tag landmark-tag"><Storefront size={13} weight="fill" /> Louvre Boutique · spend Écus</div>
      </Html>
    </group>
  );
}

// ---------- Alan HQ by the canal: Mo pins today's Quests here. Its balconies and roof terrace are climbable. ----------
export function AlanHq({ position = [-16, 0, -15] }) {
  const banner = useRef();
  useFrame(({ clock }) => { if (banner.current) banner.current.rotation.y = Math.sin(clock.getElapsedTime() * 2) * 0.15; });
  const ledges = [[0, 2.8, 1.25, 2.3, 1.8], [2.9, 0, 2.75, 1.8, 2.3], [0, -2.8, 4.35, 2.3, 1.8]];
  return (
    <group position={position}>
      <mesh position={[0, 2.92, 0]} castShadow receiveShadow><cylinderGeometry args={[2.3, 2.4, 5.85, 8]} /><meshStandardMaterial color="#efe6d2" roughness={0.85} /></mesh>
      {[1.5, 3.1, 4.65].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <cylinderGeometry args={[2.34, 2.42, 0.62, 8, 1, true]} />
          <meshStandardMaterial color="#2e2a6b" emissive="#4c44e0" emissiveIntensity={0.45} roughness={0.3} />
        </mesh>
      ))}
      <mesh position={[0, 5.95, 0]}><cylinderGeometry args={[2.5, 2.5, 0.2, 8]} /><meshStandardMaterial color="#ddd2bb" /></mesh>
      <mesh position={[0, 6.25, 0]} rotation={[-Math.PI / 2, 0, 0]}><torusGeometry args={[2.35, 0.07, 6, 8]} /><meshStandardMaterial color="#1f2937" /></mesh>
      {/* roof garden */}
      {[[-1, -0.6], [0.9, 0.8], [0.2, -1.3]].map(([x, z], i) => (
        <mesh key={i} position={[x, 6.4, z]} castShadow><sphereGeometry args={[0.42, 10, 8]} /><meshStandardMaterial color="#4d9a4a" flatShading /></mesh>
      ))}
      <mesh position={[-1.4, 7.3, 0.9]}><cylinderGeometry args={[0.05, 0.05, 2.6, 6]} /><meshStandardMaterial color="#9ca3af" /></mesh>
      <group ref={banner} position={[-1.4, 8.2, 0.9]}>
        <mesh position={[0.5, 0, 0]}><planeGeometry args={[1, 0.65]} /><meshStandardMaterial color="#4c44e0" side={THREE.DoubleSide} /></mesh>
      </group>
      {/* balconies with wrought-iron rails and stone corbel supports (the climb route) */}
      {ledges.map(([x, z, y, w, d], i) => (
        <group key={i} position={[x, y, z]}>
          <mesh position={[0, -0.09, 0]} castShadow><boxGeometry args={[w, 0.18, d]} /><meshStandardMaterial color="#ddd2bb" /></mesh>
          <mesh position={[-x * 0.22, -0.34, -z * 0.22]} castShadow><boxGeometry args={[w * 0.55, 0.34, d * 0.55]} /><meshStandardMaterial color="#cfc3ab" /></mesh>
          <mesh position={[x ? Math.sign(x) * (w / 2 - 0.04) : 0, 0.25, z ? Math.sign(z) * (d / 2 - 0.04) : 0]}>
            <boxGeometry args={[x ? 0.06 : w, 0.5, z ? 0.06 : d]} /><meshStandardMaterial color="#1f2937" />
          </mesh>
        </group>
      ))}
      <mesh position={[1.62, 0.9, 1.62]} rotation={[0, Math.PI / 4, 0]}><boxGeometry args={[1.1, 1.8, 0.1]} /><meshStandardMaterial color="#4c44e0" /></mesh>
      <Html zIndexRange={[3, 0]} position={[0, 9.2, 0]} center>
        <div className="world-tag alan-tag"><Heart size={13} weight="fill" /> Alan HQ · Today's Quests</div>
      </Html>
    </group>
  );
}

// Canal Saint-Martin beside Alan HQ: flows from the northern horizon, under its green iron footbridge (z -15),
// and enters a Parisian vaulted limestone canal tunnel (Voûte du Canal) at z -6 so no water ends abruptly in grass.
export function Canal() {
  const water = <meshStandardMaterial color="#2f93a8" metalness={0.2} roughness={0.18} />;
  return (
    <group position={[-22.5, 0, 0]}>
      {/* Continuous water from north horizon (z=-120) to footbridge (z=-16) and lock tunnel (z=-6) */}
      <mesh position={[0, 0.03, -68]}><boxGeometry args={[2.2, 0.05, 104]} />{water}</mesh>
      <mesh position={[0, 0.03, -10]}><boxGeometry args={[2.2, 0.05, 8]} />{water}</mesh>
      {/* Continuous limestone canal embankments */}
      {[-1.2, 1.2].map((x) => (
        <mesh key={x} position={[x, 0.09, -63]}><boxGeometry args={[0.26, 0.18, 114]} /><meshStandardMaterial color="#d6cbb8" roughness={0.9} /></mesh>
      ))}
      {/* Green iron Parisian footbridge at z = -15 */}
      <mesh position={[0, 0.07, -15]}><boxGeometry args={[2.8, 0.12, 2.2]} /><meshStandardMaterial color="#dfd4be" roughness={0.88} /></mesh>
      {[-1, 1].map((z) => (
        <mesh key={z} position={[0, 0.22, -15 + z * 1.0]}><torusGeometry args={[1.5, 0.06, 6, 16, Math.PI]} /><meshStandardMaterial color="#1f4d3a" /></mesh>
      ))}
      {/* Voûte du Canal Saint-Martin: vaulted stone tunnel portal where the canal passes underground */}
      <group position={[0, 0, -5.8]}>
        <mesh position={[-1.35, 0.9, 0]} castShadow><boxGeometry args={[0.55, 1.8, 1.2]} /><meshStandardMaterial color="#cfc3ab" roughness={0.9} /></mesh>
        <mesh position={[1.35, 0.9, 0]} castShadow><boxGeometry args={[0.55, 1.8, 1.2]} /><meshStandardMaterial color="#cfc3ab" roughness={0.9} /></mesh>
        <mesh position={[0, 1.65, 0]} castShadow><boxGeometry args={[3.3, 0.55, 1.25]} /><meshStandardMaterial color="#d8cdb6" roughness={0.88} /></mesh>
        <mesh position={[0, 0.72, 0.1]}><boxGeometry args={[2.2, 1.4, 0.4]} /><meshStandardMaterial color="#0f172a" roughness={0.95} /></mesh>
      </group>
    </group>
  );
}

// ---------- Sacré-Cœur on Montmartre, seen beyond the north boulevards ----------
export function SacreCoeur({ position = [0, 0, -70] }) {
  const white = <meshStandardMaterial color="#f7f3ea" roughness={0.7} />;
  return (
    <group position={position}>
      <mesh position={[0, -3, 0]} scale={[26, 10, 16]}><sphereGeometry args={[1, 18, 10]} /><meshStandardMaterial color="#4f8c42" roughness={0.95} flatShading /></mesh>
      <group position={[0, 6.4, 0]} scale={1.4}>
        <mesh position={[0, 1.5, 0]}><boxGeometry args={[5, 3, 4]} />{white}</mesh>
        <mesh position={[0, 3.8, 0]}><cylinderGeometry args={[1.35, 1.35, 1.6, 16]} />{white}</mesh>
        <mesh position={[0, 4.6, 0]} scale={[1, 1.35, 1]}><sphereGeometry args={[1.45, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />{white}</mesh>
        <mesh position={[0, 6.8, 0]}><cylinderGeometry args={[0.25, 0.3, 0.7, 10]} />{white}</mesh>
        {[[-1.9, -1.4], [1.9, -1.4], [-1.9, 1.4], [1.9, 1.4]].map(([x, z]) => (
          <group key={`${x}${z}`} position={[x, 3, z]}>
            <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.5, 0.5, 0.6, 12]} />{white}</mesh>
            <mesh position={[0, 0.6, 0]} scale={[1, 1.4, 1]}><sphereGeometry args={[0.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />{white}</mesh>
          </group>
        ))}
        <mesh position={[0, 3.6, 2.6]}><boxGeometry args={[1, 4.2, 1]} />{white}</mesh>
      </group>
    </group>
  );
}

// ---------- Haussmann skyline: cream stone, iron balconies, zinc mansards, all around town ----------
function makeFacadeTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ece1cb';
  ctx.fillRect(0, 0, 128, 128);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      ctx.fillStyle = row === 0 ? '#5b4636' : '#36425a';
      ctx.fillRect(10 + col * 30, 12 + row * 29, 14, 20);
    }
    ctx.fillStyle = '#2b2b2b';
    if (row === 1 || row === 3) ctx.fillRect(4, 32 + row * 29, 120, 2.5); // continuous iron balconies
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function ParisSkyline() {
  const tex = useMemo(() => makeFacadeTexture(), []);
  const blocks = useMemo(() => {
    const list = [];
    const n = 40;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      if (Math.abs(a - Math.PI * 1.5) < 0.22) continue; // leave the view north to Sacré-Cœur open
      const r = 61 + (i % 3) * 3;
      list.push({ a, x: Math.cos(a) * r, z: Math.sin(a) * r, w: 8 + (i % 4), h: 6.5 + ((i * 7) % 4) });
    }
    return list;
  }, []);
  return (
    <group>
      {blocks.map((b, i) => (
        <group key={i} position={[b.x, 0, b.z]} rotation={[0, Math.PI / 2 - b.a, 0]}>
          <mesh position={[0, b.h / 2, 0]}>
            <boxGeometry args={[b.w, b.h, 6]} />
            <meshStandardMaterial map={tex} roughness={0.9} />
          </mesh>
          <mesh position={[0, b.h + 1.1, 0]} rotation={[0, Math.PI / 4, 0]} scale={[b.w / 1.414, 2.2, 6 / 1.414]}>
            <cylinderGeometry args={[0.72, 1, 1, 4]} />
            <meshStandardMaterial color={ZINC} roughness={0.6} metalness={0.3} flatShading />
          </mesh>
          <mesh position={[b.w * 0.25, b.h + 2.4, 0]}><boxGeometry args={[0.6, 1.2, 0.6]} /><meshStandardMaterial color="#b4553a" /></mesh>
        </group>
      ))}
    </group>
  );
}

// ---------- Floating 3D Golden Exclamation Quest Marker (!) ----------
export function QuestMarker3D({ y = 3.25 }) {
  const ref = useRef();
  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.elapsedTime;
    ref.current.position.y = y + Math.sin(t * 4.2) * 0.16;
    ref.current.rotation.y = t * 1.8;
  });
  return (
    <group ref={ref} position={[0, y, 0]}>
      {/* Vertical bar of the ! */}
      <mesh position={[0, 0.34, 0]}>
        <cylinderGeometry args={[0.11, 0.06, 0.56, 8]} />
        <meshStandardMaterial color="#facc15" emissive="#f59e0b" emissiveIntensity={1.2} roughness={0.25} metalness={0.3} />
      </mesh>
      {/* Dot of the ! */}
      <mesh position={[0, -0.08, 0]}>
        <sphereGeometry args={[0.1, 10, 10]} />
        <meshStandardMaterial color="#facc15" emissive="#f59e0b" emissiveIntensity={1.2} roughness={0.25} metalness={0.3} />
      </mesh>
      <pointLight position={[0, 0.2, 0]} color="#fbbf24" intensity={3.5} distance={6} />
    </group>
  );
}

// ---------- Townsfolk: each NPC walks its routine (server/town.js) and says what it's doing ----------
function Townsperson({ id, npc, onTalk, highlighted = false }) {
  const ref = useRef();
  const motion = useRef({ speed: 0, air: false, hitT: 0, down: false });
  const placed = useRef(false);
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    if (!placed.current) { g.position.set(npc.x, 0, npc.z); placed.current = true; }
    const dx = npc.x - g.position.x;
    const dz = npc.z - g.position.z;
    const k = Math.min(1, dt * 8);
    g.position.x += dx * k;
    g.position.z += dz * k;
    const v = dt > 0 ? (Math.hypot(dx, dz) * k) / dt : 0;
    motion.current.speed = motion.current.speed * 0.85 + v * 0.15;
    if (Math.hypot(dx, dz) > 0.02) {
      const diff = ((Math.atan2(dx, dz) - g.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      g.rotation.y += diff * (1 - Math.exp(-10 * dt));
    }
  });
  const look = { model: npc.model, weapon: npc.weapon, shield: npc.shield, head: npc.head, cape: npc.cape, meditating: npc.sitting };
  const talk = (e) => { e?.stopPropagation?.(); onTalk?.(id); };
  return (
    <group ref={ref} onClick={talk}>
      <KayKitBody hero={look} motion={motion} />
      {highlighted && <QuestMarker3D y={npc.sitting ? 2.55 : 3.15} />}
      <Html zIndexRange={[3, 0]} position={[0, npc.sitting ? 1.7 : 2.3, 0]} center>
        <div className={`world-tag npc-tag${highlighted ? ' quest-highlight' : ''}`} style={{ '--npc': npc.color }} onClick={talk}>
          {highlighted && <span className="quest-bang" aria-hidden="true">!</span>}
          <b><GearIcon name={npc.icon} size={13} /> {npc.name}</b>
          <small>{highlighted ? 'Click to talk' : npc.doing}</small>
        </div>
      </Html>
    </group>
  );
}

export function Townsfolk({ npcs = {}, onTalk, highlightNpc = null }) {
  return Object.entries(npcs).map(([id, n]) => (
    <Townsperson key={id} id={id} npc={n} onTalk={onTalk} highlighted={highlightNpc === id} />
  ));
}
