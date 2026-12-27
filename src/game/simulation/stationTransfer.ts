import { solveLambert } from '../interplanetary/lambert';
import { EARTH } from '../physics/constants';
import { gravityAcceleration } from '../physics/gravity/pointMass';
import { Rk4Integrator, type AccelerationFn } from '../physics/integration/rk4';
import { add, addScaled, length, normalize, sub, type Vec3 } from '../physics/math/vec3';
import { elementsFromState } from '../physics/orbital/elements';
import { propagateKepler, type KeplerState } from '../physics/orbital/kepler';

export type StationAction = 'launch' | 'transfer' | 'cancel' | 'dock' | 'leave';
export interface TransferPlan {
  start: number;
  cutoff: number;
  match: number;
  arrival: number;
  first: Vec3;
  second: Vec3;
  cost: number;
}
interface Engine { mass: number; thrust: number; ve: number; fuel: number }
const MIN_RADIUS = EARTH.RADIUS + 140_000;
const RETURN_RESERVE = 140; // 教学余量，供近距离操作与离轨
const TRAIL = 800;
const DURATIONS = [2100, 2400, 3100, 3400, 3800];

const after = (state: KeplerState, dt: number) => propagateKepler(state.position, state.velocity, dt);

// 第一次点火正向、第二次点火从终点反向积分。每次都以无推力段两端的速度差修正点火矢量。
function burn(state: KeplerState, mass: number, engine: Engine, dv: Vec3, backwards: boolean) {
  const flow = engine.thrust / engine.ve;
  const endMass = mass * Math.exp(-length(dv) / engine.ve);
  const duration = (mass - endMass) / flow;
  const position = { ...state.position }, velocity = { ...state.velocity };
  const direction = normalize(dv);
  const rk = new Rk4Integrator();
  const steps = Math.ceil(duration / 3);
  const dt = (backwards ? -duration : duration) / Math.max(1, steps);
  const initialMass = backwards ? endMass : mass;
  const accelerate: AccelerationFn = (t, r, _v, out) => {
    const m = initialMass - flow * t;
    Object.assign(out, addScaled(gravityAcceleration(r), direction, engine.thrust / m));
  };
  for (let k = 0; k < steps; k++) rk.step(position, velocity, k * dt, dt, accelerate);
  return { position, velocity, duration, endMass };
}

function refine(a: KeplerState, b: KeplerState, engine: Engine, start: number, duration: number, first: Vec3, second: Vec3, budget: number) {
  for (let k = 0; k < 16; k++) {
    const cost = length(first) + length(second);
    if (!(cost <= budget + 10)) return null;
    const left = burn(a, engine.mass, engine, first, false);
    const right = burn(b, left.endMass, engine, second, true);
    const coast = duration - left.duration - right.duration;
    if (coast < 120) return null;
    const arc = solveLambert(left.position, right.position, coast, EARTH.MU);
    if (!arc) return null;
    const e1 = sub(arc.v1, left.velocity), e2 = sub(right.velocity, arc.v2);
    if (length(e1) + length(e2) < 0.0001) {
      if (cost > budget || elementsFromState(left.position, arc.v1).periapsisRadius < MIN_RADIUS) return null;
      return { start, cutoff: start + left.duration, match: start + duration - right.duration,
        arrival: start + duration, first, second, cost };
    }
    first = add(first, e1);
    second = add(second, e2);
  }
  return null;
}

/** 等待低轨追相，筛选零圈转移。进入点火前重新取真实状态，修正等待期间的阻力误差。 */
export function planTransfer(craft: KeplerState, station: KeplerState, engine: Engine, now: number, final = false): TransferPlan | null {
  const orbit = elementsFromState(craft.position, craft.velocity);
  const budget = -engine.ve * Math.log1p(-engine.fuel / engine.mass) - RETURN_RESERVE;
  if (!(budget > 0) || orbit.kind !== 'elliptic' || orbit.periapsisRadius < MIN_RADIUS) return null;
  const trailTime = TRAIL / length(station.velocity);
  let best: TransferPlan | null = null;
  for (let wait = final ? 60 : 120; wait <= (final ? 480 : 172800); wait += final ? 30 : 120) {
    const a = after(craft, wait);
    for (const duration of DURATIONS) {
      const b = after(station, wait + duration - trailTime);
      const arc = solveLambert(a.position, b.position, duration, EARTH.MU);
      if (!arc) continue;
      const first = sub(arc.v1, a.velocity), second = sub(b.velocity, arc.v2);
      const cost = length(first) + length(second);
      if (cost > budget + 10 || (best && cost > best.cost + 6)) continue;
      const plan = refine(a, b, engine, now + wait, duration, first, second, budget);
      if (plan && (!best || plan.cost < best.cost)) best = plan;
    }
    if (best && wait > best.start - now + 600) break;
  }
  return best;
}
