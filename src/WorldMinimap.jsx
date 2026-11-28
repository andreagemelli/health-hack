import { useEffect, useState } from 'react';
import { TOWN_RADIUS } from '../server/collision.js';

export const WORLD_POIS = [
  { id: 'plaza', name: 'Heartstone Plaza', x: 0, z: 0, icon: '⛲', color: '#38bdf8' },
  { id: 'tavern', name: 'Hearth & Kettle Tavern', x: 0, z: -7, icon: '🍺', color: '#f59e0b' },
  { id: 'dungeon', name: 'Arcane Dungeon Gate', x: 7.5, z: -3.5, icon: '⚔️', color: '#a855f7' },
  { id: 'sage', name: "Sage's Grove", x: -6, z: 2, icon: '🧘', color: '#818cf8' },
  { id: 'market', name: 'North Watch & Market', x: -13, z: -11, icon: '🏰', color: '#f472b6' },
  { id: 'forge', name: 'Blacksmith Forge', x: 18, z: 4, icon: '⚒️', color: '#fb923c' },
  { id: 'camp', name: 'West Campfire Overlook', x: -24, z: -4, icon: '🔥', color: '#fbbf24' },
  { id: 'bridge', name: 'Brook Stone Bridge', x: 0, z: 17.5, icon: '🌉', color: '#2dd4bf' },
  { id: 'ruins', name: 'South Meadow Ruins', x: 14, z: 27, icon: '🏛️', color: '#94a3b8' },
];

export function getZoneName(x, z) {
  if (Math.hypot(x - 0, z - -7) < 5.5) return 'Hearth & Kettle Tavern';
  if (Math.hypot(x - 7.5, z - -3.5) < 5) return 'Arcane Dungeon Gate';
  if (Math.hypot(x - -6, z - 2) < 5) return "Sage's Grove";
  if (Math.hypot(x - -13, z - -11) < 9) return 'North Watch & Market';
  if (Math.hypot(x - 18, z - 4) < 8) return 'Blacksmith Forge';
  if (Math.hypot(x - -24, z - -4) < 8) return 'West Campfire Overlook';
  if (Math.hypot(x - 14, z - 27) < 9) return 'South Meadow Ruins';
  if (z >= 13.5 && z <= 21.5) return 'Clearwater Brook';
  if (z > 21.5) return 'South Meadow';
  if (Math.hypot(x, z) < 8.5) return 'Heartstone Plaza';
  if (z < -16) return 'Northern Timberlands';
  if (x > 20) return 'Eastern Woods';
  if (x < -18) return 'Western Orchard';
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
