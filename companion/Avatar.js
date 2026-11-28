// The Hero on the phone, in a chunky brawler-game style: big head, sculpted swept-up hair, thick angled brows,
// white eyes with dark pupils, a confident grin, soft 3D-like shading, optional glasses and beard.
// Drawn in SVG so it updates instantly with the player's look and earned gear (same data as the 3D town Hero).
import { useId } from 'react';
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, LinearGradient, Rect, Stop } from 'react-native-svg';

// Lighten (amt > 0) or darken (amt < 0) a #rrggbb colour.
export function shade(hex, amt) {
  const n = parseInt(String(hex || '#888888').slice(1), 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(c + (amt > 0 ? (255 - c) * amt : c * amt))));
  return `#${[f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

// A soft, lit-from-top-left gradient for any colour.
function Soft({ id, color, light = 0.35, dark = -0.25, cx = '35%', cy = '28%' }) {
  return (
    <RadialGradient id={id} cx={cx} cy={cy} r="80%">
      <Stop offset="0" stopColor={shade(color, light)} />
      <Stop offset="0.55" stopColor={color} />
      <Stop offset="1" stopColor={shade(color, dark)} />
    </RadialGradient>
  );
}

function HairBack({ style, fill }) {
  if (style === 'long') return <Path fill={fill} d="M32,96 C24,40 64,14 102,16 C146,18 178,46 170,98 L176,172 C164,186 142,182 136,162 L64,162 C58,182 36,186 24,172 Z" />;
  if (style === 'bun') return <Circle cx={100} cy={22} r={22} fill={fill} />;
  return null;
}

function HairFront({ style, fill, color }) {
  const shine = shade(color, 0.45);
  if (style === 'bald') return <Ellipse cx={80} cy={46} rx={18} ry={8} fill="#ffffff" opacity={0.3} />;
  if (style === 'mohawk') return <G>
    <Path fill={shade(color, -0.1)} opacity={0.55} d="M42,96 C38,50 68,28 100,28 C132,28 162,50 158,96 C148,66 126,54 100,54 C74,54 52,66 42,96 Z" />
    <Path fill={fill} d="M84,66 C80,40 86,10 102,-2 C118,10 122,40 116,66 C108,60 92,60 84,66 Z" />
    <Path d="M98,6 C94,22 94,40 96,58" stroke={shine} strokeWidth={4} strokeLinecap="round" fill="none" opacity={0.6} />
  </G>;
  if (style === 'bun') return <G>
    <Path fill={fill} d="M38,98 C34,48 66,24 100,24 C134,24 166,48 162,98 C152,70 128,56 100,56 C72,56 48,70 38,98 Z" />
    <Path d="M64,40 C78,32 92,30 108,31" stroke={shine} strokeWidth={5} strokeLinecap="round" fill="none" opacity={0.5} />
  </G>;
  // short and long: a big swept-up quiff
  return <G>
    <Path fill={fill} d="M34,104 C24,52 56,22 98,22 C140,22 172,50 166,104 C160,84 152,74 142,70 C128,78 104,72 90,74 C74,76 58,76 48,84 C40,90 36,96 34,104 Z" />
    <Path fill={fill} d="M62,40 C66,8 108,-12 146,2 C156,6 162,14 160,22 C150,16 136,16 124,22 C118,36 96,48 62,40 Z" />
    <Path d="M78,26 C96,8 124,0 148,6" stroke={shine} strokeWidth={6} strokeLinecap="round" fill="none" opacity={0.5} />
    <Path d="M56,58 C72,46 96,42 118,44" stroke={shine} strokeWidth={5} strokeLinecap="round" fill="none" opacity={0.35} />
  </G>;
}

function Beard({ kind, color, uid }) {
  if (kind === 'stubble') return <Path fill={color} opacity={0.28} d="M48,118 C52,150 76,166 100,166 C124,166 148,150 152,118 C146,134 128,140 100,140 C72,140 54,134 48,118 Z" />;
  if (kind === 'beard') return <G>
    <Path fill={`url(#beard${uid})`} d="M42,108 C42,160 72,178 100,178 C128,178 158,160 158,108 C152,128 138,132 126,128 C118,124 110,124 100,126 C90,124 82,124 74,128 C62,132 48,128 42,108 Z" />
    <Path fill={`url(#beard${uid})`} d="M78,128 C88,120 112,120 122,128 C114,126 86,126 78,128 Z" />
  </G>;
  return null;
}

function Glasses({ kind }) {
  if (kind === 'none' || !kind) return null;
  const frame = '#2a2438';
  const lens = { fill: '#cfe3ff', opacity: 0.25 };
  if (kind === 'square') return <G>
    <Rect x={54} y={84} width={40} height={30} rx={8} {...lens} />
    <Rect x={106} y={84} width={40} height={30} rx={8} {...lens} />
    <Rect x={54} y={84} width={40} height={30} rx={8} fill="none" stroke={frame} strokeWidth={5} />
    <Rect x={106} y={84} width={40} height={30} rx={8} fill="none" stroke={frame} strokeWidth={5} />
    <Path d="M94,96 Q100,92 106,96" stroke={frame} strokeWidth={4} fill="none" />
  </G>;
  return <G>
    <Circle cx={74} cy={99} r={19} {...lens} />
    <Circle cx={126} cy={99} r={19} {...lens} />
    <Circle cx={74} cy={99} r={19} fill="none" stroke={frame} strokeWidth={4.5} />
    <Circle cx={126} cy={99} r={19} fill="none" stroke={frame} strokeWidth={4.5} />
    <Path d="M93,96 Q100,91 107,96" stroke={frame} strokeWidth={4} fill="none" />
  </G>;
}

function Eye({ x, uid }) {
  const dir = x < 100 ? 1 : -1; // pupils look slightly inward: focused, confident
  return (
    <G>
      <Ellipse cx={x} cy={100} rx={14} ry={16} fill="#ffffff" />
      <Ellipse cx={x} cy={92} rx={14} ry={7} fill="#000000" opacity={0.07} />
      <Circle cx={x + dir * 2} cy={102} r={8} fill={`url(#iris${uid})`} />
      <Circle cx={x + dir * 2} cy={102} r={5} fill="#120c10" />
      <Circle cx={x + dir * 2 + 3} cy={98} r={2.4} fill="#ffffff" />
      <Path d={`M${x - 15},96 C${x - 8},86 ${x + 8},86 ${x + 15},96`} stroke="#2a1a1f" strokeWidth={2.5} strokeLinecap="round" fill="none" />
    </G>
  );
}

function Weapon({ item, uid }) {
  if (!item) return null;
  if (item.kind === 'staff') return <G>
    <Rect x={160} y={110} width={8} height={150} rx={4} fill="#8d6e63" transform="rotate(6 164 185)" />
    {item.glow && <Circle cx={172} cy={106} r={22} fill={item.color} opacity={0.3} />}
    <Circle cx={172} cy={106} r={14} fill={`url(#gear${uid}w)`} />
  </G>;
  if (item.kind === 'bow') return <Path d="M164,120 C192,160 192,220 164,256" stroke={item.color} strokeWidth={7} fill="none" strokeLinecap="round" />;
  return <G transform="translate(-12 0) rotate(10 172 200)">
    {item.glow && <Rect x={160} y={96} width={28} height={120} rx={14} fill={item.color} opacity={0.3} />}
    <Path d="M166,206 L166,112 L174,98 L182,112 L182,206 Z" fill={`url(#gear${uid}w)`} />
    <Rect x={156} y={204} width={36} height={9} rx={4.5} fill="#7a5a44" />
    <Rect x={169} y={212} width={10} height={20} rx={4} fill="#5c4033" />
  </G>;
}

function Headgear({ item, uid }) {
  if (!item) return null;
  const fill = `url(#gear${uid}h)`;
  switch (item.kind) {
    case 'crown': return <Path fill={fill} d="M60,40 L64,4 L82,24 L100,-2 L118,24 L136,4 L140,40 C120,34 80,34 60,40 Z" />;
    case 'laurel': return <G>{[-1, 1].map((s) => [0, 1, 2, 3].map((i) => (
      <Ellipse key={`${s}${i}`} fill={fill} cx={100 + s * (22 + i * 11)} cy={36 + i * 8} rx={9} ry={5.5} transform={`rotate(${s * (25 + i * 12)} ${100 + s * (22 + i * 11)} ${36 + i * 8})`} />
    )))}</G>;
    case 'wizard': return <G><Path fill={fill} d="M56,42 L106,-32 L144,42 Z" /><Ellipse fill={fill} cx={100} cy={42} rx={62} ry={11} /></G>;
    case 'helm': return <G>
      <Path fill={fill} d="M34,96 C30,40 64,16 100,16 C136,16 170,40 166,96 L150,96 C148,64 128,48 100,48 C72,48 52,64 50,96 Z" />
      <Rect x={95} y={16} width={10} height={36} rx={5} fill={shade(item.color, -0.2)} />
    </G>;
    default: return <G>
      <Path fill={fill} d="M36,74 C36,34 66,16 100,16 C134,16 164,34 164,74 C140,64 60,64 36,74 Z" />
      <Path fill={shade(item.color, -0.25)} d="M112,70 C136,62 166,64 182,76 C164,82 132,80 112,76 Z" />
    </G>;
  }
}

export default function Avatar({ look, gear = [], size = 1 }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, ''); // gradient ids must be unique per avatar on screen
  const item = (id) => gear.find((g) => g.id === id);
  const lo = look.loadout || {};
  const cape = item(lo.cape);
  const weapon = item(lo.weapon);
  const shield = item(lo.shield);
  const head = item(lo.head);
  const skin = look.skin || '#ffe0c7';
  const hair = look.hair || '#5c4033';
  const tunic = look.color || '#6fa8dc';
  const style = look.hairStyle || 'short';
  const hideFront = head && (head.kind === 'helm' || head.kind === 'cap');
  const hairFill = `url(#hair${uid})`;

  return (
    <Svg width={200 * size} height={260 * size} viewBox="0 -30 200 290">
      <Defs>
        <Soft id={`skin${uid}`} color={skin} light={0.3} dark={-0.18} />
        <Soft id={`hair${uid}`} color={hair} light={0.3} dark={-0.35} cx="40%" cy="20%" />
        <Soft id={`beard${uid}`} color={hair} light={0.15} dark={-0.3} cx="50%" cy="30%" />
        <Soft id={`tunic${uid}`} color={tunic} light={0.3} dark={-0.25} cx="50%" cy="10%" />
        <RadialGradient id={`iris${uid}`} cx="45%" cy="40%" r="60%">
          <Stop offset="0" stopColor={shade(look.eyes || '#5b3a29', 0.45)} />
          <Stop offset="1" stopColor={shade(look.eyes || '#5b3a29', -0.2)} />
        </RadialGradient>
        <LinearGradient id={`neck${uid}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={shade(skin, -0.25)} />
          <Stop offset="1" stopColor={shade(skin, -0.05)} />
        </LinearGradient>
        {weapon && <Soft id={`gear${uid}w`} color={weapon.color} light={0.5} dark={-0.2} />}
        {shield && <Soft id={`gear${uid}s`} color={shield.color} light={0.45} dark={-0.25} />}
        {head && <Soft id={`gear${uid}h`} color={head.color} light={0.45} dark={-0.25} />}
        {cape && <Soft id={`gear${uid}c`} color={cape.color} light={0.25} dark={-0.3} cx="50%" cy="0%" />}
      </Defs>

      <Weapon item={weapon} uid={uid} />
      <HairBack style={style} fill={hairFill} />

      {/* shoulders, neck, cape collar */}
      {cape && <Path fill={`url(#gear${uid}c)`} d="M18,260 C18,200 52,170 100,172 C148,170 182,200 182,260 Z" />}
      <Path fill={`url(#neck${uid})`} d="M80,146 L120,146 L122,190 L78,190 Z" />
      <Path fill={`url(#tunic${uid})`} d="M28,260 C28,206 58,184 100,184 C142,184 172,206 172,260 Z" />
      <Path fill={shade(skin, -0.1)} d="M84,184 L100,204 L116,184 Z" />
      <Path d="M84,184 L100,204 L116,184" stroke={shade(tunic, 0.35)} strokeWidth={4} fill="none" strokeLinejoin="round" />

      {shield && <G>
        {shield.glow && <Circle cx={46} cy={226} r={34} fill={shield.color} opacity={0.3} />}
        <Path fill={`url(#gear${uid}s)`} d="M22,202 L70,202 L70,228 C70,246 54,256 46,260 C38,256 22,246 22,228 Z" />
        <Circle cx={46} cy={226} r={7} fill="#ffd166" />
      </G>}

      {/* ears and head */}
      <Ellipse cx={36} cy={106} rx={12} ry={16} fill={`url(#skin${uid})`} />
      <Ellipse cx={164} cy={106} rx={12} ry={16} fill={`url(#skin${uid})`} />
      <Ellipse cx={37} cy={107} rx={5} ry={8} fill={shade(skin, -0.18)} opacity={0.6} />
      <Ellipse cx={163} cy={107} rx={5} ry={8} fill={shade(skin, -0.18)} opacity={0.6} />
      <Ellipse cx={100} cy={96} rx={64} ry={70} fill={`url(#skin${uid})`} />
      <Ellipse cx={70} cy={124} rx={13} ry={8} fill="#ff6f7d" opacity={0.18} />
      <Ellipse cx={130} cy={124} rx={13} ry={8} fill="#ff6f7d" opacity={0.18} />

      <Beard kind={look.beard} color={hair} uid={uid} />

      {/* eyes, brows, nose, smile */}
      <Eye x={74} uid={uid} />
      <Eye x={126} uid={uid} />
      <Path d="M54,74 L92,80 L90,88 L56,82 Z" fill={shade(style === 'bald' ? '#3b2a24' : hair, -0.35)} stroke={shade(style === 'bald' ? '#3b2a24' : hair, -0.35)} strokeWidth={4} strokeLinejoin="round" />
      <Path d="M108,80 L146,74 L144,82 L110,88 Z" fill={shade(style === 'bald' ? '#3b2a24' : hair, -0.35)} stroke={shade(style === 'bald' ? '#3b2a24' : hair, -0.35)} strokeWidth={4} strokeLinejoin="round" />
      <Path d="M94,106 C92,118 94,124 100,126 C106,124 108,118 106,112" fill={shade(skin, -0.12)} opacity={0.7} />
      <Ellipse cx={102} cy={121} rx={6} ry={3.5} fill={shade(skin, 0.4)} opacity={0.6} />
      <Path d="M76,136 C86,154 116,152 128,128 C112,136 90,138 76,136 Z" fill="#4a1822" />
      <Path d="M80,136.5 C94,138 110,136 125,130 L122,137 C108,142 94,143 82,140 Z" fill="#ffffff" />
      

      {!hideFront && <HairFront style={style} fill={hairFill} color={hair} />}
      <Glasses kind={look.glasses} />
      <Headgear item={head} uid={uid} />
    </Svg>
  );
}
