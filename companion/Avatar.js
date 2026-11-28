// The Hero on the phone: a chibi character in the spirit of Memoji / brawler games (big expressive head,
// chunky body, bold ink outlines, soft shading). Drawn in SVG so it updates instantly with look and earned gear.
// Same look data as the 3D Hero in town: tunic, skin, hair colour and style, boots, weapon, shield, headgear, cape.
import { useId } from 'react';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

const INK = '#1d1b3a';
const W = 3; // outline width

// Lighten (amt > 0) or darken (amt < 0) a #rrggbb colour.
export function shade(hex, amt) {
  const n = parseInt(String(hex || '#888888').slice(1), 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(c + (amt > 0 ? (255 - c) * amt : c * amt))));
  return `#${[f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

function Hair({ style, color, front }) {
  const o = { fill: color, stroke: INK, strokeWidth: W, strokeLinejoin: 'round' };
  if (style === 'bald') return front ? <Ellipse cx={82} cy={44} rx={12} ry={6} fill="#ffffff" opacity={0.35} /> : null;
  if (!front) {
    if (style === 'long') return <Path {...o} d="M42,86 C36,40 66,20 100,20 C134,20 164,40 158,86 L166,158 C152,168 136,160 132,148 L68,148 C64,160 48,168 34,158 Z" />;
    if (style === 'bun') return <G><Circle {...o} cx={100} cy={22} r={17} /><Rect x={90} y={33} width={20} height={6} rx={3} fill={shade(color, -0.3)} /></G>;
    return null;
  }
  if (style === 'mohawk') {
    return <G>
      <Path {...o} d="M58,70 C58,44 76,30 100,30 C124,30 142,44 142,70 C128,58 72,58 58,70 Z" fill={shade(color, -0.15)} />
      <Path {...o} d="M84,56 L86,14 L97,36 L102,6 L109,36 L118,16 L116,56 Z" />
    </G>;
  }
  // short / long / bun share a front fringe with a few chunky locks
  return <G>
    <Path {...o} d="M44,88 C38,42 70,22 100,22 C130,22 162,42 156,88 C150,70 142,62 130,58 C124,70 108,72 98,62 C90,72 72,74 66,62 C56,66 48,76 44,88 Z" />
    <Path d="M70,36 C82,30 96,28 110,30" stroke={shade(color, 0.35)} strokeWidth={5} strokeLinecap="round" fill="none" />
  </G>;
}

function Headgear({ item }) {
  if (!item) return null;
  const o = { fill: item.color, stroke: INK, strokeWidth: W, strokeLinejoin: 'round' };
  switch (item.kind) {
    case 'crown': return <Path {...o} d="M62,46 L66,14 L82,32 L100,8 L118,32 L134,14 L138,46 Z" />;
    case 'laurel': return <G>{[-1, 1].map((s) => [0, 1, 2, 3].map((i) => (
      <Ellipse key={`${s}${i}`} {...o} cx={100 + s * (24 + i * 10)} cy={40 + i * 7} rx={8} ry={5} transform={`rotate(${s * (25 + i * 12)} ${100 + s * (24 + i * 10)} ${40 + i * 7})`} />
    )))}</G>;
    case 'wizard': return <G>
      <Path {...o} d="M60,46 L104,-26 L140,46 Z" />
      <Ellipse {...o} cx={100} cy={46} rx={56} ry={9} />
    </G>;
    case 'helm': return <G>
      <Path {...o} d="M40,84 C38,36 68,18 100,18 C132,18 162,36 160,84 L146,84 C144,60 126,46 100,46 C74,46 56,60 54,84 Z" />
      <Rect {...o} x={95} y={18} width={10} height={36} rx={4} fill={shade(item.color, -0.2)} />
    </G>;
    default: return <G>
      <Path {...o} d="M42,70 C42,38 70,22 100,22 C130,22 158,38 158,70 Z" />
      <Path {...o} d="M120,66 C140,62 160,64 172,72 C158,76 136,76 120,72 Z" fill={shade(item.color, -0.2)} />
    </G>;
  }
}

function Weapon({ item }) {
  if (!item) return null;
  const glow = item.glow ? { opacity: 0.35 } : null;
  if (item.kind === 'staff') return <G>
    <Line x1={160} y1={226} x2={168} y2={110} stroke={INK} strokeWidth={10} strokeLinecap="round" />
    <Line x1={160} y1={226} x2={168} y2={110} stroke="#8d6e63" strokeWidth={5} strokeLinecap="round" />
    {glow && <Circle cx={168} cy={100} r={22} fill={item.color} {...glow} />}
    <Circle cx={168} cy={100} r={13} fill={item.color} stroke={INK} strokeWidth={W} />
  </G>;
  if (item.kind === 'bow') return <G>
    <Path d="M170,120 C196,150 196,200 170,230" stroke={INK} strokeWidth={9} fill="none" strokeLinecap="round" />
    <Path d="M170,120 C196,150 196,200 170,230" stroke={item.color} strokeWidth={5} fill="none" strokeLinecap="round" />
    <Line x1={170} y1={120} x2={170} y2={230} stroke="#f5f0e1" strokeWidth={2} />
  </G>;
  return <G transform="rotate(14 156 200)">
    {glow && <Rect x={146} y={100} width={22} height={96} rx={10} fill={item.color} {...glow} />}
    <Path d="M151,190 L151,112 L157,100 L163,112 L163,190 Z" fill={item.color} stroke={INK} strokeWidth={W} strokeLinejoin="round" />
    <Line x1={157} y1={110} x2={157} y2={186} stroke={shade(item.color, 0.5)} strokeWidth={2} />
    <Rect x={142} y={188} width={30} height={8} rx={4} fill="#6d4c41" stroke={INK} strokeWidth={W} />
    <Rect x={153} y={196} width={8} height={18} rx={3} fill="#5c4033" stroke={INK} strokeWidth={W} />
  </G>;
}

function Shield({ item }) {
  if (!item) return null;
  return <G>
    {item.glow && <Circle cx={40} cy={194} r={32} fill={item.color} opacity={0.3} />}
    <Path d="M18,172 L62,172 L62,196 C62,214 48,224 40,228 C32,224 18,214 18,196 Z" fill={item.color} stroke={INK} strokeWidth={W} strokeLinejoin="round" />
    <Path d="M26,180 L54,180 L54,196 C54,208 46,215 40,218 C34,215 26,208 26,196 Z" fill={shade(item.color, 0.25)} />
    <Circle cx={40} cy={196} r={6} fill="#ffd166" stroke={INK} strokeWidth={2} />
  </G>;
}

export default function Avatar({ look, gear = [], size = 1 }) {
  const item = (id) => gear.find((g) => g.id === id);
  const lo = look.loadout || {};
  const cape = item(lo.cape);
  const skin = look.skin || '#ffe0c7';
  const hair = look.hair || '#5c4033';
  const tunic = look.color || '#6fa8dc';
  const boots = look.boots || '#4a3728';
  const style = look.hairStyle || 'short';
  const head = item(lo.head);
  const hideFront = head && (head.kind === 'helm' || head.kind === 'cap');
  const uid = useId().replace(/[^a-zA-Z0-9]/g, ''); // gradient ids must be unique per avatar on screen

  return (
    <Svg width={200 * size} height={250 * size} viewBox="0 -30 200 280">
      <Defs>
        <RadialGradient id={`skin${uid}`} cx="38%" cy="32%" r="75%">
          <Stop offset="0" stopColor={shade(skin, 0.25)} />
          <Stop offset="0.7" stopColor={skin} />
          <Stop offset="1" stopColor={shade(skin, -0.12)} />
        </RadialGradient>
        <LinearGradient id={`tunic${uid}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={shade(tunic, 0.2)} />
          <Stop offset="1" stopColor={shade(tunic, -0.15)} />
        </LinearGradient>
      </Defs>

      <Ellipse cx={100} cy={244} rx={58} ry={8} fill={INK} opacity={0.12} />
      {cape && <Path d="M64,152 L136,152 L156,232 Q100,244 44,232 Z" fill={cape.color} stroke={INK} strokeWidth={W} strokeLinejoin="round" />}
      <Hair style={style} color={hair} />

      {/* legs and boots */}
      <Rect x={72} y={206} width={24} height={34} rx={11} fill={boots} stroke={INK} strokeWidth={W} />
      <Rect x={104} y={206} width={24} height={34} rx={11} fill={boots} stroke={INK} strokeWidth={W} />
      {/* arms behind the torso */}
      <Line x1={66} y1={160} x2={44} y2={196} stroke={INK} strokeWidth={22} strokeLinecap="round" />
      <Line x1={66} y1={160} x2={44} y2={196} stroke={tunic} strokeWidth={16} strokeLinecap="round" />
      <Line x1={134} y1={160} x2={156} y2={196} stroke={INK} strokeWidth={22} strokeLinecap="round" />
      <Line x1={134} y1={160} x2={156} y2={196} stroke={tunic} strokeWidth={16} strokeLinecap="round" />
      {/* torso, belt */}
      <Path d="M62,152 Q100,138 138,152 L146,210 Q100,222 54,210 Z" fill={`url(#tunic${uid})`} stroke={INK} strokeWidth={W} strokeLinejoin="round" />
      <Path d="M86,148 L100,166 L114,148" fill="none" stroke={shade(tunic, -0.35)} strokeWidth={3} strokeLinecap="round" />
      <Rect x={57} y={190} width={86} height={11} rx={4} fill="#5c4033" stroke={INK} strokeWidth={2} />
      <Rect x={93} y={188} width={14} height={15} rx={3} fill="#ffd166" stroke={INK} strokeWidth={2} />

      <Shield item={item(lo.shield)} />
      <Weapon item={item(lo.weapon)} />
      {/* hands */}
      <Circle cx={44} cy={198} r={11} fill={skin} stroke={INK} strokeWidth={W} />
      <Circle cx={156} cy={198} r={11} fill={skin} stroke={INK} strokeWidth={W} />

      {/* head */}
      <Circle cx={44} cy={94} r={11} fill={skin} stroke={INK} strokeWidth={W} />
      <Circle cx={156} cy={94} r={11} fill={skin} stroke={INK} strokeWidth={W} />
      <Circle cx={100} cy={86} r={58} fill={`url(#skin${uid})`} stroke={INK} strokeWidth={W} />

      {/* face */}
      <Ellipse cx={70} cy={110} rx={9} ry={5.5} fill="#ff7a7a" opacity={0.35} />
      <Ellipse cx={130} cy={110} rx={9} ry={5.5} fill="#ff7a7a" opacity={0.35} />
      {[78, 122].map((x) => (
        <G key={x}>
          <Ellipse cx={x} cy={92} rx={11} ry={13.5} fill="#ffffff" stroke={INK} strokeWidth={2.5} />
          <Circle cx={x + 1} cy={94} r={7.5} fill="#3b2a24" />
          <Circle cx={x + 4} cy={90} r={2.8} fill="#ffffff" />
          <Circle cx={x - 1} cy={98} r={1.3} fill="#ffffff" opacity={0.8} />
        </G>
      ))}
      <Path d="M64,72 Q76,64 90,70" stroke={shade(hair, -0.2)} strokeWidth={5} strokeLinecap="round" fill="none" />
      <Path d="M110,70 Q124,64 136,72" stroke={shade(hair, -0.2)} strokeWidth={5} strokeLinecap="round" fill="none" />
      <Path d="M96,106 Q100,110 104,106" stroke={shade(skin, -0.35)} strokeWidth={3} strokeLinecap="round" fill="none" />
      <Path d="M86,117 Q100,132 114,117 Q100,123 86,117 Z" fill="#7a2e3a" stroke={INK} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M93,123 Q100,128 107,123" fill="#ff8f9a" />

      {!hideFront && <Hair style={style} color={hair} front />}
      <Headgear item={head} />
    </Svg>
  );
}
