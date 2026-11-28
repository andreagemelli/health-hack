import { useEffect, useState } from 'react';
import { TOWN_RADIUS } from '../server/collision.js';

export const WORLD_POIS = [
  { id: 'plaza', name: 'Place de la Fontaine', x: 0, z: 0, icon: '⛲', color: '#38bdf8' },
  { id: 'cafe', name: 'Café du Chaudron (Gus)', x: 0, z: -7, icon: '☕', color: '#f59e0b' },
  { id: 'dungeon', name: 'Les Catacombes', x: 7.5, z: -3.5, icon: '💀', color: '#a855f7' },
  { id: 'notredame', name: 'Notre-Dame · breath circle', x: 6, z: 31, icon: '🕯️', color: '#818cf8' },
  { id: 'eiffel', name: 'Eiffel Tower · Run Club', x: -28, z: 2, icon: '🗼', color: '#f97316' },
  { id: 'arc', name: 'Arc de Triomphe · strength', x: 22, z: 7, icon: '🏋️', color: '#fb923c' },
  { id: 'louvre', name: 'Louvre Boutique', x: 20, z: -16, icon: '🛍️', color: '#f472b6' },
  { id: 'alan', name: 'Alan HQ · Quests', x: -16, z: -15, icon: '💜', color: '#7c74ff' },
  { id: 'bridge', name: 'Pont sur la Seine', x: 0, z: 18, icon: '🌉', color: '#2dd4bf' },
  { id: 'ruins', name: 'Ruines de Lutèce', x: 24, z: 24, icon: '🏛️', color: '#22d3ee' },
];

const ZONES = [
  ['Café du Chaudron', 0, -7, 5],
  ['Les Catacombes', 7.5, -3.5, 4.5],
  ['Notre-Dame', 6, 31, 9],
  ['Champ de Mars', -27, 2, 10],
  ['Arc de Triomphe', 22, 7, 8],
  ['Louvre', 20, -16, 8],
  ['Alan HQ & Canal Saint-Martin', -18, -15, 8],
  ['Ruines de Lutèce', 24, 24, 9],
  ['Place de la Fontaine', 0, 0, 9.5],
];

export function getZoneName(x, z) {
  const hit = ZONES.find(([, zx, zz, r]) => Math.hypot(x - zx, z - zz) < r);
  if (hit) return hit[0];
  if (z > 13 && z < 32 && x > -24 && x < 14) return 'Quais de Seine';
  if (z < -16) return 'Montmartre boulevards';
  if (x > 24) return 'Rive droite';
  if (x < -24) return 'Rive gauche';
  return 'Lutèce, fantasy Paris';
}

export function WorldMinimap({ heroes, myId, myPosRef, yawRef, onNavigate }) {
  const [pos, setPos] = useState({ x: 0, z: 0, yaw: 0 });

  useEffect(() => {
    const id = setInterval(() => {
      const p = myPosRef?.current;
      if (p) {
        setPos({ x: p.x, z: p.z, yaw: yawRef?.current || 0 });
      }
    }, 120);
    return () => clearInterval(id);
  }, [myPosRef, yawRef]);

  const zone = getZoneName(pos.x, pos.z);
  const toPct = (v) => 50 + (v / (TOWN_RADIUS * 1.12)) * 46;

  return (
    <div className="minimap-wrap">
      <div className="zone-banner">
        <span className="zone-dot" />
        <span className="zone-name">{zone}</span>
      </div>
      <div
        className="minimap"
        title="Click anywhere on the minimap to walk there"
        onClick={(e) => {
          if (!onNavigate) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const nx = ((e.clientX - rect.left) / rect.width - 0.5) / 0.46 * (TOWN_RADIUS * 1.12);
          const nz = ((e.clientY - rect.top) / rect.height - 0.5) / 0.46 * (TOWN_RADIUS * 1.12);
          onNavigate({ x: nx, z: nz });
        }}
      >
        <div className="minimap-river" />
        <div className="minimap-plaza" />
        <span className="compass n">N</span>
        <span className="compass s">S</span>
        <span className="compass e">E</span>
        <span className="compass w">W</span>
        {WORLD_POIS.map((poi) => (
          <span
            key={poi.id}
            className="poi-dot"
            title={poi.name}
            style={{
              left: `${toPct(poi.x)}%`,
              top: `${toPct(poi.z)}%`,
              background: poi.color,
            }}
          />
        ))}
        {Object.entries(heroes || {}).map(([id, h]) => {
          if (id === myId) return null;
          return (
            <span
              key={id}
              className="other-dot"
              title={h.name}
              style={{
                left: `${toPct(h.x)}%`,
                top: `${toPct(h.z)}%`,
                background: h.color || '#94a3b8',
              }}
            />
          );
        })}
        <span
          className="me-dot"
          style={{
            left: `${toPct(pos.x)}%`,
            top: `${toPct(pos.z)}%`,
            transform: `translate(-50%, -50%) rotate(${-pos.yaw}rad)`,
          }}
        />
      </div>
      <div className="minimap-coords">
        <span>{Math.round(pos.x)}, {Math.round(pos.z)}</span>
        <span>{Object.keys(heroes || {}).length} Heroes</span>
      </div>
    </div>
  );
}
