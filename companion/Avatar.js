// The Hero, drawn with plain views so it updates instantly with the player's look and earned gear.
// Same look data as the 3D Hero in town: tunic, skin, hair colour and style, boots, weapon, shield, headgear, cape.
import { StyleSheet, View } from 'react-native';

export default function Avatar({ look, gear = [], size = 1 }) {
  const item = (id) => gear.find((g) => g.id === id);
  const lo = look.loadout || {};
  const cape = item(lo.cape);
  const weapon = item(lo.weapon);
  const shield = item(lo.shield);
  const head = item(lo.head);
  const hair = look.hair || '#5c4033';
  const skin = look.skin || '#ffe0c7';
  const s = (v) => v * size;

  return (
    <View style={{ width: s(200), height: s(240) }}>
      {cape && <View style={[abs, { left: s(52), top: s(104), width: s(96), height: s(110), borderRadius: s(26), backgroundColor: cape.color }]} />}
      {look.hairStyle === 'long' && <View style={[abs, { left: s(62), top: s(52), width: s(76), height: s(78), borderRadius: s(30), backgroundColor: hair }]} />}

      {/* boots */}
      <View style={[abs, { left: s(70), top: s(194), width: s(26), height: s(34), borderRadius: s(10), backgroundColor: look.boots || '#4a3728' }]} />
      <View style={[abs, { left: s(104), top: s(194), width: s(26), height: s(34), borderRadius: s(10), backgroundColor: look.boots || '#4a3728' }]} />
      {/* tunic and hands */}
      <View style={[abs, { left: s(60), top: s(110), width: s(80), height: s(94), borderRadius: s(30), backgroundColor: look.color }]} />
      <View style={[abs, { left: s(64), top: s(150), width: s(72), height: s(8), backgroundColor: '#00000022' }]} />
      <View style={[abs, { left: s(42), top: s(146), width: s(24), height: s(24), borderRadius: s(12), backgroundColor: skin }]} />
      <View style={[abs, { left: s(134), top: s(146), width: s(24), height: s(24), borderRadius: s(12), backgroundColor: skin }]} />

      {/* weapon in the right hand, shield on the left */}
      {weapon && (
        <View style={[abs, { left: s(146), top: s(86), width: s(10), height: s(78), borderRadius: s(5), backgroundColor: weapon.color, transform: [{ rotate: '12deg' }] },
          weapon.glow && glow(weapon.color)]} />
      )}
      {shield && (
        <View style={[abs, { left: s(22), top: s(132), width: s(46), height: s(52), borderRadius: s(20), backgroundColor: shield.color, borderWidth: s(4), borderColor: '#00000022' },
          shield.glow && glow(shield.color)]} />
      )}

      {/* head */}
      <View style={[abs, { left: s(60), top: s(36), width: s(80), height: s(80), borderRadius: s(40), backgroundColor: skin }]} />
      {look.hairStyle !== 'bald' && (
        <View style={[abs, { left: s(58), top: s(30), width: s(84), height: s(40), borderTopLeftRadius: s(42), borderTopRightRadius: s(42), borderBottomLeftRadius: s(10), borderBottomRightRadius: s(10), backgroundColor: hair }]} />
      )}
      {look.hairStyle === 'bun' && <View style={[abs, { left: s(86), top: s(10), width: s(28), height: s(28), borderRadius: s(14), backgroundColor: hair }]} />}
      {look.hairStyle === 'mohawk' && <View style={[abs, { left: s(92), top: s(8), width: s(16), height: s(40), borderRadius: s(8), backgroundColor: hair }]} />}
      <View style={[abs, { left: s(80), top: s(76), width: s(9), height: s(11), borderRadius: s(5), backgroundColor: '#1d1b3a' }]} />
      <View style={[abs, { left: s(111), top: s(76), width: s(9), height: s(11), borderRadius: s(5), backgroundColor: '#1d1b3a' }]} />
      <View style={[abs, { left: s(90), top: s(96), width: s(20), height: s(6), borderBottomLeftRadius: s(6), borderBottomRightRadius: s(6), backgroundColor: '#c86b6b' }]} />

      {head && (
        head.kind === 'crown' || head.kind === 'laurel'
          ? <View style={[abs, { left: s(64), top: s(20), width: s(72), height: s(18), borderRadius: s(6), backgroundColor: head.color }, head.glow && glow(head.color)]} />
          : head.kind === 'wizard'
            ? <View style={[abs, { left: s(70), top: s(-14), width: 0, height: 0, borderLeftWidth: s(30), borderRightWidth: s(30), borderBottomWidth: s(50), borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: head.color }]} />
            : <View style={[abs, { left: s(56), top: s(24), width: s(88), height: s(34), borderTopLeftRadius: s(44), borderTopRightRadius: s(44), backgroundColor: head.color }]} />
      )}
    </View>
  );
}

const abs = { position: 'absolute' };
const glow = (c) => ({ shadowColor: c, shadowOpacity: 0.9, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } });
export const avatarStyles = StyleSheet.create({});
