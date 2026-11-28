// 3D models for gear, built from primitives. Each reads kind/color/glow from the catalog in server/gear.js.
const Mat = ({ item, metal = 0.4, rough = 0.4 }) => (
  <meshStandardMaterial color={item.color} metalness={metal} roughness={rough}
    emissive={item.glow ? item.color : '#000'} emissiveIntensity={item.glow ? 0.6 : 0} />
);

// In right-arm space. The old default sword pose: tilted forward in the fist.
export function Weapon({ item }) {
  if (!item) return null;
  if (item.kind === 'bow') {
    return (
      <group position={[0.04, -0.26, 0.16]} rotation={[0, Math.PI / 2, 0]}>
        <mesh castShadow><torusGeometry args={[0.3, 0.025, 6, 20, Math.PI]} /><Mat item={item} metal={0} rough={0.8} /></mesh>
        <mesh position={[0, 0, 0]} rotation={[0, 0, 0]}><boxGeometry args={[0.6, 0.008, 0.008]} /><meshBasicMaterial color="#f5f0e1" /></mesh>
      </group>
    );
  }
  if (item.kind === 'staff') {
    return (
      <group position={[0.04, -0.2, 0.12]} rotation={[0.15, 0, 0]}>
        <mesh castShadow><cylinderGeometry args={[0.03, 0.035, 1.25, 8]} /><meshStandardMaterial color="#6d4c41" roughness={0.8} /></mesh>
        <mesh position={[0, 0.7, 0]}><sphereGeometry args={[0.1, 14, 14]} /><Mat item={item} metal={0.1} rough={0.2} /></mesh>
      </group>
    );
  }
  return (
    <group position={[0.02, -0.28, 0.22]} rotation={[Math.PI / 3, 0, 0]}>
      <mesh castShadow><boxGeometry args={[0.05, 0.48, 0.05]} /><Mat item={item} metal={0.5} rough={0.25} /></mesh>
      <mesh position={[0, -0.24, 0]}><boxGeometry args={[0.2, 0.04, 0.06]} /><meshStandardMaterial color="#5c4033" /></mesh>
    </group>
  );
}

export function Shield({ item }) {
  if (!item) return null;
  return (
    <group position={[-0.08, -0.22, 0.12]} rotation={[Math.PI / 2, 0, 0.3]}>
      <mesh castShadow><cylinderGeometry args={[0.2, 0.2, 0.06, 16]} /><Mat item={item} metal={0.35} /></mesh>
      <mesh position={[0, 0.035, 0]}><sphereGeometry args={[0.06, 10, 10]} /><meshStandardMaterial color="#ffd166" metalness={0.5} roughness={0.3} /></mesh>
    </group>
  );
}

// In body space: the head sphere sits at y 1.18, radius 0.27.
export function Headgear({ item }) {
  if (!item) return null;
  const cap = (r, h) => (
    <mesh position={[0, 1.3, -0.02]} castShadow>
      <sphereGeometry args={[r, 16, 12, 0, Math.PI * 2, 0, Math.PI * h]} /><Mat item={item} metal={item.kind === 'helm' ? 0.6 : 0.1} rough={0.5} />
    </mesh>
  );
  switch (item.kind) {
    case 'cap': return cap(0.3, 0.5);
    case 'helm': return (<>{cap(0.31, 0.6)}<mesh position={[0, 1.2, 0.27]}><boxGeometry args={[0.05, 0.2, 0.03]} /><Mat item={item} metal={0.6} /></mesh></>);
    case 'wizard': return (
      <>
        <mesh position={[0, 1.4, 0]} rotation={[0.1, 0, 0]} castShadow><coneGeometry args={[0.22, 0.6, 12]} /><Mat item={item} /></mesh>
        <mesh position={[0, 1.34, 0]}><cylinderGeometry args={[0.38, 0.38, 0.03, 20]} /><Mat item={item} /></mesh>
      </>
    );
    case 'beret': return ( // a Parisian beret, tilted, with its little stalk
      <group position={[0.04, 1.4, 0]} rotation={[0.1, 0, -0.22]}>
        <mesh castShadow scale={[1, 0.32, 1]}><sphereGeometry args={[0.3, 16, 10]} /><Mat item={item} metal={0} rough={0.9} /></mesh>
        <mesh position={[0, 0.1, 0]}><cylinderGeometry args={[0.015, 0.015, 0.06, 6]} /><Mat item={item} metal={0} rough={0.9} /></mesh>
      </group>
    );
    case 'laurel': return (<mesh position={[0, 1.34, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.27, 0.035, 6, 20]} /><Mat item={item} /></mesh>);
    case 'crown': return (
      <group position={[0, 1.42, 0]}>
        <mesh><cylinderGeometry args={[0.24, 0.22, 0.12, 12]} /><Mat item={item} metal={0.7} rough={0.25} /></mesh>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} position={[Math.sin((i / 5) * 6.283) * 0.22, 0.12, Math.cos((i / 5) * 6.283) * 0.22]}>
            <coneGeometry args={[0.05, 0.14, 6]} /><Mat item={item} metal={0.7} rough={0.25} />
          </mesh>
        ))}
      </group>
    );
    default: return null;
  }
}
