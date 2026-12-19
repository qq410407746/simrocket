/** 近距离交会教学模型。距离、控制律和捕获包线为游戏参数，不是实船操作规程。 */
import { DEG2RAD } from '../constants';
import { rotate, type Quat } from '../math/quat';
import { add, addScaled, angleBetween, cross, length, normalize, scale, sub, UNIT_X, vec3, type Vec3 } from '../math/vec3';
import { relativeMotion, type OrbitTarget } from './rendezvous';

export const DOCK = {
  aft: 25, hold: 12, seconds: 5, lateral: 0.2, angle: 3 * DEG2RAD,
  speed: 0.15, transverse: 0.05, rotation: 0.5 * DEG2RAD,
  slow: 0.10, fast: 0.35, acceleration: 0.06,
} as const;

export type DockCommand = 'approach' | 'brake' | 'slow' | 'fast' | 'retreat';
export type DockMode = DockCommand | 'waiting' | 'captured' | 'unsafe' | 'empty';

export function stationAxes(station: OrbitTarget) {
  const up = normalize(station.position);
  const normal = normalize(cross(station.position, station.velocity));
  return { up, normal, forward: cross(normal, up) };
}

/** 接口测量用探针尖端，平移控制用质心，避免把转动造成的探针速度误当作漂移。 */
export function measureDock(station: OrbitTarget, position: Vec3, velocity: Vec3, attitude: Quat, omega: Vec3, arm: number) {
  const { normal, forward } = stationAxes(station);
  const nose = rotate(attitude, UNIT_X);
  const tip = scale(nose, arm);
  const spin = rotate(attitude, omega);
  const port = relativeMotion({
    position: add(position, tip),
    velocity: add(velocity, cross(spin, tip)),
  }, station);
  const center = relativeMotion({ position, velocity }, station);
  if (!port || !center) throw new Error('对接参考系无效');
  return {
    gap: -port.offset.y - DOCK.aft, closing: port.drift.y,
    radial: port.offset.x, normal: port.offset.z,
    error: Math.hypot(port.offset.x, port.offset.z),
    transverse: Math.hypot(port.drift.x, port.drift.z),
    angle: angleBetween(nose, forward),
    rotation: length(addScaled(spin, normal, -length(station.velocity) / length(station.position))),
    center, arm,
  };
}
export type DockReading = ReturnType<typeof measureDock>;
export type DockState = DockReading & { mode: DockMode; held: number; cleared: boolean; used: number };
export const dockEnded = (mode: DockMode) => mode === 'captured' || mode === 'unsafe' || mode === 'empty';

export function canCapture(d: DockReading) {
  return d.closing > 0 && d.closing <= DOCK.speed && d.error <= DOCK.lateral &&
    d.angle <= DOCK.angle && d.rotation <= DOCK.rotation && d.transverse <= DOCK.transverse;
}

export function dockCommand(d: DockState, command: DockCommand): DockState {
  if (dockEnded(d.mode)) return d;
  if (command === 'slow' || command === 'fast') {
    if (!d.cleared || d.angle > DOCK.angle || d.error > DOCK.lateral || d.rotation > DOCK.rotation) return d;
  }
  return { ...d, mode: command, cleared: command === 'retreat' ? false : d.cleared, held: command === 'retreat' ? 0 : d.held };
}

export function advanceDock(d: DockState, next: DockReading, dt: number, fuel: number): DockState {
  const stable = Math.abs(next.gap - DOCK.hold) < 0.25 && next.error < DOCK.lateral &&
    Math.abs(next.closing) < 0.04 && next.transverse < 0.04 && next.angle <= DOCK.angle && next.rotation <= DOCK.rotation;
  const held = d.cleared ? DOCK.seconds : stable ? Math.min(DOCK.seconds, d.held + dt) : 0;
  const cleared = d.cleared || held >= DOCK.seconds;
  let mode = d.mode;
  if (next.gap <= 0) mode = d.cleared && canCapture(next) ? 'captured' : 'unsafe';
  else if (fuel <= 0) mode = 'empty';
  return { ...next, mode, held, cleared, used: d.used };
}

// 站心速度反馈。按剩余制动距离限制接近速度，末段由玩家选择闭合速度。
export function translation(d: DockState, station: OrbitTarget): Vec3 {
  const { up, normal, forward } = stationAxes(station);
  const { offset, drift } = d.center;
  const toward = (x: number) => Math.sign(x) * Math.min(1.8, 0.18 * Math.abs(x), Math.sqrt(0.07 * Math.abs(x)));
  const axial = d.mode === 'slow' ? DOCK.slow : d.mode === 'fast' ? DOCK.fast :
    d.mode === 'approach' || d.mode === 'retreat' ? toward(-offset.y - DOCK.aft - d.arm - DOCK.hold) : 0;
  const a = sub(vec3(toward(-offset.x), axial, toward(-offset.z)), drift);
  const world = addScaled(addScaled(scale(up, a.x), forward, a.y), normal, a.z);
  return scale(world, Math.min(0.8, DOCK.acceleration / Math.max(length(world), 1e-12)));
}
