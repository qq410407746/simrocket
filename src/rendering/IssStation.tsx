import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';
import { fromBasis } from '@/game/physics/math/quat';
import { addScaled, distance } from '@/game/physics/math/vec3';
import { DOCK, stationAxes } from '@/game/physics/orbital/docking';
import { targetAt } from '@/game/physics/orbital/rendezvous';
import { frameState, FRAME_PRIORITY } from './core/frameState';
import { eciOrientationToRender, eciToRenderRelative } from './core/renderSpace';

function Module({ x, length, radius }: { x: number; length: number; radius: number }) {
  return <group position-x={x} rotation-z={Math.PI / 2}>
    <mesh><cylinderGeometry args={[radius, radius, length, 32]} /><meshStandardMaterial color="#d7dce1" metalness={0.3} /></mesh>
    {[-1, 1].map(sign => <mesh key={sign} position-y={sign * (length / 2 - 0.22)}>
      <cylinderGeometry args={[radius + 0.04, radius + 0.04, 0.32, 32]} />
      <meshStandardMaterial color="#596777" />
    </mesh>)}
  </group>;
}

/** 示意构型。局部 +X 顺行、+Y 径向外、−Z 轨道法向，原点是捕获面。 */
export function IssStation() {
  const ref = useRef<Group>(null);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const { snapshot, simTime, cameraPosition, valid } = frameState;
    const target = snapshot?.target?.id === 'iss' && distance(snapshot.target.position, cameraPosition) < 50_000 && targetAt(snapshot.target, simTime - snapshot.simTime);
    g.visible = !!target && valid;
    if (!target || !valid) return;
    const { up, forward, normal } = stationAxes(target);
    eciToRenderRelative(addScaled(target.position, forward, -DOCK.aft), cameraPosition, g.position);
    eciOrientationToRender(fromBasis(forward, up, { x: -normal.x, y: -normal.y, z: -normal.z }), g.quaternion);
  }, FRAME_PRIORITY.SCENE);
  return <group ref={ref} visible={false}>
    <Module x={0.8} length={1.6} radius={0.84} />
    <Module x={4.6} length={6} radius={1.5} />
    <Module x={11.6} length={8} radius={2.05} />
    {[20, 28.8, 37.6, 46.4].map(x => <Module key={x} x={x} length={8.8} radius={2.1} />)}
    <mesh rotation-y={Math.PI / 2}>
      <torusGeometry args={[0.76, 0.075, 10, 48]} /><meshBasicMaterial color="#64ffdb" />
    </mesh>
    <mesh position={[32, 3, 0]}><boxGeometry args={[3, 3, 104]} /><meshStandardMaterial color="#a2abb8" /></mesh>
    {[-1, 1].map(sign => <group key={sign} scale-z={sign}>
      <group position={[38, 0, 6]} rotation-y={Math.PI / 2}><Module x={0} length={9} radius={2} /></group>
      <mesh position={[15, 0, 8]}><boxGeometry args={[3, 0.16, 13]} /><meshStandardMaterial color="#425f99" /></mesh>
      {[11, 16, 21].map(z => <mesh key={z} position={[32, -4, z]} rotation-z={0.36}>
        <boxGeometry args={[0.25, 13, 4.6]} /><meshStandardMaterial color="#e5e7e9" />
      </mesh>)}
      {[27, 34, 44, 51].map(z => <group key={z} position={[32, 3, z]} rotation-y={0.28}>
        <mesh><boxGeometry args={[0.4, 66, 0.38]} /><meshStandardMaterial color="#bb985a" /></mesh>
        {[-1, 1].map(dir => <group key={dir} position-y={dir * 18}>
          <mesh><boxGeometry args={[0.16, 30, 6.3]} /><meshStandardMaterial color="#263c74" emissive="#0c132a" /></mesh>
          {[-3.1, 0, 3.1].map(edge => <mesh key={edge} position-z={edge}>
            <boxGeometry args={[0.24, 30, 0.12]} /><meshStandardMaterial color="#d9a34e" />
          </mesh>)}
          {[-12, -6, 0, 6, 12].map(y => <mesh key={y} position-y={y}>
            <boxGeometry args={[0.21, 0.08, 6.3]} /><meshStandardMaterial color="#8797ac" />
          </mesh>)}
        </group>)}
      </group>)}
    </group>)}
  </group>;
}
