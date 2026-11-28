import { useEffect, useState } from 'react';
import { TOWN_RADIUS } from '../server/collision.js';

export const WORLD_POIS = [
  { id: 'plaza', name: 'Heartstone Plaza', x: 0, z: 0, icon: '⛲', color: '#38bdf8' },
  { id: 'tavern', name: 'Hearth & Kettle Tavern', x: 0, z: -7, icon: '🍺', color: '#f59e0b' },
  { id: 'dungeon', name: 'Arcane Dungeon Gate', x: 7.5, z: -3.5, icon: '⚔️', color: '#a855f7' },
  { id: 'sage', name: 'Whispering Sanctuary', x: -6, z: 2, icon: '🧘', color: '#818cf8' },
  { id: 'market', name: 'Sunspire Watch & Market', x: -14, z: -12, icon: '🏰', color: '#f472b6' },
  { id: 'forge', name: 'Ember Forge & Yard', x: 21, z: 7, icon: '⚒️', color: '#fb923c' },
  { id: 'bridge', name: 'Azure River Bridge', x: 0, z: 18, icon: '🌉', color: '#2dd4bf' },
  { id: 'ruins', name: 'Moonstone Ruins', x: 24, z: 24, icon: '💎', color: '#22d3ee' },
  { id: 'camp', name: 'Campfire Glade', x: -24, z: 14, icon: '🔥', color: '#fbbf24' },
];

export function getZoneName(x, z) {
  if (Math.hypot(x - 0, z - -7) < 6) return 'Hearth & Kettle Tavern';
  if (Math.hypot(x - 7.5, z - -3.5) < 5.5) return 'Arcane Dungeon Gate';
  if (Math.hypot(x - -6, z - 2) < 5.5) return 'Whispering Sanctuary';
  if (Math.hypot(x - -14, z - -12) < 10) return 'Sunspire Watch & Market';
  if (Math.hypot(x - 21, z - 7) < 10) return 'Ember Forge & Training Yard';
  if (Math.hypot(x - 24, z - 24) < 10) return 'Ancient Moonstone Ruins';
  if (Math.hypot(x - -24, z - 14) < 9) return 'Campfire Glade';
  if (z > 13 && z < 32 && x > -22 && x < 14) return 'Azure River & Falls';
  if (Math.hypot(x, z) < 9.5) return 'Heartstone Plaza';
  if (z < -16) return 'Northern Pine Highlands';
  if (x > 24) return 'Eastern Timberlands';
  if (x < -24) return 'Western Whispering Woods';
  return 'Emerald Vale';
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
