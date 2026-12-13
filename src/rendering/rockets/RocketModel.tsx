import { useEffect, useMemo } from 'react';
import { DoubleSide, LatheGeometry, MeshStandardMaterial, Quaternion, Shape, Vector2, Vector3 } from 'three';
import type { RocketMaterial, RocketPart, RocketSection } from './rocketLayout';

const RADIAL_SEGMENTS = 56;

export type RocketMaterials = Record<RocketMaterial, MeshStandardMaterial>;

export const createRocketMaterials = (): RocketMaterials => ({
  copper: new MeshStandardMaterial({ color: '#bf662e', roughness: 0.61, metalness: 0.16, side: DoubleSide }),
  bronze: new MeshStandardMaterial({ color: '#834220', roughness: 0.55, metalness: 0.25, side: DoubleSide }),
  olive: new MeshStandardMaterial({ color: '#747e74', roughness: 0.62, metalness: 0.18, side: DoubleSide }),
  alloy: new MeshStandardMaterial({ color: '#626970', roughness: 0.44, metalness: 0.52, side: DoubleSide }),
  paint: new MeshStandardMaterial({ color: '#e8ebef', roughness: 0.48, metalness: 0.05, side: DoubleSide }),
  dark: new MeshStandardMaterial({ color: '#1d2127', roughness: 0.62, metalness: 0.15, side: DoubleSide }),
  accent: new MeshStandardMaterial({ color: '#ff8a3c', roughness: 0.5, metalness: 0.05, side: DoubleSide }),
  nozzle: new MeshStandardMaterial({ color: '#3a3c42', roughness: 0.45, metalness: 0.55, side: DoubleSide }),
  heatShield: new MeshStandardMaterial({ color: '#3b2a1f', roughness: 0.9, metalness: 0, side: DoubleSide }),
  metal: new MeshStandardMaterial({ color: '#8b929c', roughness: 0.4, metalness: 0.6, side: DoubleSide }),
  foil: new MeshStandardMaterial({ color: '#c9a04a', roughness: 0.35, metalness: 0.7, side: DoubleSide }),
  solar: new MeshStandardMaterial({ color: '#16284f', roughness: 0.3, metalness: 0.4, side: DoubleSide }),
});

function Part({ part, materials }: { part: RocketPart; materials: RocketMaterials }) {
  const shell = useMemo(() => {
    if (part.kind !== 'lathe') return null;
    const points = part.profile.map(([r, y]) => new Vector2(r, y));
    const segments = part.phiLength === undefined ? RADIAL_SEGMENTS : Math.max(2, Math.ceil(RADIAL_SEGMENTS * part.phiLength / (Math.PI * 2)));
    const geometry = new LatheGeometry(points, segments, part.phiStart, part.phiLength);
    if (part.tipOffset) {
      const [dx, dz] = part.tipOffset;
      const base = points[0]!.y;
      const height = points[points.length - 1]!.y - base;
      const positions = geometry.getAttribute('position');
      for (let i = 0; i < positions.count; i++) {
        const t = (positions.getY(i) - base) / height;
        positions.setXYZ(i, positions.getX(i) + t * dx, positions.getY(i), positions.getZ(i) + t * dz);
      }
      geometry.computeVertexNormals();
    }
    return geometry;
  }, [part]);
  useEffect(() => () => shell?.dispose(), [shell]);
  switch (part.kind) {
    case 'lathe':
      return shell && <mesh geometry={shell} material={materials[part.material]} castShadow receiveShadow />;
    case 'strut': {
      const start = new Vector3(...part.start);
      const end = new Vector3(...part.end);
      const axis = end.clone().sub(start);
      const rotation = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), axis.clone().normalize());
      return <mesh position={start.lerp(end, 0.5)} quaternion={rotation} material={materials[part.material]} castShadow>
        <cylinderGeometry args={[part.radius, part.radius, axis.length(), 8]} />
      </mesh>;
    }
    case 'fin': {
      const { root, height, span, angle } = part;
      const fin = new Shape();
      fin.moveTo(root, height * 0.12);
      fin.lineTo(root + span, height * 0.08);
      fin.lineTo(root + span, height * 0.42);
      fin.lineTo(root, height);
      fin.closePath();
      return <group rotation={[0, -angle, 0]}>
        <mesh position={[0, 0, -span * 0.036]} material={materials[part.material]} castShadow>
          <extrudeGeometry args={[fin, { depth: span * 0.072, bevelEnabled: false }]} />
        </mesh>
      </group>;
    }
    case 'nozzle': {
      const { exitRadius: r, throatRadius: t, length: h } = part;
      const profile = [new Vector2(r, 0), new Vector2(r * 0.98, 0.06 * h), new Vector2(r * 0.8, 0.52 * h),
        new Vector2(t * 1.25, 0.89 * h), new Vector2(t, h)];
      return <mesh position={[part.x, part.y, part.z]} material={materials.nozzle} castShadow>
        <latheGeometry args={[profile, 28]} />
      </mesh>;
    }
    case 'box':
      return (
        <mesh position={[...part.center]} material={materials[part.material]} castShadow>
          <boxGeometry args={[...part.size]} />
        </mesh>
      );
  }
}

/**
 * 火箭的一个分段（某一级、返回舱、卫星或整流罩半罩）。
 * 分段坐标：+Y 指向头部，y = 0 为分段底面，单位 m（与物理模型同一组尺寸）。
 */
export function RocketSectionMesh({ section, materials }: { section: RocketSection; materials: RocketMaterials }) {
  return (
    <>
      {section.parts.map((part, i) => (
        <Part key={i} part={part} materials={materials} />
      ))}
    </>
  );
}
