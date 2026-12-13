/** 同一历元的地心惯性状态。目标只受地球中心引力，独立于主飞船。 */
import { type Vec3, cross, dot, isFiniteVec3, length, normalize, scale, sub, vec3 } from '../math/vec3';
import { EARTH } from '../constants';
import { elementsFromState } from './elements';
import { type KeplerState, propagateKepler } from './kepler';

export interface OrbitTarget extends KeplerState {
  readonly id: string;
}

export function targetAt(target: OrbitTarget, elapsed: number): OrbitTarget | null {
  if (!Number.isFinite(elapsed) || !validState(target)) return null;
  const state = propagateKepler(target.position, target.velocity, elapsed);
  return validState(state) ? { id: target.id, ...state } : null;
}

function validState(state: KeplerState) {
  return isFiniteVec3(state.position) && isFiniteVec3(state.velocity)
    && Number.isFinite(length(state.position)) && length(state.position) > EARTH.RADIUS
    && Number.isFinite(length(state.velocity));
}

/** 目标为原点，轴依次为径向外、沿轨前方、角动量正向。速度扣除坐标系自转。 */
export function relativeMotion(craft: KeplerState, target: KeplerState) {
  if (!validState(craft) || !validState(target)) return null;
  const h = cross(target.position, target.velocity);
  if (!isFiniteVec3(h) || length(h) < 1 || !Number.isFinite(length(h))) return null;
  const radial = normalize(target.position);
  const normal = normalize(h);
  const along = cross(normal, radial);
  const local = (v: Vec3) => vec3(dot(v, radial), dot(v, along), dot(v, normal));
  const dr = sub(craft.position, target.position);
  const dv = sub(craft.velocity, target.velocity);
  const omega = scale(h, 1 / dot(target.position, target.position));
  const offset = local(dr);
  const drift = local(sub(dv, cross(omega, dr)));
  const range = length(dr);
  const rangeRate = range > 0 ? dot(dr, dv) / range : null;
  const speed = length(dv);
  if (!isFiniteVec3(offset) || !isFiniteVec3(drift) || !Number.isFinite(range)
    || !Number.isFinite(speed) || (rangeRate !== null && !Number.isFinite(rangeRate))) return null;
  return { offset, drift, range, rangeRate, speed };
}

const SEGMENTS = 96;
const ROOT_STEPS = 26;

/** 一个时间窗内的三维间距。两端也可能是最小值，不能只找内部驻点。 */
export function approachCurve(craft: KeplerState, target: KeplerState, duration: number) {
  if (!validState(craft) || !validState(target) || !Number.isFinite(duration) || duration <= 0) return null;
  // 不沿穿地轨道或开放轨道外推。实际再入仍由数值模拟处理。
  for (const body of [craft, target]) {
    const orbit = elementsFromState(body.position, body.velocity);
    if (orbit.kind !== 'elliptic' || !(orbit.periapsisRadius > EARTH.RADIUS)) return null;
  }
  const sample = (dt: number) => {
    const a = propagateKepler(craft.position, craft.velocity, dt);
    const b = propagateKepler(target.position, target.velocity, dt);
    const dr = sub(a.position, b.position);
    const dv = sub(a.velocity, b.velocity);
    return { dt, range: length(dr), speed: length(dv), slope: dot(dr, dv) };
  };
  let best = sample(0);
  let previous = best;
  const points = [best];
  for (let i = 1; i <= SEGMENTS; i++) {
    const point = sample(duration * i / SEGMENTS);
    // d(|Δr|²/2)/dt = Δr·Δv。找到由负转正的区间后再二分，避免漏掉采样点之间的近遇。
    if (previous.slope < 0 && point.slope >= 0) {
      let lo = previous.dt, hi = point.dt;
      for (let step = 0; step < ROOT_STEPS; step++) {
        const mid = (lo + hi) / 2;
        if (sample(mid).slope < 0) lo = mid;
        else hi = mid;
      }
      const minimum = sample((lo + hi) / 2);
      points.push(minimum);
      if (minimum.range < best.range) best = minimum;
    }
    if (point.range < best.range) best = point;
    points.push(point);
    previous = point;
  }
  if (!points.every((p) => [p.dt, p.range, p.speed, p.slope].every(Number.isFinite))) return null;
  return { points, best };
}
